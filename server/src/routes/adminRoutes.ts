import { Router } from 'express';
import { db, purgeAllStudentData } from '../db.js';
import { getSettingsObject, resolveCourseRow } from '../helpers.js';
import { dispatchCompanyMail, verifySmtpConnection } from '../mailer.js';
import {
  mapAssessment,
  mapCampaign,
  mapCourse,
  mapQuestion,
  mapSmtpAccountPublic,
  mapStaffUser,
} from '../mappers.js';
import { AuthenticatedRequest, requireAuth, requireStaff } from '../middleware.js';
import { encryptSecret, hashPassword, isUnsafeSmtpHost, makeId } from '../security.js';

type Row = Record<string, unknown>;

export const adminRouter = Router();
adminRouter.use(requireAuth);

// 1. Staff / Admin & HR Credentials CRUD (Admin Only)
adminRouter.post('/admin/staff', requireStaff(['admin']), (req: AuthenticatedRequest, res) => {
  const name = String(req.body?.name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const password = String(req.body?.password || '');
  const role = req.body?.role === 'admin' ? 'admin' : 'hr';
  const title = String(req.body?.title || (role === 'admin' ? 'Portal Admin' : 'HR Coordinator'));
  const department = String(req.body?.department || 'Talent & Operations');
  const location = req.body?.location === 'Bengaluru' ? 'Bengaluru' : 'Hyderabad';

  if (!name || !email || password.length < 6) {
    res.status(400).json({ error: 'Name, valid email ID, and password (min 6 chars) required.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM staff_users WHERE LOWER(email) = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'A staff login already exists with this email ID.' });
    return;
  }

  const id = makeId('usr');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO staff_users (id, name, email, password_hash, role, title, department, location, status, last_active_at, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Active', ?, ?)`
  ).run(id, name, email, hashPassword(password), role, title, department, location, now, now);

  const row = db.prepare('SELECT * FROM staff_users WHERE id = ?').get(id) as Row;
  res.status(201).json({ staff: mapStaffUser(row) });
});

adminRouter.patch('/admin/staff/:id', requireStaff(['admin']), (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const row = db.prepare('SELECT * FROM staff_users WHERE id = ?').get(id) as Row | undefined;
  if (!row) {
    res.status(404).json({ error: 'Staff user not found.' });
    return;
  }

  const nextName = req.body?.name ? String(req.body.name).trim() : String(row.name);
  const nextRole =
    req.body?.role === 'admin' || req.body?.role === 'hr' ? req.body.role : String(row.role);
  const nextStatus =
    req.body?.status === 'Active' || req.body?.status === 'Inactive'
      ? req.body.status
      : String(row.status);
  const nextTitle = req.body?.title ? String(req.body.title).trim() : String(row.title);
  const nextPasswordHash =
    typeof req.body?.password === 'string' && req.body.password.length >= 6
      ? hashPassword(req.body.password)
      : String(row.password_hash);

  const actorId = req.auth?.tokenType === 'staff' ? req.auth.userId : '';
  if (actorId && actorId === id && (nextRole !== 'admin' || nextStatus !== 'Active')) {
    res.status(400).json({ error: 'You cannot demote or deactivate your own active Admin account.' });
    return;
  }

  const wasActiveAdmin = row.role === 'admin' && row.status === 'Active';
  const staysActiveAdmin = nextRole === 'admin' && nextStatus === 'Active';
  if (wasActiveAdmin && !staysActiveAdmin) {
    const activeAdmins = (
      db
        .prepare("SELECT COUNT(*) AS cnt FROM staff_users WHERE role = 'admin' AND status = 'Active'")
        .get() as { cnt: number }
    ).cnt;
    if (activeAdmins <= 1) {
      res.status(400).json({ error: 'At least one active Super Admin account must remain enabled.' });
      return;
    }
  }

  db.prepare(
    `UPDATE staff_users SET name = ?, role = ?, status = ?, title = ?, password_hash = ? WHERE id = ?`
  ).run(nextName, nextRole, nextStatus, nextTitle, nextPasswordHash, id);

  const updated = db.prepare('SELECT * FROM staff_users WHERE id = ?').get(id) as Row;
  res.json({ staff: mapStaffUser(updated) });
});

adminRouter.post('/admin/students/purge-demo', requireStaff(['admin']), (_req, res) => {
  purgeAllStudentData();
  res.json({ ok: true, message: 'All student/candidate/attempt/interview logs cleared cleanly.' });
});

adminRouter.post('/admin/backup/restore', requireStaff(['admin']), (req, res) => {
  const payload = req.body?.snapshot ?? req.body ?? {};
  const students = Array.isArray(payload.students) ? payload.students : [];
  const candidates = Array.isArray(payload.candidates) ? payload.candidates : [];
  const interviews = Array.isArray(payload.interviews) ? payload.interviews : [];
  const evaluations = Array.isArray(payload.evaluations) ? payload.evaluations : [];
  const activities = Array.isArray(payload.activities) ? payload.activities : [];
  const communicationLogs = Array.isArray(payload.communicationLogs)
    ? payload.communicationLogs
    : [];

  if (students.length === 0 && candidates.length === 0 && interviews.length === 0) {
    res.status(400).json({ error: 'Uploaded snapshot JSON contains no student, candidate, or interview records.' });
    return;
  }

  let restoredStudents = 0;
  let restoredCandidates = 0;
  let restoredInterviews = 0;
  let restoredEvaluations = 0;

  db.exec('BEGIN');
  try {
    const insStu = db.prepare(
      `INSERT OR REPLACE INTO students (id, full_name, email, phone, college, degree, department, academic_year, graduation_year, skills_json, interested_domain, city, portfolio_url, profile_completion, registered_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const s of students) {
      if (!s?.id || !s?.email) continue;
      insStu.run(
        String(s.id),
        String(s.fullName || 'Student'),
        String(s.email).toLowerCase(),
        String(s.phone || ''),
        String(s.college || ''),
        String(s.degree || 'B.Tech'),
        String(s.department || ''),
        String(s.academicYear || '4th Year'),
        Number(s.graduationYear || 2027),
        JSON.stringify(Array.isArray(s.skills) ? s.skills : []),
        String(s.interestedDomain || 'Full Stack Web Development'),
        String(s.city || 'India'),
        s.portfolioUrl ? String(s.portfolioUrl) : null,
        Number(s.profileCompletion ?? 85),
        String(s.registeredAt || new Date().toISOString())
      );
      restoredStudents += 1;
    }

    const insCand = db.prepare(
      `INSERT OR REPLACE INTO candidates (id, application_id, student_id, campaign_id, campaign_name, domain, registration_date, current_round, assessment_status, selection_status, assigned_hr_id, round1_score, round1_max_score, round2_unlocked, round2_status, technical_evaluation_status, hr_evaluation_status, final_decision, documents_json, notes_json, retest_approved, retest_count, last_joined_at, invite_token)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const c of candidates) {
      if (!c?.id || !c?.studentId || !c?.applicationId) continue;
      insCand.run(
        String(c.id),
        String(c.applicationId),
        String(c.studentId),
        String(c.campaignId || 'cmp-01'),
        String(c.campaignName || 'KORLANCE Winter Cohort'),
        String(c.domain || 'Full Stack Web Development'),
        String(c.registrationDate || new Date().toISOString().slice(0, 10)),
        String(c.currentRound || 'Application Review'),
        String(c.assessmentStatus || 'Not Assigned'),
        String(c.selectionStatus || 'Registered'),
        String(c.assignedHrId || 'usr-hr-1'),
        c.round1Score !== undefined && c.round1Score !== null ? Number(c.round1Score) : null,
        c.round1MaxScore !== undefined && c.round1MaxScore !== null ? Number(c.round1MaxScore) : null,
        c.round2Unlocked ? 1 : 0,
        String(c.round2Status || 'Pending'),
        String(c.technicalEvaluationStatus || 'Pending'),
        String(c.hrEvaluationStatus || 'Pending'),
        String(c.finalDecision || 'Pending'),
        JSON.stringify(Array.isArray(c.documents) ? c.documents : []),
        JSON.stringify(Array.isArray(c.notes) ? c.notes : []),
        c.retestApproved ? 1 : 0,
        Number(c.retestCount || 0),
        c.lastJoinedAt ? String(c.lastJoinedAt) : null,
        String(c.inviteToken || makeId('inv'))
      );
      restoredCandidates += 1;
    }

    const insIv = db.prepare(
      `INSERT OR REPLACE INTO interviews (id, candidate_id, candidate_name, application_id, domain, round, interviewer_id, interviewer_name, date, time, meeting_link, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const iv of interviews) {
      if (!iv?.id || !iv?.candidateId) continue;
      insIv.run(
        String(iv.id),
        String(iv.candidateId),
        String(iv.candidateName || 'Candidate'),
        String(iv.applicationId || ''),
        String(iv.domain || ''),
        String(iv.round || 'HR Interview'),
        String(iv.interviewerId || 'usr-hr-1'),
        String(iv.interviewerName || 'KORLANCE HR'),
        String(iv.date || new Date().toISOString().slice(0, 10)),
        String(iv.time || '10:00 AM'),
        String(iv.meetingLink || ''),
        String(iv.status || 'Scheduled'),
        iv.notes ? String(iv.notes) : ''
      );
      restoredInterviews += 1;
    }

    const insEv = db.prepare(
      `INSERT OR REPLACE INTO evaluations (id, interview_id, candidate_id, evaluator_id, evaluator_name, round, scores_json, average_score, remarks, recommendation, submitted_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const ev of evaluations) {
      if (!ev?.id || !ev?.candidateId) continue;
      insEv.run(
        String(ev.id),
        String(ev.interviewId || ''),
        String(ev.candidateId),
        String(ev.evaluatorId || 'usr-hr-1'),
        String(ev.evaluatorName || 'KORLANCE HR'),
        String(ev.round || 'HR Interview'),
        JSON.stringify(ev.scores || {}),
        Number(ev.averageScore || 8),
        String(ev.remarks || ''),
        String(ev.recommendation || 'Recommended'),
        String(ev.submittedAt || new Date().toISOString())
      );
      restoredEvaluations += 1;
    }

    const insAct = db.prepare(
      `INSERT OR IGNORE INTO activity_events (id, candidate_id, student_id, campaign_id, assessment_id, type, title, description, timestamp, actor, category, source_type, review_status, admin_remarks)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const a of activities) {
      if (!a?.id || !a?.candidateId) continue;
      insAct.run(
        String(a.id),
        String(a.candidateId),
        String(a.studentId || ''),
        a.campaignId ? String(a.campaignId) : null,
        a.assessmentId ? String(a.assessmentId) : null,
        String(a.type || 'RESTORED'),
        String(a.title || ''),
        String(a.description || ''),
        String(a.timestamp || new Date().toISOString()),
        String(a.actor || 'System'),
        String(a.category || 'Informational'),
        String(a.sourceType || 'user_action'),
        String(a.reviewStatus || 'Cleared'),
        a.adminRemarks ? String(a.adminRemarks) : null
      );
    }

    const insComm = db.prepare(
      `INSERT OR IGNORE INTO communication_logs (id, candidate_id, candidate_name, sender_email, recipient_email, template_name, rule_name, trigger_event, subject, body_preview, action_link, action_label, status, created_at, delivery_error)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const l of communicationLogs) {
      if (!l?.id || !l?.candidateId) continue;
      insComm.run(
        String(l.id),
        String(l.candidateId),
        String(l.candidateName || ''),
        String(l.senderEmail || 'hr@korlance.in'),
        String(l.recipientEmail || ''),
        String(l.templateName || 'Communication'),
        String(l.ruleName || 'Restored'),
        String(l.trigger || 'ASSESSMENT_SCHEDULED'),
        String(l.subject || ''),
        String(l.bodyPreview || ''),
        l.actionLink ? String(l.actionLink) : null,
        l.actionLabel ? String(l.actionLabel) : null,
        String(l.status || 'SAVED DRAFT'),
        String(l.createdAt || new Date().toISOString()),
        l.deliveryError ? String(l.deliveryError) : null
      );
    }

    db.exec('COMMIT');
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }

  res.json({
    ok: true,
    restored: {
      students: restoredStudents,
      candidates: restoredCandidates,
      interviews: restoredInterviews,
      evaluations: restoredEvaluations,
    },
  });
});

// 2. Multi-Sender Company SMTP Accounts & Passkey Vault (Admin & HR)
adminRouter.get('/smtp', requireStaff(['admin', 'hr']), (_req, res) => {
  const rows = db
    .prepare('SELECT * FROM smtp_accounts ORDER BY is_default DESC, created_at ASC')
    .all() as Row[];
  res.json({ accounts: rows.map(mapSmtpAccountPublic) });
});

adminRouter.post('/smtp', requireStaff(['admin', 'hr']), (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  const label = String(req.body?.label || 'KORLANCE Mail Desk').trim();
  const host = String(req.body?.host || 'smtp.gmail.com').trim();
  const port = Number(req.body?.port || 465);
  const secure = req.body?.secure !== false;
  const authUser = String(req.body?.authUser || email).trim();
  const passkeyRaw = typeof req.body?.passkey === 'string' ? req.body.passkey.trim() : '';
  const isDefault = Boolean(req.body?.isDefault);

  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Valid company sender email ID required.' });
    return;
  }
  if (isUnsafeSmtpHost(host) || !Number.isInteger(port) || port < 1 || port > 65535) {
    res.status(400).json({ error: 'Unsafe or invalid SMTP host or port specified.' });
    return;
  }

  const now = new Date().toISOString();
  const existing = db
    .prepare('SELECT * FROM smtp_accounts WHERE LOWER(email) = ?')
    .get(email) as Row | undefined;

  if (isDefault) {
    db.prepare('UPDATE smtp_accounts SET is_default = 0').run();
  }

  if (existing) {
    const encryptedPass = passkeyRaw ? encryptSecret(passkeyRaw) : String(existing.encrypted_passkey);
    const nextStatus = encryptedPass ? 'Configured' : 'Needs Passkey';
    db.prepare(
      `UPDATE smtp_accounts SET label = ?, host = ?, port = ?, secure = ?, auth_user = ?, encrypted_passkey = ?, is_default = ?, status = ? WHERE id = ?`
    ).run(
      label,
      host,
      port,
      secure ? 1 : 0,
      authUser,
      encryptedPass,
      isDefault ? 1 : Number(existing.is_default),
      nextStatus,
      String(existing.id)
    );
    const updated = db.prepare('SELECT * FROM smtp_accounts WHERE id = ?').get(String(existing.id)) as Row;
    res.json({ account: mapSmtpAccountPublic(updated) });
    return;
  }

  const id = makeId('smtp');
  const encryptedPass = passkeyRaw ? encryptSecret(passkeyRaw) : '';
  db.prepare(
    `INSERT INTO smtp_accounts (id, label, email, host, port, secure, auth_user, encrypted_passkey, is_default, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    label,
    email,
    host,
    port,
    secure ? 1 : 0,
    authUser,
    encryptedPass,
    isDefault ? 1 : 0,
    encryptedPass ? 'Configured' : 'Needs Passkey',
    now
  );

  const created = db.prepare('SELECT * FROM smtp_accounts WHERE id = ?').get(id) as Row;
  res.status(201).json({ account: mapSmtpAccountPublic(created) });
});

adminRouter.post('/smtp/:id/verify', requireStaff(['admin', 'hr']), async (req, res) => {
  const result = await verifySmtpConnection(String(req.params.id));
  const row = db
    .prepare('SELECT * FROM smtp_accounts WHERE id = ?')
    .get(String(req.params.id)) as Row | undefined;
  res.json({
    ...result,
    account: row ? mapSmtpAccountPublic(row) : undefined,
  });
});

adminRouter.post('/smtp/:id/test-send', requireStaff(['admin', 'hr']), async (req, res) => {
  const row = db
    .prepare('SELECT * FROM smtp_accounts WHERE id = ?')
    .get(String(req.params.id)) as Row | undefined;
  const to = String(req.body?.to || '').trim();
  if (!row || !to) {
    res.status(400).json({ error: 'Valid SMTP account and test recipient email required.' });
    return;
  }
  const outcome = await dispatchCompanyMail({
    senderEmail: String(row.email),
    to,
    subject: 'KORLANCE Portal SMTP Verification Test',
    text: `Hello,\n\nThis test confirms live SMTP mail sending from ${String(row.email)} inside the KORLANCE Assessment & Recruitment Portal.\n\nBuild today. Lead tomorrow.`,
  });
  res.json(outcome);
});

adminRouter.delete('/smtp/:id', requireStaff(['admin', 'hr']), (req, res) => {
  const cnt = (db.prepare('SELECT COUNT(*) AS c FROM smtp_accounts').get() as { c: number }).c;
  if (cnt <= 1) {
    res.status(400).json({ error: 'At least one company sender mail ID must remain.' });
    return;
  }
  db.prepare('DELETE FROM smtp_accounts WHERE id = ?').run(String(req.params.id));
  res.json({ ok: true });
});

// 3. Courses Management (Admin Only Mutate)
adminRouter.post('/courses/:id/toggle-programming', requireStaff(['admin']), (req, res) => {
  const id = String(req.params.id);
  const row = db.prepare('SELECT * FROM courses WHERE id = ?').get(id) as Row | undefined;
  if (!row) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }

  const nextProg = !Boolean(row.programming_enabled);
  const qnaCount = nextProg ? 20 : 30;
  const qnaMax = nextProg ? 20 : 40;
  const codingCount = nextProg ? 1 : 0;
  const codingMax = nextProg ? 20 : 0;
  const now = new Date().toISOString();

  db.prepare(
    `UPDATE courses SET programming_enabled = ?, qna_count = ?, qna_max_marks = ?, coding_count = ?, coding_max_marks = ?, updated_at = ? WHERE id = ?`
  ).run(nextProg ? 1 : 0, qnaCount, qnaMax, codingCount, codingMax, now, id);

  const coreIds = (
    db.prepare("SELECT id FROM questions WHERE id LIKE 'q-core-%' ORDER BY id ASC").all() as { id: string }[]
  ).map((q) => q.id);
  const extIds = (
    db.prepare("SELECT id FROM questions WHERE id LIKE 'q-ext-%' ORDER BY id ASC").all() as { id: string }[]
  ).map((q) => q.id);
  const finIds = (
    db.prepare("SELECT id FROM questions WHERE id LIKE 'q-fin-%' ORDER BY id ASC").all() as { id: string }[]
  ).map((q) => q.id);
  const codingId = id === 'crs-02' || id === 'crs-04' ? 'q-code-twosum' : 'q-code-dedup';
  const nextQuestionIds = nextProg
    ? [...coreIds, codingId]
    : [...coreIds, ...(id === 'crs-20' && finIds.length > 0 ? finIds : extIds)];

  const allAssessments = db.prepare('SELECT * FROM assessments').all() as Row[];
  for (const asm of allAssessments) {
    const matched = resolveCourseRow(String(asm.domain));
    if (matched?.id === id) {
      db.prepare(
        `UPDATE assessments SET total_questions = ?, total_marks = 50, question_ids_json = ?, description = ? WHERE id = ?`
      ).run(
        nextQuestionIds.length,
        JSON.stringify(nextQuestionIds),
        nextProg
          ? `Round 1 Screening for ${String(row.name)}: 20 QnA (20 marks) + 1 Multi-Language Coding (20 marks) + 10 Behaviour = 50 Total Marks.`
          : `Round 1 MCQ Assessment for ${String(row.name)}: 30 QnA (40 marks) + 10 Behaviour = 50 Total Marks.`,
        String(asm.id)
      );
    }
  }

  const updated = db.prepare('SELECT * FROM courses WHERE id = ?').get(id) as Row;
  res.json({ course: mapCourse(updated) });
});

adminRouter.post('/courses/upsert', requireStaff(['admin']), (req, res) => {
  const id = req.body?.id ? String(req.body.id) : makeId('crs');
  const name = String(req.body?.name || '').trim();
  const category = req.body?.category === 'Non-IT' ? 'Non-IT' : 'IT';
  const programmingEnabled = Boolean(req.body?.programmingEnabled);
  const durationMinutes = Number(req.body?.durationMinutes || (programmingEnabled ? 45 : 40));
  const active = req.body?.active !== false;
  const now = new Date().toISOString();

  if (!name) {
    res.status(400).json({ error: 'Course name is required.' });
    return;
  }

  const qnaCount = programmingEnabled ? 20 : 30;
  const qnaMax = programmingEnabled ? 20 : 40;
  const codingCount = programmingEnabled ? 1 : 0;
  const codingMax = programmingEnabled ? 20 : 0;

  const existing = db.prepare('SELECT * FROM courses WHERE id = ?').get(id) as Row | undefined;
  if (existing) {
    db.prepare(
      `UPDATE courses SET name = ?, category = ?, programming_enabled = ?, qna_count = ?, qna_max_marks = ?, coding_count = ?, coding_max_marks = ?, duration_minutes = ?, active = ?, updated_at = ? WHERE id = ?`
    ).run(
      name,
      category,
      programmingEnabled ? 1 : 0,
      qnaCount,
      qnaMax,
      codingCount,
      codingMax,
      durationMinutes,
      active ? 1 : 0,
      now,
      id
    );
  } else {
    db.prepare(
      `INSERT INTO courses (id, name, category, programming_enabled, qna_count, qna_max_marks, coding_count, coding_max_marks, behaviour_max_marks, total_max_marks, duration_minutes, active, aliases_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 10, 50, ?, ?, '[]', ?)`
    ).run(
      id,
      name,
      category,
      programmingEnabled ? 1 : 0,
      qnaCount,
      qnaMax,
      codingCount,
      codingMax,
      durationMinutes,
      active ? 1 : 0,
      now
    );

    const coreIds = (
      db.prepare("SELECT id FROM questions WHERE id LIKE 'q-core-%' ORDER BY id ASC").all() as { id: string }[]
    ).map((q) => q.id);
    const extIds = (
      db.prepare("SELECT id FROM questions WHERE id LIKE 'q-ext-%' ORDER BY id ASC").all() as { id: string }[]
    ).map((q) => q.id);
    const qIds = programmingEnabled ? [...coreIds, 'q-code-dedup'] : [...coreIds, ...extIds];

    db.prepare(
      `INSERT INTO assessments (id, title, description, campaign_id, domain, round, duration_minutes, start_date, end_date, total_questions, total_marks, pass_percentage, negative_marking, negative_mark_value, randomize_questions, randomize_options, allow_question_navigation, review_before_submit, require_fullscreen, require_camera, require_microphone, instructions_json, question_ids_json, status)
       VALUES (?, ?, ?, 'cmp-01', ?, 'Round 1 Assessment', ?, '2026-12-08', '2027-06-30', ?, 50, 60, 0, 0, 1, 1, 1, 1, 1, 1, 0, ?, ?, 'Active')`
    ).run(
      `asm-${id}`,
      `${name} – Round 1 Assessment`,
      programmingEnabled
        ? `Round 1 Screening for ${name}: 20 QnA + 1 Multi-Language Coding = 50 Marks.`
        : `Round 1 MCQ Assessment for ${name}: 30 QnA = 50 Marks.`,
      name,
      durationMinutes,
      qIds.length,
      JSON.stringify([
        'Mandatory camera access & agreement required.',
        'Full-screen lock active (>3 exits auto-submits).',
        'Copy, paste, and right-click blocked.',
      ]),
      JSON.stringify(qIds)
    );
  }

  const row = db.prepare('SELECT * FROM courses WHERE id = ?').get(id) as Row;
  res.json({ course: mapCourse(row) });
});

function savePlatformSettingsPatch(body: Record<string, unknown>) {
  const row = db.prepare('SELECT data_json FROM platform_settings WHERE id = 1').get() as
    | { data_json: string }
    | undefined;
  const rawCurrent = row ? (JSON.parse(row.data_json) as Record<string, unknown>) : {};
  const { resendApiKey, hasResendKey: _ignored, ...rest } = body;
  const nextRaw: Record<string, unknown> = { ...rawCurrent, ...rest };
  if (typeof resendApiKey === 'string' && resendApiKey.trim()) {
    nextRaw.encryptedResendApiKey = encryptSecret(resendApiKey.trim());
  }
  db.prepare('INSERT OR REPLACE INTO platform_settings (id, data_json) VALUES (1, ?)').run(
    JSON.stringify(nextRaw)
  );
  return getSettingsObject();
}

// 4. Platform Settings, Campaigns, Assessments, Questions CRUD
adminRouter.put('/settings', requireStaff(['admin']), (req, res) => {
  res.json({ settings: savePlatformSettingsPatch((req.body || {}) as Record<string, unknown>) });
});

adminRouter.patch('/settings', requireStaff(['admin']), (req, res) => {
  res.json({ settings: savePlatformSettingsPatch((req.body || {}) as Record<string, unknown>) });
});

adminRouter.post('/mail-gateway', requireStaff(['admin', 'hr']), (req, res) => {
  const mode =
    req.body?.emailTransportMode === 'apps_script' || req.body?.emailTransportMode === 'resend'
      ? req.body.emailTransportMode
      : 'smtp';
  const patch: Record<string, unknown> = {
    emailTransportMode: mode,
  };
  if (typeof req.body?.appsScriptWebhookUrl === 'string') {
    patch.appsScriptWebhookUrl = req.body.appsScriptWebhookUrl.trim();
  }
  if (typeof req.body?.resendFromEmail === 'string' && req.body.resendFromEmail.trim()) {
    patch.resendFromEmail = req.body.resendFromEmail.trim();
  }
  if (typeof req.body?.resendApiKey === 'string' && req.body.resendApiKey.trim()) {
    patch.resendApiKey = req.body.resendApiKey.trim();
  }
  res.json({ settings: savePlatformSettingsPatch(patch) });
});

adminRouter.post('/mail-gateway/test', requireStaff(['admin', 'hr']), async (req, res) => {
  const to = String(req.body?.to || '').trim();
  if (!to || !to.includes('@')) {
    res.status(400).json({ error: 'Valid test recipient email required.' });
    return;
  }
  const outcome = await dispatchCompanyMail({
    senderEmail: req.body?.senderEmail ? String(req.body.senderEmail) : undefined,
    to,
    subject: 'KORLANCE Portal Non-SMTP Mail Gateway Test',
    text: 'Hello,\n\nThis test confirms automated mail delivery from the KORLANCE Assessment & Recruitment Portal.\n\nBuild today. Lead tomorrow.',
  });
  res.json(outcome);
});

adminRouter.post('/campaigns', requireStaff(['admin', 'hr']), (req, res) => {
  const c = req.body;
  const id = makeId('cmp');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO campaigns (id, reference_id, name, description, department, domain, registration_start, registration_end, status, created_at, eligibility_json, rounds_json, communication_json)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    c.referenceId,
    c.name,
    c.description || '',
    c.department || '',
    c.domain,
    c.registrationStart,
    c.registrationEnd,
    c.status || 'Active',
    now,
    JSON.stringify(c.eligibility || {}),
    JSON.stringify(c.rounds || []),
    JSON.stringify(c.communication || {})
  );
  const row = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(id) as Row;
  res.status(201).json({ campaign: mapCampaign(row) });
});

adminRouter.patch('/campaigns/:id/status', requireStaff(['admin', 'hr']), (req, res) => {
  db.prepare('UPDATE campaigns SET status = ? WHERE id = ?').run(
    String(req.body?.status || 'Active'),
    String(req.params.id)
  );
  res.json({ ok: true });
});

adminRouter.post('/assessments', requireStaff(['admin', 'hr']), (req, res) => {
  const a = req.body;
  const id = makeId('asm');
  db.prepare(
    `INSERT INTO assessments (id, title, description, campaign_id, domain, round, duration_minutes, start_date, end_date, total_questions, total_marks, pass_percentage, negative_marking, negative_mark_value, randomize_questions, randomize_options, allow_question_navigation, review_before_submit, require_fullscreen, require_camera, require_microphone, instructions_json, question_ids_json, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    a.title,
    a.description || '',
    a.campaignId || 'cmp-01',
    a.domain,
    a.round || 'Round 1 Assessment',
    Number(a.durationMinutes || 45),
    a.startDate || '2026-12-08',
    a.endDate || '2027-06-30',
    Number(a.totalQuestions || (a.questionIds?.length ?? 21)),
    Number(a.totalMarks || 50),
    Number(a.passPercentage || 60),
    a.negativeMarking ? 1 : 0,
    Number(a.negativeMarkValue || 0),
    a.randomizeQuestions ? 1 : 0,
    a.randomizeOptions ? 1 : 0,
    a.allowQuestionNavigation !== false ? 1 : 0,
    a.reviewBeforeSubmit !== false ? 1 : 0,
    a.requireFullscreen !== false ? 1 : 0,
    a.requireCamera !== false ? 1 : 0,
    a.requireMicrophone ? 1 : 0,
    JSON.stringify(a.instructions || []),
    JSON.stringify(a.questionIds || []),
    a.status || 'Active'
  );
  const row = db.prepare('SELECT * FROM assessments WHERE id = ?').get(id) as Row;
  res.status(201).json({ assessment: mapAssessment(row) });
});

const handleUpdateAssessment = (req: AuthenticatedRequest, res: import('express').Response) => {
  const id = String(req.params.id);
  const existing = db.prepare('SELECT * FROM assessments WHERE id = ?').get(id) as Row | undefined;
  if (!existing) {
    res.status(404).json({ error: 'Assessment not found.' });
    return;
  }

  const a = req.body ?? {};
  db.prepare(
    `UPDATE assessments SET title = ?, description = ?, campaign_id = ?, domain = ?, round = ?, duration_minutes = ?, start_date = ?, end_date = ?, total_questions = ?, total_marks = ?, pass_percentage = ?, negative_marking = ?, negative_mark_value = ?, randomize_questions = ?, randomize_options = ?, allow_question_navigation = ?, review_before_submit = ?, require_fullscreen = ?, require_camera = ?, require_microphone = ?, instructions_json = ?, question_ids_json = ?, status = ? WHERE id = ?`
  ).run(
    a.title ?? existing.title,
    a.description !== undefined ? a.description : existing.description,
    a.campaignId ?? existing.campaign_id,
    a.domain ?? existing.domain,
    a.round ?? existing.round,
    a.durationMinutes !== undefined ? Number(a.durationMinutes) : Number(existing.duration_minutes),
    a.startDate ?? existing.start_date,
    a.endDate ?? existing.end_date,
    a.totalQuestions !== undefined ? Number(a.totalQuestions) : Number(existing.total_questions),
    a.totalMarks !== undefined ? Number(a.totalMarks) : Number(existing.total_marks),
    a.passPercentage !== undefined ? Number(a.passPercentage) : Number(existing.pass_percentage),
    a.negativeMarking !== undefined ? (a.negativeMarking ? 1 : 0) : Number(existing.negative_marking),
    a.negativeMarkValue !== undefined
      ? Number(a.negativeMarkValue || 0)
      : Number(existing.negative_mark_value || 0),
    a.randomizeQuestions !== undefined
      ? (a.randomizeQuestions ? 1 : 0)
      : Number(existing.randomize_questions),
    a.randomizeOptions !== undefined
      ? (a.randomizeOptions ? 1 : 0)
      : Number(existing.randomize_options),
    a.allowQuestionNavigation !== undefined
      ? (a.allowQuestionNavigation ? 1 : 0)
      : Number(existing.allow_question_navigation),
    a.reviewBeforeSubmit !== undefined
      ? (a.reviewBeforeSubmit ? 1 : 0)
      : Number(existing.review_before_submit),
    a.requireFullscreen !== undefined
      ? (a.requireFullscreen ? 1 : 0)
      : Number(existing.require_fullscreen),
    a.requireCamera !== undefined ? (a.requireCamera ? 1 : 0) : Number(existing.require_camera),
    a.requireMicrophone !== undefined
      ? (a.requireMicrophone ? 1 : 0)
      : Number(existing.require_microphone),
    a.instructions !== undefined ? JSON.stringify(a.instructions || []) : String(existing.instructions_json),
    a.questionIds !== undefined ? JSON.stringify(a.questionIds || []) : String(existing.question_ids_json),
    a.status ?? existing.status,
    id
  );
  const row = db.prepare('SELECT * FROM assessments WHERE id = ?').get(id) as Row;
  res.json({ assessment: mapAssessment(row) });
};

adminRouter.put('/assessments/:id', requireStaff(['admin', 'hr']), handleUpdateAssessment);
adminRouter.patch('/assessments/:id', requireStaff(['admin', 'hr']), handleUpdateAssessment);

adminRouter.post('/questions/upsert', requireStaff(['admin', 'hr']), (req, res) => {
  const q = req.body;
  const id = q.id ? String(q.id) : makeId('q');
  const now = new Date().toISOString();
  const exists = db.prepare('SELECT id FROM questions WHERE id = ?').get(id);
  if (exists) {
    db.prepare(
      `UPDATE questions SET type = ?, prompt = ?, domain = ?, topic = ?, difficulty = ?, marks = ?, options_json = ?, correct_answer_json = ?, explanation = ?, starter_code = ? WHERE id = ?`
    ).run(
      q.type,
      q.prompt,
      q.domain,
      q.topic || '',
      q.difficulty || 'Medium',
      Number(q.marks || 1),
      q.options ? JSON.stringify(q.options) : null,
      JSON.stringify(q.correctAnswer ?? ''),
      q.explanation || '',
      q.starterCode || null,
      id
    );
  } else {
    db.prepare(
      `INSERT INTO questions (id, type, prompt, domain, topic, difficulty, marks, options_json, correct_answer_json, explanation, starter_code, coding_languages_json, starter_code_by_lang_json, test_cases_json, sample_input, sample_output, constraints_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      q.type,
      q.prompt,
      q.domain,
      q.topic || '',
      q.difficulty || 'Medium',
      Number(q.marks || 1),
      q.options ? JSON.stringify(q.options) : null,
      JSON.stringify(q.correctAnswer ?? ''),
      q.explanation || '',
      q.starterCode || null,
      q.codingLanguages ? JSON.stringify(q.codingLanguages) : null,
      q.starterCodeByLanguage ? JSON.stringify(q.starterCodeByLanguage) : null,
      q.testCases ? JSON.stringify(q.testCases) : null,
      q.sampleInput || null,
      q.sampleOutput || null,
      q.constraints ? JSON.stringify(q.constraints) : null,
      now
    );
  }
  const row = db.prepare('SELECT * FROM questions WHERE id = ?').get(id) as Row;
  res.json({ question: mapQuestion(row, false) });
});

adminRouter.delete('/questions/:id', requireStaff(['admin', 'hr']), (req, res) => {
  db.prepare('DELETE FROM questions WHERE id = ?').run(String(req.params.id));
  res.json({ ok: true });
});

adminRouter.post('/questions/:id/duplicate', requireStaff(['admin', 'hr']), (req, res) => {
  const row = db.prepare('SELECT * FROM questions WHERE id = ?').get(String(req.params.id)) as
    | Row
    | undefined;
  if (!row) {
    res.status(404).json({ error: 'Question not found.' });
    return;
  }
  const newId = makeId('q');
  const now = new Date().toISOString();
  db.prepare(
    `INSERT INTO questions (id, type, prompt, domain, topic, difficulty, marks, options_json, correct_answer_json, explanation, starter_code, coding_languages_json, starter_code_by_lang_json, test_cases_json, sample_input, sample_output, constraints_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    newId,
    String(row.type),
    `${String(row.prompt)} (Copy)`,
    String(row.domain),
    String(row.topic || ''),
    String(row.difficulty || 'Medium'),
    Number(row.marks || 1),
    row.options_json ? String(row.options_json) : null,
    String(row.correct_answer_json || '""'),
    String(row.explanation || ''),
    row.starter_code ? String(row.starter_code) : null,
    row.coding_languages_json ? String(row.coding_languages_json) : null,
    row.starter_code_by_lang_json ? String(row.starter_code_by_lang_json) : null,
    row.test_cases_json ? String(row.test_cases_json) : null,
    row.sample_input ? String(row.sample_input) : null,
    row.sample_output ? String(row.sample_output) : null,
    row.constraints_json ? String(row.constraints_json) : null,
    now
  );
  const copyRow = db.prepare('SELECT * FROM questions WHERE id = ?').get(newId) as Row;
  res.status(201).json({ question: mapQuestion(copyRow, false) });
});
