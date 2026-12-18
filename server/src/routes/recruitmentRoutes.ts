import crypto from 'node:crypto';
import { Router } from 'express';
import { db } from '../db.js';
import { formatTime12Backend, interpolateTemplateText } from '../grading.js';
import { resolveCourseRow, resolveSafeOriginUrl } from '../helpers.js';
import { dispatchCompanyMail } from '../mailer.js';
import {
  mapActivity,
  mapAutomationRule,
  mapCandidate,
  mapCommunicationLog,
  mapEmailTemplate,
  mapEvaluation,
  mapInterview,
  mapNotification,
  mapProctoring,
  mapStudent,
} from '../mappers.js';
import { AuthenticatedRequest, isStudentAuth, requireAuth, requireStaff } from '../middleware.js';
import {
  computeInviteExpiryIso,
  encryptSecret,
  isUnsafeSmtpHost,
  makeId,
  makeInviteToken,
} from '../security.js';
import { CONFIG } from '../config.js';

function saveSenderPasskeyIfProvided(
  senderEmail?: string,
  senderPasskey?: string,
  customHost?: string,
  customPort?: number
) {
  const email = senderEmail?.trim().toLowerCase();
  const pass = senderPasskey?.trim();
  if (!email || !email.includes('@') || !pass) return;

  const isGmail = email.endsWith('@gmail.com') || email.endsWith('@googlemail.com');
  const candidateHost = customHost?.trim() || (isGmail ? 'smtp.gmail.com' : CONFIG.envSmtp.host);
  const host = isUnsafeSmtpHost(candidateHost) ? 'smtp.gmail.com' : candidateHost;
  const port = customPort && customPort > 0 && customPort <= 65535 ? customPort : isGmail ? 465 : CONFIG.envSmtp.port;
  const secure = port === 465;
  const encryptedPass = encryptSecret(pass);
  const now = new Date().toISOString();

  const existing = db
    .prepare('SELECT id FROM smtp_accounts WHERE LOWER(email) = ?')
    .get(email) as { id: string } | undefined;

  if (existing) {
    db.prepare(
      `UPDATE smtp_accounts SET host = ?, port = ?, secure = ?, auth_user = ?, encrypted_passkey = ?, status = 'Configured' WHERE id = ?`
    ).run(host, port, secure ? 1 : 0, email, encryptedPass, existing.id);
  } else {
    db.prepare(
      `INSERT INTO smtp_accounts (id, label, email, host, port, secure, auth_user, encrypted_passkey, is_default, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 'Configured', ?)`
    ).run(makeId('smtp'), email, email, host, port, secure ? 1 : 0, email, encryptedPass, now);
  }
}

type Row = Record<string, unknown>;

export const recruitmentRouter = Router();
recruitmentRouter.use(requireAuth);

export function addActivityEvent(params: {
  candidateId: string;
  studentId: string;
  campaignId?: string;
  assessmentId?: string;
  type: string;
  title: string;
  description: string;
  actor: string;
  category?: 'Informational' | 'Warning' | 'Requires Human Review';
  sourceType?: 'browser_event' | 'user_action' | 'system_log';
  reviewStatus?: 'Cleared' | 'Pending' | 'Reviewed';
}) {
  const id = makeId('act');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO activity_events (id, candidate_id, student_id, campaign_id, assessment_id, type, title, description, timestamp, actor, category, source_type, review_status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.candidateId,
    params.studentId,
    params.campaignId || null,
    params.assessmentId || null,
    params.type,
    params.title,
    params.description,
    now,
    params.actor,
    params.category || 'Informational',
    params.sourceType || 'user_action',
    params.reviewStatus || 'Cleared'
  );
  const row = db.prepare('SELECT * FROM activity_events WHERE id = ?').get(id) as Row;
  return mapActivity(row);
}

export function addPortalNotification(params: {
  title: string;
  message: string;
  targetRoute?: string;
  roles?: string[];
}) {
  const id = makeId('not');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO notifications (id, title, message, timestamp, read, target_route, roles_json)
     VALUES (?, ?, ?, ?, 0, ?, ?)`
  ).run(
    id,
    params.title,
    params.message,
    now,
    params.targetRoute || null,
    JSON.stringify(params.roles || ['admin', 'hr'])
  );
  const row = db.prepare('SELECT * FROM notifications WHERE id = ?').get(id) as Row;
  return mapNotification(row);
}

export async function createCommAndDispatch(params: {
  candidateId: string;
  candidateName: string;
  recipientEmail: string;
  senderEmail?: string;
  templateKey?: string;
  templateNameFallback: string;
  ruleName: string;
  triggerEvent: string;
  vars: Record<string, string>;
  subjectOverride?: string;
  bodyOverride?: string;
  actionLink?: string;
  actionLabel?: string;
  skipLiveSend?: boolean;
}) {
  const tplRow = params.templateKey
    ? (db.prepare('SELECT * FROM email_templates WHERE key = ?').get(params.templateKey) as Row | undefined)
    : undefined;

  const templateName = tplRow ? String(tplRow.name) : params.templateNameFallback;
  const rawSubject = params.subjectOverride || (tplRow ? String(tplRow.subject) : `${templateName} - KORLANCE`);
  const rawBody =
    params.bodyOverride ||
    (tplRow
      ? String(tplRow.body)
      : `Dear {{student_name}},\n\nPlease review your update for {{domain}}.\n\nRegards,\nKORLANCE Assessment Team`);

  const subject = interpolateTemplateText(rawSubject, params.vars);
  const bodyPreview = interpolateTemplateText(rawBody, params.vars);

  const mailOutcome = params.skipLiveSend
    ? {
        dispatched: false,
        transport: 'queued',
        senderUsed: params.senderEmail?.trim() || 'hr@korlance.in',
        statusLabel: 'READY IN QUEUE (SELECT AUTO OR MANUAL)',
        error: undefined as string | undefined,
      }
    : await dispatchCompanyMail({
        senderEmail: params.senderEmail,
        to: params.recipientEmail,
        subject,
        text: bodyPreview,
      });

  const id = makeId('comm');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO communication_logs (id, candidate_id, candidate_name, sender_email, recipient_email, template_name, rule_name, trigger_event, subject, body_preview, action_link, action_label, status, created_at, delivery_error)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    params.candidateId,
    params.candidateName,
    mailOutcome.senderUsed,
    params.recipientEmail,
    templateName,
    params.ruleName,
    params.triggerEvent,
    subject,
    bodyPreview,
    params.actionLink || null,
    params.actionLabel || null,
    mailOutcome.statusLabel,
    now,
    mailOutcome.error || null
  );

  const row = db.prepare('SELECT * FROM communication_logs WHERE id = ?').get(id) as Row;
  return {
    log: mapCommunicationLog(row),
    mailOutcome,
  };
}

function resolveAuthorizedSenderEmail(rawSender?: string): string {
  const cleaned = rawSender?.trim().toLowerCase() || '';
  if (!cleaned) return 'hr@korlance.in';
  const configured = db
    .prepare('SELECT email FROM smtp_accounts WHERE LOWER(email) = ?')
    .get(cleaned) as { email: string } | undefined;
  if (configured) return configured.email;
  if (cleaned.endsWith('@korlance.in')) return cleaned;
  return 'hr@korlance.in';
}

function createStudentAndCandidateRecord(input: {
  fullName: string;
  email: string;
  phone?: string;
  college?: string;
  degree?: string;
  department?: string;
  academicYear?: string;
  graduationYear?: number;
  skills?: string[];
  domain: string;
  campaignId?: string;
  assignedHrId?: string;
  actorName: string;
}) {
  const cleanEmail = input.email.trim().toLowerCase();
  const matchedCourse = resolveCourseRow(input.domain);
  const resolvedDomain = matchedCourse ? matchedCourse.name : input.domain.trim();

  const existingStu = db
    .prepare('SELECT * FROM students WHERE LOWER(email) = ?')
    .get(cleanEmail) as Row | undefined;

  const now = new Date().toISOString();
  let studentId = '';

  if (existingStu) {
    studentId = String(existingStu.id);
    db.prepare(
      `UPDATE students SET full_name = ?, phone = ?, college = ?, degree = ?, department = ?, academic_year = ?, graduation_year = ?, interested_domain = ?, skills_json = ? WHERE id = ?`
    ).run(
      input.fullName.trim(),
      input.phone || String(existingStu.phone || ''),
      input.college || String(existingStu.college || ''),
      input.degree || String(existingStu.degree || 'B.Tech'),
      input.department || String(existingStu.department || 'Computer Science'),
      input.academicYear || String(existingStu.academic_year || '4th Year'),
      Number(input.graduationYear || existingStu.graduation_year || 2027),
      resolvedDomain,
      input.skills ? JSON.stringify(input.skills) : String(existingStu.skills_json || '[]'),
      studentId
    );
  } else {
    studentId = makeId('stu');
    db.prepare(
      `INSERT INTO students (id, full_name, email, phone, college, degree, department, academic_year, graduation_year, skills_json, interested_domain, city, profile_completion, registered_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      studentId,
      input.fullName.trim(),
      cleanEmail,
      input.phone || '',
      input.college || '',
      input.degree || 'B.Tech',
      input.department || 'Computer Science',
      input.academicYear || '4th Year',
      Number(input.graduationYear || 2027),
      JSON.stringify(input.skills || []),
      resolvedDomain,
      'India',
      90,
      now
    );
  }

  const existingCand = db
    .prepare('SELECT * FROM candidates WHERE student_id = ?')
    .get(studentId) as Row | undefined;

  if (existingCand) {
    const invToken = String(existingCand.invite_token || '') || makeInviteToken();
    const expiresAt = String(existingCand.invite_expires_at || '') || computeInviteExpiryIso();
    db.prepare('UPDATE candidates SET domain = ?, invite_token = ?, invite_expires_at = ? WHERE id = ?').run(
      resolvedDomain,
      invToken,
      expiresAt,
      String(existingCand.id)
    );
    const updatedCand = db
      .prepare('SELECT * FROM candidates WHERE id = ?')
      .get(String(existingCand.id)) as Row;
    const stuRow = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId) as Row;
    return {
      created: false,
      student: mapStudent(stuRow),
      candidate: mapCandidate(updatedCand, false),
      inviteToken: invToken,
    };
  }

  const cmpRow = (
    input.campaignId
      ? db.prepare('SELECT * FROM campaigns WHERE id = ?').get(input.campaignId)
      : db.prepare("SELECT * FROM campaigns ORDER BY CASE WHEN status = 'Active' THEN 0 ELSE 1 END, created_at DESC LIMIT 1").get()
  ) as Row | undefined;

  const seqBase =
    (db.prepare('SELECT COALESCE(MAX(rowid), 0) AS maxRow FROM candidates').get() as { maxRow: number })
      .maxRow + 101;
  let seq = seqBase;
  let appId = `KRL-2026-${String(seq).padStart(4, '0')}-${crypto.randomInt(10, 99)}`;
  while (db.prepare('SELECT 1 FROM candidates WHERE application_id = ?').get(appId)) {
    seq += 1;
    appId = `KRL-2026-${String(seq).padStart(4, '0')}-${crypto.randomInt(10, 99)}`;
  }
  const candidateId = makeId('cand');
  const inviteToken = makeInviteToken();
  const inviteExpiresAt = computeInviteExpiryIso();

  db.prepare(
    `INSERT INTO candidates (id, application_id, student_id, campaign_id, campaign_name, domain, registration_date, current_round, assessment_status, selection_status, assigned_hr_id, round2_unlocked, round2_status, technical_evaluation_status, hr_evaluation_status, final_decision, documents_json, notes_json, retest_approved, retest_count, invite_token, invite_expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'Pending', 'Pending', 'Pending', 'Pending', ?, ?, 0, 0, ?, ?)`
  ).run(
    candidateId,
    appId,
    studentId,
    cmpRow ? String(cmpRow.id) : 'cmp-01',
    cmpRow ? String(cmpRow.name) : 'KORLANCE Internship Cohort',
    resolvedDomain,
    now,
    'Round 1 Screening',
    'Not Assigned',
    'Registered',
    input.assignedHrId || 'usr-hr-1',
    JSON.stringify([
      {
        id: makeId('doc'),
        name: 'Resume_Portfolio.pdf',
        type: 'Resume',
        sizeLabel: 'PDF Profile',
        verificationStatus: 'Verified',
        uploadedAt: now,
      },
    ]),
    JSON.stringify([]),
    inviteToken,
    inviteExpiresAt
  );

  addActivityEvent({
    candidateId,
    studentId,
    campaignId: cmpRow ? String(cmpRow.id) : 'cmp-01',
    type: 'REGISTRATION',
    title: 'Candidate Application Added',
    description: `${input.fullName.trim()} registered for ${resolvedDomain}.`,
    actor: input.actorName,
  });

  const stuRow = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId) as Row;
  const candRow = db.prepare('SELECT * FROM candidates WHERE id = ?').get(candidateId) as Row;
  return {
    created: true,
    student: mapStudent(stuRow),
    candidate: mapCandidate(candRow, false),
    inviteToken,
  };
}

function findAssessmentForDomain(domain: string) {
  const rows = db.prepare('SELECT * FROM assessments').all() as Row[];
  const needle = domain.trim().toLowerCase();
  if (!needle) return null;
  const isLive = (a: Row) => String(a.status) === 'Active' || String(a.status) === 'Scheduled';
  return (
    rows.find((a) => isLive(a) && String(a.domain).toLowerCase() === needle) ??
    rows.find((a) => isLive(a) && String(a.domain).toLowerCase().includes(needle)) ??
    rows.find((a) => String(a.domain).toLowerCase() === needle) ??
    rows.find((a) => String(a.domain).toLowerCase().includes(needle)) ??
    null
  );
}

// 1. Add Single Student Candidate
recruitmentRouter.post('/candidates', requireStaff(['admin', 'hr']), async (req: AuthenticatedRequest, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const domain = String(req.body?.domain || req.body?.interestedDomain || '').trim();
  if (!fullName || !email || !domain) {
    res.status(400).json({ error: 'Student fullName, email, and domain are required.' });
    return;
  }
  if (!resolveCourseRow(domain)) {
    res.status(400).json({ error: `Unknown domain or course '${domain}'. Add it in Admin -> Courses first.` });
    return;
  }

  const actorName = req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR';
  const result = createStudentAndCandidateRecord({
    fullName,
    email,
    phone: req.body?.phone ? String(req.body.phone) : '',
    college: req.body?.college ? String(req.body.college) : '',
    degree: req.body?.degree ? String(req.body.degree) : 'B.Tech',
    department: req.body?.department ? String(req.body.department) : 'Engineering',
    academicYear: req.body?.academicYear ? String(req.body.academicYear) : '4th Year',
    graduationYear: Number(req.body?.graduationYear || 2027),
    skills: Array.isArray(req.body?.skills) ? req.body.skills.map(String) : [],
    domain,
    campaignId: req.body?.campaignId ? String(req.body.campaignId) : undefined,
    assignedHrId: req.body?.assignedHrId ? String(req.body.assignedHrId) : undefined,
    actorName,
  });

  if (req.body?.sendInviteOnCreate) {
    const asmRow = findAssessmentForDomain(result.candidate.domain);
    if (asmRow) {
      const origin = resolveSafeOriginUrl(req.body?.originUrl, req);
      const relativeLink = `/assessment-invite/${result.candidate.id}/${String(asmRow.id)}?token=${result.inviteToken}`;
      const inviteUrl = `${origin}${relativeLink}`;

      db.prepare("UPDATE candidates SET assessment_status = 'Invited', current_round = 'Round 1 Assessment' WHERE id = ?").run(
        result.candidate.id
      );

      await createCommAndDispatch({
        candidateId: result.candidate.id,
        candidateName: result.student.fullName,
        recipientEmail: result.student.email,
        senderEmail: req.body?.senderEmail ? String(req.body.senderEmail) : undefined,
        templateKey: 'assessment_invitation',
        templateNameFallback: 'Assessment Invitation',
        ruleName: 'Round 1 Invite Dispatch',
        triggerEvent: 'ASSESSMENT_SCHEDULED',
        actionLink: relativeLink,
        actionLabel: 'Open Round 1 Assessment',
        vars: {
          student_name: result.student.fullName,
          application_id: result.candidate.applicationId,
          company_name: 'KORLANCE',
          domain: result.candidate.domain,
          assessment_name: String(asmRow.title),
          assessment_date: 'Within 48 Hours',
          assessment_time: `${Number(asmRow.duration_minutes)} Mins`,
          assessment_link: inviteUrl,
          sender_email: req.body?.senderEmail ? String(req.body.senderEmail) : 'hr@korlance.in',
        },
      });
    }
  }

  const freshCand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(result.candidate.id) as Row;
  res.status(result.created ? 201 : 200).json({
    student: result.student,
    candidate: mapCandidate(freshCand, false),
  });
});

// 2. Bulk Excel/TSV Import & Direct Round 1 Assessment Dispatch
recruitmentRouter.post('/candidates/bulk-import', requireStaff(['admin', 'hr']), async (req: AuthenticatedRequest, res) => {
  const rawRows = Array.isArray(req.body?.rows) ? req.body.rows : [];
  if (rawRows.length === 0) {
    res.status(400).json({ error: 'Provide at least one student row from Excel/CSV.' });
    return;
  }

  const actorName = req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR';
  const sendRound1Now = req.body?.sendRound1Now !== false;
  const prepareOnly = Boolean(req.body?.prepareOnly);
  const rawSender = req.body?.senderEmail
    ? String(req.body.senderEmail).trim().toLowerCase()
    : undefined;
  const senderPasskey = req.body?.senderPasskey ? String(req.body.senderPasskey) : undefined;
  const origin = resolveSafeOriginUrl(req.body?.originUrl, req);

  saveSenderPasskeyIfProvided(rawSender, senderPasskey);
  const senderEmail = rawSender ? resolveAuthorizedSenderEmail(rawSender) : undefined;

  let createdCount = 0;
  let updatedCount = 0;
  let dispatchedCount = 0;
  let draftCount = 0;
  const imported: Array<{ student: unknown; candidate: unknown }> = [];
  const logs: unknown[] = [];

  for (const r of rawRows) {
    const fullName = String(r.fullName || r.name || '').trim();
    const email = String(r.email || '').trim().toLowerCase();
    const domain = String(r.domain || r.course || r.interestedDomain || 'Full Stack Web Development').trim();
    if (!fullName || !email || !email.includes('@')) continue;

    const resRec = createStudentAndCandidateRecord({
      fullName,
      email,
      phone: r.phone ? String(r.phone) : '',
      college: r.college ? String(r.college) : '',
      degree: r.degree ? String(r.degree) : 'B.Tech',
      department: r.department ? String(r.department) : 'Engineering',
      academicYear: r.academicYear ? String(r.academicYear) : '4th Year',
      graduationYear: Number(r.graduationYear || 2027),
      domain,
      actorName,
    });

    if (resRec.created) createdCount += 1;
    else updatedCount += 1;

    if (sendRound1Now) {
      const asmRow = findAssessmentForDomain(resRec.candidate.domain);
      if (asmRow) {
        const relativeLink = `/assessment-invite/${resRec.candidate.id}/${String(asmRow.id)}?token=${resRec.inviteToken}`;
        const inviteUrl = `${origin}${relativeLink}`;

        db.prepare(
          "UPDATE candidates SET assessment_status = 'Invited', current_round = 'Round 1 Assessment' WHERE id = ?"
        ).run(resRec.candidate.id);

        addActivityEvent({
          candidateId: resRec.candidate.id,
          studentId: resRec.student.id,
          assessmentId: String(asmRow.id),
          type: 'ASSESSMENT_INVITED',
          title: 'Round 1 Assessment Invite Shared',
          description: `Excel bulk invite generated for ${resRec.candidate.domain} (${String(asmRow.title)}).`,
          actor: actorName,
        });

        const { log, mailOutcome } = await createCommAndDispatch({
          candidateId: resRec.candidate.id,
          candidateName: resRec.student.fullName,
          recipientEmail: resRec.student.email,
          senderEmail,
          templateKey: 'assessment_invitation',
          templateNameFallback: 'Assessment Invitation',
          ruleName: 'Excel Bulk Round 1 Invitation',
          triggerEvent: 'ASSESSMENT_SCHEDULED',
          actionLink: relativeLink,
          actionLabel: 'Open Round 1 Assessment',
          skipLiveSend: prepareOnly,
          vars: {
            student_name: resRec.student.fullName,
            application_id: resRec.candidate.applicationId,
            company_name: 'KORLANCE',
            domain: resRec.candidate.domain,
            assessment_name: String(asmRow.title),
            assessment_date: 'Open Immediately',
            assessment_time: `${Number(asmRow.duration_minutes)} Mins Window`,
            assessment_link: inviteUrl,
            sender_email: senderEmail || 'hr@korlance.in',
          },
        });
        if (mailOutcome.dispatched) dispatchedCount += 1;
        else draftCount += 1;
        logs.push(log);
      }
    }

    const freshCand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(resRec.candidate.id) as Row;
    imported.push({ student: resRec.student, candidate: mapCandidate(freshCand, false) });
  }

  addPortalNotification({
    title: 'Bulk Excel Student Import Completed',
    message: `Imported ${imported.length} students (${dispatchedCount} emailed live, ${draftCount} saved as draft).`,
    targetRoute: '/hr/candidates',
  });

  res.status(201).json({
    createdCount,
    updatedCount,
    dispatchedCount,
    draftCount,
    imported,
    logs,
  });
});

// 3. Update Student Profile (Student own profile OR Staff)
recruitmentRouter.patch('/students/:id/profile', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  if (isStudentAuth(req.auth) && req.auth.studentId !== id) {
    res.status(403).json({ error: 'Cannot modify another student profile.' });
    return;
  }

  const row = db.prepare('SELECT * FROM students WHERE id = ?').get(id) as Row | undefined;
  if (!row) {
    res.status(404).json({ error: 'Student not found.' });
    return;
  }

  const nextFullName = req.body?.fullName ? String(req.body.fullName).trim() : String(row.full_name);
  const nextPhone = req.body?.phone !== undefined ? String(req.body.phone).trim() : String(row.phone);
  const nextCollege = req.body?.college !== undefined ? String(req.body.college).trim() : String(row.college);
  const nextDegree = req.body?.degree !== undefined ? String(req.body.degree).trim() : String(row.degree);
  const nextDept =
    req.body?.department !== undefined ? String(req.body.department).trim() : String(row.department);
  const nextYear =
    req.body?.academicYear !== undefined ? String(req.body.academicYear).trim() : String(row.academic_year);
  const nextGrad =
    req.body?.graduationYear !== undefined ? Number(req.body.graduationYear) : Number(row.graduation_year);
  const nextDomain =
    req.body?.interestedDomain !== undefined
      ? resolveCourseRow(String(req.body.interestedDomain))?.name || String(req.body.interestedDomain)
      : String(row.interested_domain);
  const nextSkills = Array.isArray(req.body?.skills)
    ? JSON.stringify(req.body.skills.map(String))
    : String(row.skills_json);
  const nextCity = req.body?.city !== undefined ? String(req.body.city).trim() : String(row.city);
  const nextPortfolio =
    req.body?.portfolioUrl !== undefined ? String(req.body.portfolioUrl).trim() : String(row.portfolio_url || '');

  db.prepare(
    `UPDATE students SET full_name = ?, phone = ?, college = ?, degree = ?, department = ?, academic_year = ?, graduation_year = ?, interested_domain = ?, skills_json = ?, city = ?, portfolio_url = ?, profile_completion = 100 WHERE id = ?`
  ).run(
    nextFullName,
    nextPhone,
    nextCollege,
    nextDegree,
    nextDept,
    nextYear,
    nextGrad,
    nextDomain,
    nextSkills,
    nextCity,
    nextPortfolio || null,
    id
  );

  const updated = db.prepare('SELECT * FROM students WHERE id = ?').get(id) as Row;
  res.json({ student: mapStudent(updated) });
});

// 4. Candidate Selection Status / Bulk Update / Notes
recruitmentRouter.post(
  '/candidates/:id/status',
  requireStaff(['admin', 'hr']),
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const nextStatus = String(req.body?.status || '').trim();
    const senderEmail = req.body?.senderEmail
      ? resolveAuthorizedSenderEmail(String(req.body.senderEmail))
      : undefined;
    const origin = resolveSafeOriginUrl(req.body?.originUrl, req);

    const cand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id) as Row | undefined;
    if (!cand) {
      res.status(404).json({ error: 'Candidate not found.' });
      return;
    }
    const stu = db.prepare('SELECT * FROM students WHERE id = ?').get(String(cand.student_id)) as Row;
    const actor = req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR';

    let nextRound = String(cand.current_round);
    let round2Unlocked = Boolean(cand.round2_unlocked);
    let round2Status = String(cand.round2_status);
    let finalDecision = String(cand.final_decision);
    let templateKey: string | undefined;
    let triggerEvent = 'STATUS_UPDATED';

    if (nextStatus === 'Selected for Round 2') {
      nextRound = 'Round 2 Selection';
      round2Unlocked = true;
      round2Status = 'Unlocked';
      templateKey = 'round_2_selection';
      triggerEvent = 'CANDIDATE_SELECTED_ROUND_2';
    } else if (nextStatus === 'Interview Scheduled') {
      nextRound = 'Round 2 Interview';
      round2Unlocked = true;
      templateKey = 'interview_invitation';
      triggerEvent = 'INTERVIEW_SCHEDULED';
    } else if (nextStatus === 'Final Selected') {
      nextRound = 'Final Selection';
      round2Unlocked = true;
      round2Status = 'Completed';
      finalDecision = 'Selected';
      templateKey = 'final_selection';
      triggerEvent = 'FINAL_SELECTION_APPROVED';
    } else if (nextStatus === 'Rejected') {
      finalDecision = 'Rejected';
      templateKey = 'rejection_notification';
      triggerEvent = 'CANDIDATE_REJECTED';
    } else if (nextStatus === 'Shortlisted') {
      nextRound = 'Shortlisting';
    }

    db.prepare(
      `UPDATE candidates SET selection_status = ?, current_round = ?, round2_unlocked = ?, round2_status = ?, final_decision = ? WHERE id = ?`
    ).run(nextStatus, nextRound, round2Unlocked ? 1 : 0, round2Status, finalDecision, id);

    addActivityEvent({
      candidateId: id,
      studentId: String(stu.id),
      campaignId: String(cand.campaign_id),
      type: 'STATUS_CHANGE',
      title: `Status updated to ${nextStatus}`,
      description: `Selection status changed by ${actor}.`,
      actor,
    });

    let commResult = null;
    if (templateKey) {
      const asmRow = findAssessmentForDomain(String(cand.domain));
      const ivRow = db
        .prepare('SELECT * FROM interviews WHERE candidate_id = ? ORDER BY date DESC LIMIT 1')
        .get(id) as Row | undefined;
      const isRejected = nextStatus === 'Rejected';
      const invToken = !isRejected ? String(cand.invite_token || '') || makeInviteToken() : '';
      const actionLink = isRejected
        ? undefined
        : ivRow
        ? `/interview-invite/${id}/${String(ivRow.id)}?token=${invToken}`
        : asmRow
          ? `/assessment-invite/${id}/${String(asmRow.id)}?token=${invToken}`
          : undefined;

      commResult = await createCommAndDispatch({
        candidateId: id,
        candidateName: String(stu.full_name),
        recipientEmail: String(stu.email),
        senderEmail,
        templateKey,
        templateNameFallback: nextStatus,
        ruleName: `Status Trigger (${nextStatus})`,
        triggerEvent,
        actionLink,
        actionLabel: isRejected
          ? undefined
          : ivRow
          ? 'Open Round 2 Interview Room'
          : 'Open Student Portal Link',
        vars: {
          student_name: String(stu.full_name),
          application_id: String(cand.application_id),
          company_name: 'KORLANCE',
          domain: String(cand.domain),
          assessment_name: asmRow ? String(asmRow.title) : String(cand.domain),
          interview_date: ivRow ? String(ivRow.date) : 'Upcoming Slot',
          interview_time: ivRow ? formatTime12Backend(String(ivRow.time)) : 'To be announced',
          assessment_link: actionLink ? `${origin}${actionLink}` : origin,
          sender_email: senderEmail || 'hr@korlance.in',
        },
      });
    }

    const updatedCand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id) as Row;
    res.json({
      candidate: mapCandidate(updatedCand, false),
      communication: commResult?.log ?? null,
    });
  }
);

recruitmentRouter.post('/candidates/bulk-status', requireStaff(['admin', 'hr']), (req: AuthenticatedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
  const nextStatus = String(req.body?.status || '').trim();
  if (!ids.length || !nextStatus) {
    res.status(400).json({ error: 'Candidate IDs and target status are required.' });
    return;
  }

  const actor = req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR';
  const round2Unlocked =
    nextStatus === 'Selected for Round 2' ||
    nextStatus === 'Interview Scheduled' ||
    nextStatus === 'Final Selected'
      ? 1
      : 0;

  const stmt = db.prepare(
    `UPDATE candidates SET selection_status = ?, round2_unlocked = CASE WHEN ? = 1 THEN 1 ELSE round2_unlocked END WHERE id = ?`
  );
  for (const cid of ids) {
    stmt.run(nextStatus, round2Unlocked, cid);
    const cand = db.prepare('SELECT student_id FROM candidates WHERE id = ?').get(cid) as
      | { student_id: string }
      | undefined;
    if (cand) {
      addActivityEvent({
        candidateId: cid,
        studentId: cand.student_id,
        type: 'BULK_STATUS_CHANGE',
        title: `Bulk Status -> ${nextStatus}`,
        description: `Updated in bulk action by ${actor}.`,
        actor,
      });
    }
  }
  res.json({ ok: true, updatedCount: ids.length });
});

function deleteCandidateRecords(rawIds: string[]): number {
  const uniqueIds = Array.from(new Set(rawIds.map((v) => String(v).trim()).filter(Boolean)));
  if (uniqueIds.length === 0) return 0;

  let deletedCount = 0;
  const studentIdsToCheck = new Set<string>();

  db.exec('BEGIN');
  try {
    const findCand = db.prepare('SELECT id, student_id, application_id FROM candidates WHERE id = ?');
    const delEvals = db.prepare('DELETE FROM evaluations WHERE candidate_id = ?');
    const delInterviews = db.prepare('DELETE FROM interviews WHERE candidate_id = ?');
    const delProctoring = db.prepare('DELETE FROM proctoring_records WHERE candidate_id = ?');
    const delRetests = db.prepare('DELETE FROM retest_requests WHERE candidate_id = ?');
    const delResults = db.prepare('DELETE FROM assessment_results WHERE candidate_id = ?');
    const delAttempts = db.prepare('DELETE FROM test_attempts WHERE candidate_id = ?');
    const delActivitiesByCand = db.prepare('DELETE FROM activity_events WHERE candidate_id = ?');
    const delComms = db.prepare('DELETE FROM communication_logs WHERE candidate_id = ?');
    const delCandidate = db.prepare('DELETE FROM candidates WHERE id = ?');
    const countRemaining = db.prepare('SELECT COUNT(*) AS cnt FROM candidates WHERE student_id = ?');
    const delActivitiesByStu = db.prepare('DELETE FROM activity_events WHERE student_id = ?');
    const delStudent = db.prepare('DELETE FROM students WHERE id = ?');

    for (const cid of uniqueIds) {
      const candRow = findCand.get(cid) as { id: string; student_id: string; application_id: string } | undefined;
      if (!candRow) continue;

      studentIdsToCheck.add(candRow.student_id);
      delEvals.run(cid);
      delInterviews.run(cid);
      delProctoring.run(cid);
      delRetests.run(cid);
      delResults.run(cid);
      delAttempts.run(cid);
      delActivitiesByCand.run(cid);
      delComms.run(cid);
      const result = delCandidate.run(cid);
      if (Number(result.changes || 0) > 0) {
        deletedCount += 1;
      }
    }

    for (const sid of studentIdsToCheck) {
      const rem = countRemaining.get(sid) as { cnt: number } | undefined;
      if (!rem || Number(rem.cnt || 0) === 0) {
        delActivitiesByStu.run(sid);
        delStudent.run(sid);
      }
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  return deletedCount;
}

recruitmentRouter.delete('/candidates/:id', requireStaff(['admin', 'hr']), (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id || '').trim();
  if (!id) {
    res.status(400).json({ error: 'Candidate ID is required.' });
    return;
  }
  const deletedCount = deleteCandidateRecords([id]);
  if (deletedCount === 0) {
    res.status(404).json({ error: 'Candidate not found.' });
    return;
  }
  res.json({ ok: true, deletedCount });
});

recruitmentRouter.post('/candidates/bulk-delete', requireStaff(['admin', 'hr']), (req: AuthenticatedRequest, res) => {
  const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(String) : [];
  if (!ids.length) {
    res.status(400).json({ error: 'At least one candidate ID is required.' });
    return;
  }
  const deletedCount = deleteCandidateRecords(ids);
  res.json({ ok: true, deletedCount });
});

recruitmentRouter.post('/candidates/:id/notes', requireStaff(['admin', 'hr']), (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const note = String(req.body?.note || '').trim();
  const row = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id) as Row | undefined;
  if (!row || !note) {
    res.status(400).json({ error: 'Candidate and note text are required.' });
    return;
  }
  const existingNotes = JSON.parse(String(row.notes_json || '[]')) as string[];
  const actor = req.auth?.tokenType === 'staff' ? req.auth.name : 'HR';
  const datedNote = `[${actor}] ${note}`;
  const updatedNotes = [datedNote, ...existingNotes];
  db.prepare('UPDATE candidates SET notes_json = ? WHERE id = ?').run(JSON.stringify(updatedNotes), id);
  const fresh = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id) as Row;
  res.json({ candidate: mapCandidate(fresh, false) });
});

// 5. Share Assessment Link & Share Interview Link + Unlock Round 2 AM/PM
recruitmentRouter.post(
  '/candidates/:id/share-assessment',
  requireStaff(['admin', 'hr']),
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const cand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id) as Row | undefined;
    if (!cand) {
      res.status(404).json({ error: 'Candidate not found.' });
      return;
    }
    const stu = db.prepare('SELECT * FROM students WHERE id = ?').get(String(cand.student_id)) as Row;
    const asmRow = req.body?.assessmentId
      ? (db.prepare('SELECT * FROM assessments WHERE id = ?').get(String(req.body.assessmentId)) as Row | undefined)
      : findAssessmentForDomain(String(cand.domain));

    if (!asmRow) {
      res.status(404).json({ error: 'No matching Round 1 assessment found for candidate domain.' });
      return;
    }

    const invToken = String(cand.invite_token || '') || makeInviteToken();
    const expiresAt = String(cand.invite_expires_at || '') || computeInviteExpiryIso();
    if (!cand.invite_token || !cand.invite_expires_at) {
      db.prepare('UPDATE candidates SET invite_token = ?, invite_expires_at = ? WHERE id = ?').run(
        invToken,
        expiresAt,
        id
      );
    }

    db.prepare(
      "UPDATE candidates SET assessment_status = 'Invited', current_round = 'Round 1 Assessment' WHERE id = ?"
    ).run(id);

    const origin = resolveSafeOriginUrl(req.body?.originUrl, req);
    const relativeLink = `/assessment-invite/${id}/${String(asmRow.id)}?token=${invToken}`;
    const fullUrl = `${origin}${relativeLink}`;
    const senderEmail = req.body?.senderEmail
      ? resolveAuthorizedSenderEmail(String(req.body.senderEmail))
      : undefined;
    const actor = req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR';

    addActivityEvent({
      candidateId: id,
      studentId: String(stu.id),
      assessmentId: String(asmRow.id),
      type: 'ASSESSMENT_INVITED',
      title: 'Round 1 Assessment Link Shared',
      description: `Direct Round 1 invite shared for ${String(asmRow.title)}.`,
      actor,
    });

    const { log, mailOutcome } = await createCommAndDispatch({
      candidateId: id,
      candidateName: String(stu.full_name),
      recipientEmail: String(stu.email),
      senderEmail,
      templateKey: 'assessment_invitation',
      templateNameFallback: 'Assessment Invitation',
      ruleName: 'HR Round 1 Assessment Dispatch',
      triggerEvent: 'ASSESSMENT_SCHEDULED',
      subjectOverride: req.body?.customSubject ? String(req.body.customSubject) : undefined,
      bodyOverride: req.body?.customBody ? String(req.body.customBody) : undefined,
      actionLink: relativeLink,
      actionLabel: 'Open Round 1 Assessment',
      vars: {
        student_name: String(stu.full_name),
        application_id: String(cand.application_id),
        company_name: 'KORLANCE',
        domain: String(cand.domain),
        assessment_name: String(asmRow.title),
        assessment_date: 'Active Now',
        assessment_time: `${Number(asmRow.duration_minutes)} Mins`,
        assessment_link: fullUrl,
        sender_email: senderEmail || 'hr@korlance.in',
      },
    });

    const updatedCand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id) as Row;
    res.json({
      candidate: mapCandidate(updatedCand, false),
      link: relativeLink,
      fullUrl,
      log,
      mailOutcome,
    });
  }
);

recruitmentRouter.post(
  '/candidates/:id/unlock-round2',
  requireStaff(['admin', 'hr']),
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const date = String(req.body?.date || '').trim();
    const rawTime = String(req.body?.time || '10:00 AM').trim();
    const time12 = formatTime12Backend(rawTime);
    const round = String(req.body?.round || 'Technical Interview');
    const interviewerId = String(req.body?.interviewerId || 'usr-hr-1');
    const interviewerName = String(req.body?.interviewerName || 'KORLANCE HR Panel');
    const senderEmail = req.body?.senderEmail
      ? resolveAuthorizedSenderEmail(String(req.body.senderEmail))
      : undefined;
    const origin = resolveSafeOriginUrl(req.body?.originUrl, req);

    const cand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id) as Row | undefined;
    if (!cand || !date) {
      res.status(400).json({ error: 'Candidate and interview date are required.' });
      return;
    }
    const stu = db.prepare('SELECT * FROM students WHERE id = ?').get(String(cand.student_id)) as Row;
    const invToken = String(cand.invite_token || '') || makeInviteToken();
    const expiresAt = String(cand.invite_expires_at || '') || computeInviteExpiryIso();

    const interviewId = makeId('int');
    const relativeLink = `/interview-invite/${id}/${interviewId}?token=${invToken}`;
    const fullUrl = `${origin}${relativeLink}`;

    db.prepare(
      `INSERT INTO interviews (id, candidate_id, candidate_name, application_id, domain, round, interviewer_id, interviewer_name, date, time, meeting_link, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled', ?)`
    ).run(
      interviewId,
      id,
      String(stu.full_name),
      String(cand.application_id),
      String(cand.domain),
      round,
      interviewerId,
      interviewerName,
      date,
      time12,
      relativeLink,
      req.body?.notes ? String(req.body.notes) : 'Round 2 Unlocked & Live Portal Video Room Ready'
    );

    const scheduledStatus =
      round === 'Technical Interview' ? 'Technical Interview Scheduled' : 'HR Interview Scheduled';
    db.prepare(
      `UPDATE candidates SET round2_unlocked = 1, round2_status = 'Unlocked', selection_status = ?, current_round = 'Round 2 Interview', invite_token = ?, invite_expires_at = ? WHERE id = ?`
    ).run(scheduledStatus, invToken, expiresAt, id);

    const actor = req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR';
    addActivityEvent({
      candidateId: id,
      studentId: String(stu.id),
      type: 'ROUND2_UNLOCKED_SCHEDULED',
      title: `Round 2 Unlocked (${date} · ${time12})`,
      description: `${round} scheduled by ${actor}. Live video interview link generated.`,
      actor,
    });

    const { log, mailOutcome } = await createCommAndDispatch({
      candidateId: id,
      candidateName: String(stu.full_name),
      recipientEmail: String(stu.email),
      senderEmail,
      templateKey: 'interview_invitation',
      templateNameFallback: 'Round 2 Video Interview Invitation',
      ruleName: 'Round 2 Unlock & Schedule Trigger',
      triggerEvent: 'INTERVIEW_SCHEDULED',
      actionLink: relativeLink,
      actionLabel: 'Join Round 2 Live Video Interview',
      vars: {
        student_name: String(stu.full_name),
        application_id: String(cand.application_id),
        company_name: 'KORLANCE',
        domain: String(cand.domain),
        interview_date: date,
        interview_time: time12,
        assessment_link: fullUrl,
        sender_email: senderEmail || 'hr@korlance.in',
      },
    });

    const updatedCand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id) as Row;
    const ivRow = db.prepare('SELECT * FROM interviews WHERE id = ?').get(interviewId) as Row;
    res.status(201).json({
      candidate: mapCandidate(updatedCand, false),
      interview: mapInterview(ivRow),
      link: relativeLink,
      fullUrl,
      log,
      mailOutcome,
    });
  }
);

recruitmentRouter.post(
  '/candidates/:id/share-interview',
  requireStaff(['admin', 'hr']),
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const cand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id) as Row | undefined;
    if (!cand) {
      res.status(404).json({ error: 'Candidate not found.' });
      return;
    }
    const stu = db.prepare('SELECT * FROM students WHERE id = ?').get(String(cand.student_id)) as Row;
    const invToken = String(cand.invite_token || '') || makeInviteToken();
    const expiresAt = String(cand.invite_expires_at || '') || computeInviteExpiryIso();

    let ivRow = (
      req.body?.interviewId
        ? db.prepare('SELECT * FROM interviews WHERE id = ?').get(String(req.body.interviewId))
        : db.prepare('SELECT * FROM interviews WHERE candidate_id = ? ORDER BY date DESC LIMIT 1').get(id)
    ) as Row | undefined;

    if (!ivRow) {
      const ivId = makeId('int');
      const today = new Date().toISOString().slice(0, 10);
      const time12 = formatTime12Backend(req.body?.time ? String(req.body.time) : '11:00 AM');
      const rel = `/interview-invite/${id}/${ivId}?token=${invToken}`;
      db.prepare(
        `INSERT INTO interviews (id, candidate_id, candidate_name, application_id, domain, round, interviewer_id, interviewer_name, date, time, meeting_link, status, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled', 'Direct live portal video interview room created')`
      ).run(
        ivId,
        id,
        String(stu.full_name),
        String(cand.application_id),
        String(cand.domain),
        'Round 2 Interview',
        'usr-hr-1',
        req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR',
        req.body?.date ? String(req.body.date) : today,
        time12,
        rel
      );
      ivRow = db.prepare('SELECT * FROM interviews WHERE id = ?').get(ivId) as Row;
    } else if (!String(ivRow.meeting_link).includes('token=')) {
      const fixedLink = `${String(ivRow.meeting_link)}?token=${invToken}`;
      db.prepare('UPDATE interviews SET meeting_link = ? WHERE id = ?').run(fixedLink, String(ivRow.id));
      ivRow = db.prepare('SELECT * FROM interviews WHERE id = ?').get(String(ivRow.id)) as Row;
    }

    const shareStatus =
      String(ivRow.round) === 'Technical Interview'
        ? 'Technical Interview Scheduled'
        : 'HR Interview Scheduled';
    db.prepare(
      "UPDATE candidates SET round2_unlocked = 1, round2_status = 'Unlocked', selection_status = CASE WHEN selection_status IN ('Registered', 'Assessment Scheduled', 'Assessment Submitted', 'Round 1 Completed', 'Shortlisted', 'Selected for Round 2') THEN ? ELSE selection_status END, invite_token = ?, invite_expires_at = ? WHERE id = ?"
    ).run(shareStatus, invToken, expiresAt, id);

    const origin = resolveSafeOriginUrl(req.body?.originUrl, req);
    const relativeLink = String(ivRow.meeting_link);
    const fullUrl = `${origin}${relativeLink}`;
    const senderEmail = req.body?.senderEmail
      ? resolveAuthorizedSenderEmail(String(req.body.senderEmail))
      : undefined;

    const { log, mailOutcome } = await createCommAndDispatch({
      candidateId: id,
      candidateName: String(stu.full_name),
      recipientEmail: String(stu.email),
      senderEmail,
      templateKey: 'interview_invitation',
      templateNameFallback: 'Interview Invitation',
      ruleName: 'HR Video Interview Link Dispatch',
      triggerEvent: 'INTERVIEW_SCHEDULED',
      subjectOverride: req.body?.customSubject ? String(req.body.customSubject) : undefined,
      bodyOverride: req.body?.customBody ? String(req.body.customBody) : undefined,
      actionLink: relativeLink,
      actionLabel: 'Join Portal Video Call',
      vars: {
        student_name: String(stu.full_name),
        application_id: String(cand.application_id),
        company_name: 'KORLANCE',
        domain: String(cand.domain),
        interview_date: String(ivRow.date),
        interview_time: formatTime12Backend(String(ivRow.time)),
        assessment_link: fullUrl,
        sender_email: senderEmail || 'hr@korlance.in',
      },
    });

    const updatedCand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(id) as Row;
    res.json({
      candidate: mapCandidate(updatedCand, false),
      interview: mapInterview(ivRow),
      link: relativeLink,
      fullUrl,
      log,
      mailOutcome,
    });
  }
);

// 6. Interviews & Scorecards
recruitmentRouter.post('/interviews', requireStaff(['admin', 'hr']), async (req: AuthenticatedRequest, res) => {
  const candidateId = String(req.body?.candidateId || '');
  const date = String(req.body?.date || '').trim();
  const time12 = formatTime12Backend(String(req.body?.time || '10:00 AM'));
  const round = String(req.body?.round || 'Technical Interview');
  const interviewerId = String(req.body?.interviewerId || 'usr-hr-1');
  const interviewerName = String(req.body?.interviewerName || 'KORLANCE HR Panel');
  const origin = resolveSafeOriginUrl(req.body?.originUrl, req);

  const cand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(candidateId) as Row | undefined;
  if (!cand || !date) {
    res.status(400).json({ error: 'Valid candidateId and date are required.' });
    return;
  }
  const stu = db.prepare('SELECT * FROM students WHERE id = ?').get(String(cand.student_id)) as Row;
  const invToken = String(cand.invite_token || '') || makeInviteToken();
  const expiresAt = String(cand.invite_expires_at || '') || computeInviteExpiryIso();
  const id = makeId('int');
  const relativeLink = `/interview-invite/${candidateId}/${id}?token=${invToken}`;

  db.prepare(
    `INSERT INTO interviews (id, candidate_id, candidate_name, application_id, domain, round, interviewer_id, interviewer_name, date, time, meeting_link, status, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Scheduled', ?)`
  ).run(
    id,
    candidateId,
    String(stu.full_name),
    String(cand.application_id),
    String(cand.domain),
    round,
    interviewerId,
    interviewerName,
    date,
    time12,
    relativeLink,
    req.body?.notes ? String(req.body.notes) : ''
  );

  const createIvStatus =
    round === 'Technical Interview' ? 'Technical Interview Scheduled' : 'HR Interview Scheduled';
  db.prepare(
    "UPDATE candidates SET round2_unlocked = 1, round2_status = 'Unlocked', selection_status = ?, current_round = ?, invite_token = ?, invite_expires_at = ? WHERE id = ?"
  ).run(createIvStatus, round, invToken, expiresAt, candidateId);

  const actor = req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR';
  addActivityEvent({
    candidateId,
    studentId: String(stu.id),
    type: 'INTERVIEW_SCHEDULED',
    title: `${round} Scheduled (${date} · ${time12})`,
    description: `Scheduled with ${interviewerName}.`,
    actor,
  });

  const { log, mailOutcome } = await createCommAndDispatch({
    candidateId,
    candidateName: String(stu.full_name),
    recipientEmail: String(stu.email),
    senderEmail: req.body?.senderEmail
      ? resolveAuthorizedSenderEmail(String(req.body.senderEmail))
      : undefined,
    templateKey: 'interview_invitation',
    templateNameFallback: 'Interview Invitation',
    ruleName: 'Interview Schedule Notification',
    triggerEvent: 'INTERVIEW_SCHEDULED',
    actionLink: relativeLink,
    actionLabel: 'Join Interview Room',
    vars: {
      student_name: String(stu.full_name),
      application_id: String(cand.application_id),
      company_name: 'KORLANCE',
      domain: String(cand.domain),
      interview_date: date,
      interview_time: time12,
      assessment_link: `${origin}${relativeLink}`,
      sender_email: req.body?.senderEmail ? String(req.body.senderEmail) : 'hr@korlance.in',
    },
  });

  const ivRow = db.prepare('SELECT * FROM interviews WHERE id = ?').get(id) as Row;
  res.status(201).json({ interview: mapInterview(ivRow), log, mailOutcome });
});

recruitmentRouter.patch('/interviews/:id/status', requireStaff(['admin', 'hr']), (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const status = String(req.body?.status || 'Scheduled');
  db.prepare('UPDATE interviews SET status = ? WHERE id = ?').run(status, id);
  const row = db.prepare('SELECT * FROM interviews WHERE id = ?').get(id) as Row | undefined;
  if (!row) {
    res.status(404).json({ error: 'Interview not found.' });
    return;
  }
  if (status === 'Completed') {
    const cand = db
      .prepare('SELECT id, student_id FROM candidates WHERE id = ?')
      .get(String(row.candidate_id)) as { id: string; student_id: string } | undefined;
    if (cand) {
      db.prepare(
        "UPDATE candidates SET round2_status = 'Completed', current_round = 'Round 2 Completed' WHERE id = ?"
      ).run(cand.id);
      const actor = req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR';
      addActivityEvent({
        candidateId: cand.id,
        studentId: cand.student_id,
        type: 'INTERVIEW_COMPLETED',
        title: `${String(row.round)} Marked Completed`,
        description: `Interview room session completed cleanly by ${actor}.`,
        actor,
      });
    }
  }
  res.json({ interview: mapInterview(row) });
});

recruitmentRouter.post('/evaluations', requireStaff(['admin', 'hr']), (req: AuthenticatedRequest, res) => {
  const interviewId = String(req.body?.interviewId || '');
  const candidateId = String(req.body?.candidateId || '');
  const round = String(req.body?.round || 'Technical Interview');
  const scores = req.body?.scores || {};
  const remarks = String(req.body?.remarks || '');
  const recommendation = String(req.body?.recommendation || 'Recommended');

  const cand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(candidateId) as Row | undefined;
  if (!cand) {
    res.status(404).json({ error: 'Candidate not found.' });
    return;
  }

  const values = [
    Number(scores.technicalKnowledge || 8),
    Number(scores.problemSolving || 8),
    Number(scores.communication || 8),
    Number(scores.projectUnderstanding || 8),
    Number(scores.domainKnowledge || 8),
    Number(scores.confidenceClarity || 8),
  ];
  const avg = Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10;
  const evaluatorId = req.auth?.tokenType === 'staff' ? req.auth.userId : 'usr-hr-1';
  const evaluatorName = req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR';
  const now = new Date().toISOString();

  const existingEval = interviewId
    ? (db.prepare('SELECT id FROM evaluations WHERE interview_id = ?').get(interviewId) as
        | { id: string }
        | undefined)
    : undefined;
  const id = existingEval ? existingEval.id : makeId('evl');

  if (existingEval) {
    db.prepare(
      `UPDATE evaluations SET evaluator_id = ?, evaluator_name = ?, round = ?, scores_json = ?, average_score = ?, remarks = ?, recommendation = ?, submitted_at = ? WHERE id = ?`
    ).run(evaluatorId, evaluatorName, round, JSON.stringify(scores), avg, remarks, recommendation, now, id);
  } else {
    db.prepare(
      `INSERT INTO evaluations (id, interview_id, candidate_id, evaluator_id, evaluator_name, round, scores_json, average_score, remarks, recommendation, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, interviewId, candidateId, evaluatorId, evaluatorName, round, JSON.stringify(scores), avg, remarks, recommendation, now);
  }

  if (interviewId) {
    db.prepare("UPDATE interviews SET status = 'Completed' WHERE id = ?").run(interviewId);
  }

  const nextFinal =
    recommendation === 'Strongly Recommended' || recommendation === 'Recommended'
      ? 'Recommended'
      : recommendation === 'Not Recommended'
        ? 'Rejected'
        : 'On Hold';
  const nextSelectionStatus =
    recommendation === 'Not Recommended'
      ? 'Rejected'
      : recommendation === 'On Hold'
        ? 'On Hold'
        : cand.selection_status === 'Final Selected'
          ? 'Final Selected'
          : 'Shortlisted';

  db.prepare(
    `UPDATE candidates SET hr_evaluation_status = 'Completed', technical_evaluation_status = 'Completed', final_decision = ?, round2_status = 'Completed', current_round = 'Round 2 Completed', selection_status = ? WHERE id = ?`
  ).run(nextFinal, nextSelectionStatus, candidateId);

  addActivityEvent({
    candidateId,
    studentId: String(cand.student_id),
    type: 'EVALUATION_SUBMITTED',
    title: `Interview Scorecard Submitted (${recommendation})`,
    description: `Avg rating ${avg}/10 recorded by ${evaluatorName}.`,
    actor: evaluatorName,
  });

  const row = db.prepare('SELECT * FROM evaluations WHERE id = ?').get(id) as Row;
  res.status(201).json({ evaluation: mapEvaluation(row) });
});

// 7. Communication Logs: Edit Subject/Body/Sender & Live SMTP Resend/Dispatch
recruitmentRouter.patch(
  '/communications/:id',
  requireStaff(['admin', 'hr']),
  async (req, res) => {
    const id = String(req.params.id);
    const existing = db.prepare('SELECT * FROM communication_logs WHERE id = ?').get(id) as
      | Row
      | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Communication log not found.' });
      return;
    }

    const rawSender = req.body?.senderEmail ? String(req.body.senderEmail).trim().toLowerCase() : '';
    const senderPasskey = req.body?.senderPasskey ? String(req.body.senderPasskey) : undefined;
    saveSenderPasskeyIfProvided(rawSender || undefined, senderPasskey);
    const senderEmail = rawSender
      ? resolveAuthorizedSenderEmail(rawSender)
      : String(existing.sender_email);
    const subject = req.body?.subject ? String(req.body.subject) : String(existing.subject);
    const bodyPreview =
      req.body?.bodyPreview !== undefined ? String(req.body.bodyPreview) : String(existing.body_preview);
    const dispatchNow = req.body?.dispatchNow !== false;
    const now = new Date().toISOString();

    let nextStatus = req.body?.status ? String(req.body.status) : String(existing.status);
    let deliveryError: string | null = null;
    let mailOutcome = null;

    if (dispatchNow) {
      mailOutcome = await dispatchCompanyMail({
        senderEmail,
        to: String(existing.recipient_email),
        subject,
        text: bodyPreview,
      });
      nextStatus = mailOutcome.statusLabel;
      deliveryError = mailOutcome.error || null;
    }

    db.prepare(
      `UPDATE communication_logs SET sender_email = ?, subject = ?, body_preview = ?, status = ?, last_edited_at = ?, delivery_error = ? WHERE id = ?`
    ).run(senderEmail, subject, bodyPreview, nextStatus, now, deliveryError, id);

    const updated = db.prepare('SELECT * FROM communication_logs WHERE id = ?').get(id) as Row;
    res.json({ log: mapCommunicationLog(updated), mailOutcome });
  }
);

// Batch Auto & Manual Dispatch for Imported Student Queue
recruitmentRouter.post(
  '/communications/bulk-dispatch',
  requireStaff(['admin', 'hr']),
  async (req: AuthenticatedRequest, res) => {
    const autoLogIds = Array.isArray(req.body?.autoLogIds) ? req.body.autoLogIds.map(String) : [];
    const manualLogIds = Array.isArray(req.body?.manualLogIds) ? req.body.manualLogIds.map(String) : [];
    const rawCustomSender = req.body?.senderEmail ? String(req.body.senderEmail).trim().toLowerCase() : '';
    const senderPasskey = req.body?.senderPasskey ? String(req.body.senderPasskey) : undefined;
    saveSenderPasskeyIfProvided(rawCustomSender || undefined, senderPasskey);
    const customSender = rawCustomSender ? resolveAuthorizedSenderEmail(rawCustomSender) : '';

    let sentCount = 0;
    let failedCount = 0;
    let manualCount = 0;
    const updatedLogs: unknown[] = [];
    const now = new Date().toISOString();

    const findStmt = db.prepare('SELECT * FROM communication_logs WHERE id = ?');
    const updateStmt = db.prepare(
      'UPDATE communication_logs SET sender_email = ?, status = ?, last_edited_at = ?, delivery_error = ? WHERE id = ?'
    );

    for (const logId of autoLogIds) {
      const existing = findStmt.get(logId) as Row | undefined;
      if (!existing) continue;
      const senderEmail = customSender || String(existing.sender_email || 'hr@korlance.in');
      const mailOutcome = await dispatchCompanyMail({
        senderEmail,
        to: String(existing.recipient_email),
        subject: String(existing.subject),
        text: String(existing.body_preview),
      });
      if (mailOutcome.dispatched) sentCount += 1;
      else failedCount += 1;

      updateStmt.run(
        mailOutcome.senderUsed || senderEmail,
        mailOutcome.statusLabel,
        now,
        mailOutcome.error || null,
        logId
      );
      const updated = findStmt.get(logId) as Row;
      updatedLogs.push(mapCommunicationLog(updated));
    }

    for (const logId of manualLogIds) {
      const existing = findStmt.get(logId) as Row | undefined;
      if (!existing) continue;
      const senderEmail = customSender || String(existing.sender_email || 'hr@korlance.in');
      manualCount += 1;
      updateStmt.run(senderEmail, 'OPENED IN BROWSER DRAFT', now, null, logId);
      const updated = findStmt.get(logId) as Row;
      updatedLogs.push(mapCommunicationLog(updated));
    }

    res.json({
      ok: true,
      sentCount,
      failedCount,
      manualCount,
      updatedLogs,
    });
  }
);

// 8. Email Templates & Automation Rules
recruitmentRouter.patch('/templates/:id', requireStaff(['admin', 'hr']), (req, res) => {
  const id = String(req.params.id);
  const existing = db.prepare('SELECT * FROM email_templates WHERE id = ?').get(id) as Row | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Email template not found.' });
    return;
  }
  const subject = req.body?.subject ? String(req.body.subject) : String(existing.subject);
  const body = req.body?.body ? String(req.body.body) : String(existing.body);
  const now = new Date().toISOString();
  db.prepare('UPDATE email_templates SET subject = ?, body = ?, updated_at = ? WHERE id = ?').run(
    subject,
    body,
    now,
    id
  );
  const updated = db.prepare('SELECT * FROM email_templates WHERE id = ?').get(id) as Row;
  res.json({ template: mapEmailTemplate(updated) });
});

recruitmentRouter.post('/rules/:id/toggle', requireStaff(['admin', 'hr']), (req, res) => {
  const id = String(req.params.id);
  const row = db.prepare('SELECT * FROM automation_rules WHERE id = ?').get(id) as Row | undefined;
  if (!row) {
    res.status(404).json({ error: 'Automation rule not found.' });
    return;
  }
  const next = Boolean(row.enabled) ? 0 : 1;
  db.prepare('UPDATE automation_rules SET enabled = ? WHERE id = ?').run(next, id);
  const updated = db.prepare('SELECT * FROM automation_rules WHERE id = ?').get(id) as Row;
  res.json({ rule: mapAutomationRule(updated) });
});

recruitmentRouter.post('/rules', requireStaff(['admin', 'hr']), (req, res) => {
  const id = makeId('rule');
  db.prepare(
    `INSERT INTO automation_rules (id, name, trigger_event, condition_domain, condition_campaign_id, condition_round, action, template_id, enabled)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    String(req.body?.name || 'Custom Automation Rule'),
    String(req.body?.trigger || 'ASSESSMENT_SCHEDULED'),
    String(req.body?.conditionDomain || 'All Domains'),
    String(req.body?.conditionCampaignId || 'ALL'),
    String(req.body?.conditionRound || 'All Rounds'),
    String(req.body?.action || 'Generate & dispatch email notification'),
    String(req.body?.templateId || 'tpl-02'),
    req.body?.enabled !== false ? 1 : 0
  );
  const row = db.prepare('SELECT * FROM automation_rules WHERE id = ?').get(id) as Row;
  res.status(201).json({ rule: mapAutomationRule(row) });
});

// 9. Activity Review & Proctoring Review
recruitmentRouter.patch('/activities/:id/review', requireStaff(['admin', 'hr']), (req, res) => {
  const id = String(req.params.id);
  const status = String(req.body?.reviewStatus || 'Reviewed');
  const remarks = req.body?.adminRemarks ? String(req.body.adminRemarks) : null;
  db.prepare('UPDATE activity_events SET review_status = ?, admin_remarks = ? WHERE id = ?').run(
    status,
    remarks,
    id
  );
  const row = db.prepare('SELECT * FROM activity_events WHERE id = ?').get(id) as Row | undefined;
  res.json({ activity: row ? mapActivity(row) : null });
});

recruitmentRouter.patch('/proctoring/:id/review', requireStaff(['admin', 'hr']), (req, res) => {
  const id = String(req.params.id);
  const reviewStatus = String(req.body?.reviewStatus || 'Reviewed');
  const monitoringStatus = req.body?.monitoringStatus
    ? String(req.body.monitoringStatus)
    : undefined;
  if (monitoringStatus) {
    db.prepare('UPDATE proctoring_records SET review_status = ?, monitoring_status = ? WHERE id = ?').run(
      reviewStatus,
      monitoringStatus,
      id
    );
  } else {
    db.prepare('UPDATE proctoring_records SET review_status = ? WHERE id = ?').run(reviewStatus, id);
  }
  const row = db.prepare('SELECT * FROM proctoring_records WHERE id = ?').get(id) as Row | undefined;
  res.json({ proctoringRecord: row ? mapProctoring(row) : null });
});

// 10. Notifications (Staff notifications cannot be dismissed by students)
recruitmentRouter.post('/notifications/:id/read', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const row = db.prepare('SELECT roles_json FROM notifications WHERE id = ?').get(id) as
    | { roles_json: string }
    | undefined;
  if (!row) {
    res.json({ ok: true });
    return;
  }
  if (isStudentAuth(req.auth) && !row.roles_json.includes('student')) {
    res.status(403).json({ error: 'Students cannot dismiss staff notifications.' });
    return;
  }
  db.prepare('UPDATE notifications SET read = 1 WHERE id = ?').run(id);
  res.json({ ok: true });
});

recruitmentRouter.post('/notifications/read-all', requireStaff(['admin', 'hr']), (_req, res) => {
  db.prepare('UPDATE notifications SET read = 1').run();
  res.json({ ok: true });
});
