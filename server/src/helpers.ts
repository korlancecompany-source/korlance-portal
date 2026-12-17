import { db } from './db.js';
import {
  mapActivity,
  mapAssessment,
  mapAttempt,
  mapCampaign,
  mapCandidate,
  mapCommunicationLog,
  mapCourse,
  mapEmailTemplate,
  mapEvaluation,
  mapInterview,
  mapNotification,
  mapProctoring,
  mapQuestion,
  mapResult,
  mapRetestRequest,
  mapSmtpAccountPublic,
  mapStaffUser,
  mapStudent,
  mapAutomationRule,
} from './mappers.js';
import { PortalTokenPayload } from './security.js';

type Row = Record<string, unknown>;

export function getSettingsObject() {
  const row = db.prepare('SELECT data_json FROM platform_settings WHERE id = 1').get() as
    | { data_json: string }
    | undefined;
  const parsed = row ? JSON.parse(row.data_json) : {};
  const { encryptedResendApiKey, ...safeParsed } = parsed as Record<string, unknown> & {
    encryptedResendApiKey?: string;
  };
  const smtpRows = db
    .prepare('SELECT email FROM smtp_accounts ORDER BY is_default DESC, created_at ASC')
    .all() as { email: string }[];
  const smtpEmails = smtpRows.map((r) => r.email);
  return {
    companyDisplayName: 'KORLANCE',
    tagline: 'Build today. Lead tomorrow.',
    contactEmail: 'contact@korlance.in',
    brandTheme: 'korlance-violet',
    defaultExamDuration: 45,
    defaultCameraRequired: true,
    defaultFullscreenRequired: true,
    defaultInstructions: 'Ensure a quiet workspace and grant mandatory camera permission.',
    notifyOnSubmission: true,
    notifyOnProctoringAlert: true,
    sessionTimeoutMinutes: 60,
    mfaPlaceholderEnabled: false,
    emailTransportMode: 'smtp',
    appsScriptWebhookUrl: '',
    resendFromEmail: 'onboarding@resend.dev',
    ...safeParsed,
    hasResendKey: Boolean(encryptedResendApiKey),
    ephemeralRenderStorage: Boolean(process.env.RENDER) && !process.env.RENDER_PERSISTENT_DISK,
    senderEmails: smtpEmails.length > 0 ? smtpEmails : (parsed.senderEmails as string[]) || ['hr@korlance.in'],
  };
}

export function resolveCourseRow(courseOrDomain: string) {
  const rows = db.prepare('SELECT * FROM courses').all() as Row[];
  const mapped = rows.map(mapCourse);
  const needle = courseOrDomain.trim().toLowerCase();
  return (
    mapped.find((c) => c.name.toLowerCase() === needle) ??
    mapped.find((c) => c.aliases?.some((a) => a.toLowerCase() === needle || needle.includes(a.toLowerCase()))) ??
    mapped.find((c) => c.name.toLowerCase().includes(needle)) ??
    mapped[0]
  );
}

export function buildBootstrapStateForAuth(auth: PortalTokenPayload) {
  const settings = getSettingsObject();
  const courses = (db.prepare('SELECT * FROM courses ORDER BY id ASC').all() as Row[]).map(mapCourse);
  const campaigns = (db.prepare('SELECT * FROM campaigns ORDER BY created_at DESC').all() as Row[]).map(
    mapCampaign
  );
  const assessments = (db.prepare('SELECT * FROM assessments').all() as Row[]).map(mapAssessment);

  if (auth.tokenType === 'student_invite') {
    const stuRow = db.prepare('SELECT * FROM students WHERE id = ?').get(auth.studentId) as
      | Row
      | undefined;
    const candRow = db.prepare('SELECT * FROM candidates WHERE id = ?').get(auth.candidateId) as
      | Row
      | undefined;
    const questions = (db.prepare('SELECT * FROM questions').all() as Row[]).map((q) =>
      mapQuestion(q, true)
    );
    const attempts = (
      db
        .prepare('SELECT * FROM test_attempts WHERE candidate_id = ? ORDER BY rowid DESC')
        .all(auth.candidateId) as Row[]
    ).map((a) => mapAttempt(a, true));
    const results = (
      db
        .prepare('SELECT * FROM assessment_results WHERE candidate_id = ? ORDER BY evaluated_at DESC')
        .all(auth.candidateId) as Row[]
    ).map((r) => mapResult(r, true));
    const retestRequests = (
      db
        .prepare('SELECT * FROM retest_requests WHERE candidate_id = ? ORDER BY requested_at DESC')
        .all(auth.candidateId) as Row[]
    ).map((r) => mapRetestRequest(r, true));
    const interviews = (
      db
        .prepare('SELECT * FROM interviews WHERE candidate_id = ? ORDER BY date ASC')
        .all(auth.candidateId) as Row[]
    ).map(mapInterview);
    const activities = (
      db
        .prepare(
          "SELECT * FROM activity_events WHERE candidate_id = ? AND type != 'EVALUATION_SUBMITTED' ORDER BY timestamp DESC"
        )
        .all(auth.candidateId) as Row[]
    ).map(mapActivity);
    const communicationLogs = (
      db
        .prepare('SELECT * FROM communication_logs WHERE candidate_id = ? ORDER BY created_at DESC')
        .all(auth.candidateId) as Row[]
    ).map(mapCommunicationLog);
    const notifications = (
      db.prepare('SELECT * FROM notifications ORDER BY timestamp DESC').all() as Row[]
    )
      .map(mapNotification)
      .filter((n) => n.roles.includes('student'));

    return {
      schemaVersion: 3,
      students: stuRow ? [mapStudent(stuRow)] : [],
      candidates: candRow ? [mapCandidate(candRow, true)] : [],
      staffUsers: [],
      smtpAccounts: [],
      campaigns,
      assessments,
      questions,
      attempts,
      results,
      retestRequests,
      activities,
      proctoringRecords: [],
      interviews,
      evaluations: [],
      emailTemplates: [],
      automationRules: [],
      communicationLogs,
      courses,
      settings: {
        ...settings,
        senderEmails: [],
      },
      notifications,
      activeDemoStudentId: auth.studentId,
    };
  }

  // Full Admin / HR Staff State
  return {
    schemaVersion: 3,
    students: (db.prepare('SELECT * FROM students ORDER BY registered_at DESC').all() as Row[]).map(
      mapStudent
    ),
    candidates: (db.prepare('SELECT * FROM candidates ORDER BY rowid DESC').all() as Row[]).map((c) =>
      mapCandidate(c, false)
    ),
    staffUsers: (db.prepare('SELECT * FROM staff_users ORDER BY created_at ASC').all() as Row[]).map(
      mapStaffUser
    ),
    smtpAccounts: (
      db.prepare('SELECT * FROM smtp_accounts ORDER BY is_default DESC, created_at ASC').all() as Row[]
    ).map(mapSmtpAccountPublic),
    campaigns,
    assessments,
    questions: (db.prepare('SELECT * FROM questions').all() as Row[]).map((q) =>
      mapQuestion(q, false)
    ),
    attempts: (db.prepare('SELECT * FROM test_attempts ORDER BY rowid DESC').all() as Row[]).map((a) =>
      mapAttempt(a, false)
    ),
    results: (
      db.prepare('SELECT * FROM assessment_results ORDER BY evaluated_at DESC').all() as Row[]
    ).map((r) => mapResult(r, false)),
    retestRequests: (
      db.prepare('SELECT * FROM retest_requests ORDER BY requested_at DESC').all() as Row[]
    ).map((r) => mapRetestRequest(r, false)),
    activities: (
      db.prepare('SELECT * FROM activity_events ORDER BY timestamp DESC').all() as Row[]
    ).map(mapActivity),
    proctoringRecords: (
      db.prepare('SELECT * FROM proctoring_records ORDER BY test_start_time DESC').all() as Row[]
    ).map(mapProctoring),
    interviews: (db.prepare('SELECT * FROM interviews ORDER BY date ASC, time ASC').all() as Row[]).map(
      mapInterview
    ),
    evaluations: (
      db.prepare('SELECT * FROM evaluations ORDER BY submitted_at DESC').all() as Row[]
    ).map(mapEvaluation),
    emailTemplates: (
      db.prepare('SELECT * FROM email_templates ORDER BY id ASC').all() as Row[]
    ).map(mapEmailTemplate),
    automationRules: (
      db.prepare('SELECT * FROM automation_rules ORDER BY id ASC').all() as Row[]
    ).map(mapAutomationRule),
    communicationLogs: (
      db.prepare('SELECT * FROM communication_logs ORDER BY created_at DESC').all() as Row[]
    ).map(mapCommunicationLog),
    courses,
    settings,
    notifications: (
      db.prepare('SELECT * FROM notifications ORDER BY timestamp DESC').all() as Row[]
    ).map(mapNotification),
    activeDemoStudentId: '',
  };
}
