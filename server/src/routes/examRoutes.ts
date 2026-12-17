import { Router } from 'express';
import { CONFIG } from '../config.js';
import { executeCodeSubmission, SupportedLanguage } from '../codeRunner.js';
import { db } from '../db.js';
import { calculateBehaviourScore, gradeServerAttempt } from '../grading.js';
import {
  mapAssessment,
  mapAttempt,
  mapCandidate,
  mapProctoring,
  mapQuestion,
  mapResult,
  mapRetestRequest,
} from '../mappers.js';
import { AuthenticatedRequest, isStudentAuth, requireAuth, requireStaff } from '../middleware.js';
import { makeId } from '../security.js';
import { addActivityEvent, addPortalNotification, createCommAndDispatch } from './recruitmentRoutes.js';

type Row = Record<string, unknown>;

export const examRouter = Router();
examRouter.use(requireAuth);

function assertAttemptOwnership(auth: AuthenticatedRequest['auth'], attemptRow: Row): boolean {
  if (!auth) return false;
  if (auth.tokenType === 'staff') return true;
  return (
    auth.tokenType === 'student_invite' &&
    auth.candidateId === String(attemptRow.candidate_id) &&
    auth.studentId === String(attemptRow.student_id)
  );
}

// 1. Start or Resume Assessment Attempt
examRouter.post('/attempts/start', (req: AuthenticatedRequest, res) => {
  const assessmentId = String(req.body?.assessmentId || '');
  const requestedCandidateId = String(req.body?.candidateId || '');
  const requestedStudentId = String(req.body?.studentId || '');

  const candidateId = isStudentAuth(req.auth) ? req.auth.candidateId : requestedCandidateId;
  const studentId = isStudentAuth(req.auth) ? req.auth.studentId : requestedStudentId;

  const asmRow = db.prepare('SELECT * FROM assessments WHERE id = ?').get(assessmentId) as
    | Row
    | undefined;
  const candRow = db.prepare('SELECT * FROM candidates WHERE id = ?').get(candidateId) as
    | Row
    | undefined;

  if (!asmRow || !candRow) {
    res.status(404).json({ error: 'Assessment or candidate invite record not found.' });
    return;
  }

  const asmStatus = String(asmRow.status || 'Active');
  if (asmStatus === 'Draft' || asmStatus === 'Completed') {
    res.status(403).json({
      error: `This assessment is currently ${asmStatus === 'Draft' ? 'in Draft mode (unpublished)' : 'closed (Completed)'} by KORLANCE Admin.`,
    });
    return;
  }

  const retestApproved = Boolean(candRow.retest_approved);
  const existingInProgress = db
    .prepare(
      "SELECT * FROM test_attempts WHERE assessment_id = ? AND candidate_id = ? AND status IN ('Not Started', 'In Progress') ORDER BY rowid DESC LIMIT 1"
    )
    .get(assessmentId, candidateId) as Row | undefined;

  const now = new Date().toISOString();
  const isStudent = isStudentAuth(req.auth);

  if (existingInProgress && !retestApproved) {
    db.prepare('UPDATE test_attempts SET last_active_at = ? WHERE id = ?').run(
      now,
      String(existingInProgress.id)
    );
    const updated = db
      .prepare('SELECT * FROM test_attempts WHERE id = ?')
      .get(String(existingInProgress.id)) as Row;
    res.json({
      attempt: mapAttempt(updated, isStudent),
      candidate: mapCandidate(candRow, isStudent),
    });
    return;
  }

  const stuRow = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId) as Row | undefined;
  const attemptId = makeId('att');
  const durationSecs = Number(asmRow.duration_minutes || 45) * 60;

  db.prepare(
    `INSERT INTO test_attempts (id, assessment_id, candidate_id, student_id, status, started_at, joined_at, last_active_at, remaining_seconds, current_question_index, answers_json, marked_for_review_json, camera_permission, fullscreen_active, warning_count, copy_paste_attempts, behaviour_score, coding_language, coding_code_by_lang_json, coding_passed_cases, coding_total_cases)
     VALUES (?, ?, ?, ?, 'In Progress', ?, ?, ?, ?, 0, '{}', '[]', 'granted', 0, 0, 0, 10, 'python', '{}', 0, 0)`
  ).run(attemptId, assessmentId, candidateId, studentId, now, now, now, durationSecs);

  db.prepare(
    `UPDATE candidates SET assessment_status = 'In Progress', retest_approved = 0, last_joined_at = ?, current_round = 'Round 1 Examination' WHERE id = ?`
  ).run(now, candidateId);

  const procId = makeId('proc');
  const existingProc = db
    .prepare('SELECT id FROM proctoring_records WHERE candidate_id = ? AND assessment_id = ?')
    .get(candidateId, assessmentId) as { id: string } | undefined;

  if (existingProc) {
    db.prepare(
      `UPDATE proctoring_records SET test_start_time = ?, camera_permission = 'Granted', monitoring_status = 'Active', alert_count = 0, latest_event_summary = 'Examination session started with verified camera' WHERE id = ?`
    ).run(now, existingProc.id);
  } else {
    db.prepare(
      `INSERT INTO proctoring_records (id, candidate_id, assessment_id, assessment_title, candidate_name, application_id, test_start_time, duration_minutes, camera_permission, monitoring_status, alert_count, review_status, latest_event_summary)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Granted', 'Active', 0, 'Pending', 'Examination session started with verified camera')`
    ).run(
      procId,
      candidateId,
      assessmentId,
      String(asmRow.title),
      stuRow ? String(stuRow.full_name) : 'Student',
      String(candRow.application_id),
      now,
      Number(asmRow.duration_minutes || 45)
    );
  }

  addActivityEvent({
    candidateId,
    studentId,
    assessmentId,
    type: retestApproved ? 'RETEST_STARTED' : 'ASSESSMENT_STARTED',
    title: retestApproved ? 'Approved Retest Started' : 'Round 1 Examination Started',
    description: `${stuRow ? String(stuRow.full_name) : 'Candidate'} entered ${String(asmRow.title)}.`,
    actor: stuRow ? String(stuRow.full_name) : 'Student',
    sourceType: 'user_action',
  });

  const newAttempt = db.prepare('SELECT * FROM test_attempts WHERE id = ?').get(attemptId) as Row;
  const freshCand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(candidateId) as Row;
  res.status(201).json({
    attempt: mapAttempt(newAttempt, isStudent),
    candidate: mapCandidate(freshCand, isStudent),
  });
});

// 2. Persist Ongoing Exam State (Answers, Timer, Coding Buffer, Warnings)
examRouter.patch('/attempts/:id', (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const row = db.prepare('SELECT * FROM test_attempts WHERE id = ?').get(id) as Row | undefined;
  if (!row) {
    res.status(404).json({ error: 'Attempt not found.' });
    return;
  }
  if (!assertAttemptOwnership(req.auth, row)) {
    res.status(403).json({ error: 'Not authorized to modify this exam attempt.' });
    return;
  }
  if (row.status === 'Completed' || row.status === 'Auto Submitted') {
    res.json({ attempt: mapAttempt(row, isStudentAuth(req.auth)) });
    return;
  }

  const now = new Date().toISOString();
  const answersJson =
    req.body?.answers !== undefined ? JSON.stringify(req.body.answers) : String(row.answers_json);
  const markedJson =
    req.body?.markedForReview !== undefined
      ? JSON.stringify(req.body.markedForReview)
      : String(row.marked_for_review_json);
  const currentQ =
    req.body?.currentQuestionIndex !== undefined
      ? Number(req.body.currentQuestionIndex)
      : Number(row.current_question_index);
  const remainingSecs =
    req.body?.remainingSeconds !== undefined
      ? Math.max(0, Number(req.body.remainingSeconds))
      : Number(row.remaining_seconds);
  const cameraPerm =
    req.body?.cameraPermission !== undefined
      ? String(req.body.cameraPermission)
      : String(row.camera_permission);
  const fullscreenActive =
    req.body?.fullscreenActive !== undefined
      ? Boolean(req.body.fullscreenActive)
      : Boolean(row.fullscreen_active);
  const warningCount =
    req.body?.warningCount !== undefined
      ? Number(req.body.warningCount)
      : Number(row.warning_count || 0);
  const copyPasteAttempts =
    req.body?.copyPasteAttempts !== undefined
      ? Number(req.body.copyPasteAttempts)
      : Number(row.copy_paste_attempts || 0);
  const behaviourScore = calculateBehaviourScore(warningCount);
  const codingLang =
    req.body?.codingLanguage !== undefined
      ? String(req.body.codingLanguage)
      : String(row.coding_language || 'python');
  const codingCodeJson =
    req.body?.codingCodeByLanguage !== undefined
      ? JSON.stringify(req.body.codingCodeByLanguage)
      : String(row.coding_code_by_lang_json || '{}');

  db.prepare(
    `UPDATE test_attempts SET last_active_at = ?, answers_json = ?, marked_for_review_json = ?, current_question_index = ?, remaining_seconds = ?, camera_permission = ?, fullscreen_active = ?, warning_count = ?, copy_paste_attempts = ?, behaviour_score = ?, coding_language = ?, coding_code_by_lang_json = ? WHERE id = ?`
  ).run(
    now,
    answersJson,
    markedJson,
    currentQ,
    remainingSecs,
    cameraPerm,
    fullscreenActive ? 1 : 0,
    warningCount,
    copyPasteAttempts,
    behaviourScore,
    codingLang,
    codingCodeJson,
    id
  );

  db.prepare(
    `UPDATE proctoring_records SET camera_permission = ?, alert_count = ?, monitoring_status = CASE WHEN ? >= 2 THEN 'Requires Review' ELSE monitoring_status END WHERE candidate_id = ? AND assessment_id = ?`
  ).run(
    cameraPerm === 'granted' ? 'Granted' : 'Denied',
    warningCount,
    warningCount,
    String(row.candidate_id),
    String(row.assessment_id)
  );

  const updated = db.prepare('SELECT * FROM test_attempts WHERE id = ?').get(id) as Row;
  res.json({ attempt: mapAttempt(updated, isStudentAuth(req.auth)) });
});

// 3. Server-Side Real Code Execution & Hidden Test Case Validation
examRouter.post('/code/execute', async (req: AuthenticatedRequest, res) => {
  const questionId = String(req.body?.questionId || '');
  const languageRaw = String(req.body?.language || 'python').toLowerCase();
  const language: SupportedLanguage =
    languageRaw === 'java' || languageRaw === 'c' || languageRaw === 'cpp'
      ? (languageRaw as SupportedLanguage)
      : 'python';
  const code = String(req.body?.code || '');
  const customInput =
    typeof req.body?.customInput === 'string' ? req.body.customInput : undefined;
  const attemptId = req.body?.attemptId ? String(req.body.attemptId) : '';

  const qRow = db.prepare('SELECT * FROM questions WHERE id = ?').get(questionId) as Row | undefined;
  if (!qRow) {
    res.status(404).json({ error: 'Coding question not found.' });
    return;
  }

  const mappedQ = mapQuestion(qRow, false);
  const testCases = mappedQ.testCases || [];
  const report = await executeCodeSubmission({
    prompt: mappedQ.prompt,
    language,
    code,
    testCases,
    customInput,
  });

  if (attemptId) {
    const attRow = db.prepare('SELECT * FROM test_attempts WHERE id = ?').get(attemptId) as
      | Row
      | undefined;
    if (attRow && assertAttemptOwnership(req.auth, attRow)) {
      const codeMap = JSON.parse(String(attRow.coding_code_by_lang_json || '{}')) as Record<
        string,
        string
      >;
      codeMap[language] = code;
      const ansMap = JSON.parse(String(attRow.answers_json || '{}')) as Record<
        string,
        string | string[]
      >;
      ansMap[questionId] = code;

      db.prepare(
        `UPDATE test_attempts SET coding_language = ?, coding_code_by_lang_json = ?, answers_json = ?, coding_passed_cases = ?, coding_total_cases = ? WHERE id = ?`
      ).run(
        language,
        JSON.stringify(codeMap),
        JSON.stringify(ansMap),
        report.passedCount,
        report.totalCount,
        attemptId
      );
    }
  }

  res.json(report);
});

// 4. Authoritative Server-Side Attempt Grading & Submission
examRouter.post('/attempts/:id/submit', async (req: AuthenticatedRequest, res) => {
  const id = String(req.params.id);
  const attRow = db.prepare('SELECT * FROM test_attempts WHERE id = ?').get(id) as Row | undefined;
  if (!attRow) {
    res.status(404).json({ error: 'Attempt not found.' });
    return;
  }
  if (!assertAttemptOwnership(req.auth, attRow)) {
    res.status(403).json({ error: 'Not authorized to submit this attempt.' });
    return;
  }

  const isStudent = isStudentAuth(req.auth);
  if (attRow.status === 'Completed' || attRow.status === 'Auto Submitted') {
    const existingRes = db
      .prepare('SELECT * FROM assessment_results WHERE attempt_id = ?')
      .get(id) as Row | undefined;
    const candRow = db
      .prepare('SELECT * FROM candidates WHERE id = ?')
      .get(String(attRow.candidate_id)) as Row;
    res.json({
      attempt: mapAttempt(attRow, isStudent),
      result: existingRes ? mapResult(existingRes, isStudent) : null,
      candidate: mapCandidate(candRow, isStudent),
    });
    return;
  }

  const asmRow = db
    .prepare('SELECT * FROM assessments WHERE id = ?')
    .get(String(attRow.assessment_id)) as Row;
  const asm = mapAssessment(asmRow);
  const qRows = (db.prepare('SELECT * FROM questions').all() as Row[]).map((q) =>
    mapQuestion(q, false)
  );
  const asmQuestions = asm.questionIds
    .map((qid) => qRows.find((q) => q.id === qid))
    .filter((q): q is NonNullable<typeof q> => Boolean(q));

  // If latest answers/coding code were passed in final submit payload, merge safely
  const mergedAnswers =
    req.body?.answers !== undefined
      ? (req.body.answers as Record<string, string | string[]>)
      : JSON.parse(String(attRow.answers_json || '{}'));
  const warningCount =
    req.body?.warningCount !== undefined
      ? Number(req.body.warningCount)
      : Number(attRow.warning_count || 0);
  const terminationReason = req.body?.terminationReason ? String(req.body.terminationReason) : undefined;
  const terminated = Boolean(terminationReason || req.body?.autoSubmitted);

  // If a coding question was answered in Python/other without final "Run Tests" click, evaluate server-side now!
  let passedCases = Number(attRow.coding_passed_cases || 0);
  let totalCases = Number(attRow.coding_total_cases || 0);
  const codingQuestion = asmQuestions.find((q) => q.type === 'CODING');
  if (codingQuestion && totalCases === 0) {
    const codeText =
      typeof mergedAnswers[codingQuestion.id] === 'string'
        ? (mergedAnswers[codingQuestion.id] as string)
        : '';
    if (codeText.trim().length > 10 && codingQuestion.testCases?.length) {
      const langRaw = String(attRow.coding_language || 'python').toLowerCase();
      const lang: SupportedLanguage =
        langRaw === 'java' || langRaw === 'c' || langRaw === 'cpp'
          ? (langRaw as SupportedLanguage)
          : 'python';
      const evalReport = await executeCodeSubmission({
        prompt: codingQuestion.prompt,
        language: lang,
        code: codeText,
        testCases: codingQuestion.testCases,
      });
      passedCases = evalReport.passedCount;
      totalCases = evalReport.totalCount;
    }
  }

  const graded = gradeServerAttempt({
    assessment: asm,
    questions: asmQuestions,
    attempt: {
      id,
      candidateId: String(attRow.candidate_id),
      studentId: String(attRow.student_id),
      answers: mergedAnswers,
      warningCount,
      codingPassedCases: passedCases,
      codingTotalCases: totalCases,
      joinedAt: attRow.joined_at ? String(attRow.joined_at) : undefined,
      startedAt: attRow.started_at ? String(attRow.started_at) : undefined,
      terminationReason,
    },
  });

  const now = new Date().toISOString();
  const finalStatus = terminated ? 'Auto Submitted' : 'Completed';

  db.prepare(
    `UPDATE test_attempts SET status = ?, submitted_at = ?, last_active_at = ?, answers_json = ?, warning_count = ?, behaviour_score = ?, coding_passed_cases = ?, coding_total_cases = ?, termination_reason = ? WHERE id = ?`
  ).run(
    finalStatus,
    now,
    now,
    JSON.stringify(mergedAnswers),
    warningCount,
    graded.behaviourScore,
    passedCases,
    totalCases,
    terminationReason || null,
    id
  );

  const resultId = makeId('res');
  db.prepare(
    `INSERT INTO assessment_results (id, attempt_id, assessment_id, assessment_title, candidate_id, student_id, score, max_score, percentage, passed, qna_score, qna_max_score, coding_score, coding_max_score, behaviour_score, behaviour_max_score, warnings_count, joined_at, questions_attempted, total_questions, termination_reason, round, evaluated_at, is_demo_result, feedback)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`
  ).run(
    resultId,
    id,
    asm.id,
    asm.title,
    String(attRow.candidate_id),
    String(attRow.student_id),
    graded.score,
    graded.maxScore,
    graded.percentage,
    graded.passed ? 1 : 0,
    graded.qnaScore,
    graded.qnaMaxScore,
    graded.codingScore,
    graded.codingMaxScore,
    graded.behaviourScore,
    graded.behaviourMaxScore,
    graded.warningsCount,
    attRow.joined_at ? String(attRow.joined_at) : now,
    graded.questionsAttempted,
    graded.totalQuestions,
    terminationReason || null,
    asm.round,
    now,
    graded.feedback
  );

  db.prepare(
    `UPDATE candidates SET assessment_status = ?, selection_status = CASE WHEN selection_status IN ('Registered', 'Assessment Scheduled', 'Round 1 In Progress', 'In Progress', 'Invited') THEN 'Round 1 Completed' ELSE selection_status END, current_round = 'Round 1 Evaluation Pending', round1_score = ?, round1_max_score = ? WHERE id = ?`
  ).run(
    terminated ? 'Auto Submitted' : 'Submitted',
    graded.score,
    graded.maxScore,
    String(attRow.candidate_id)
  );

  db.prepare(
    `UPDATE proctoring_records SET monitoring_status = ?, alert_count = ?, latest_event_summary = ? WHERE candidate_id = ? AND assessment_id = ?`
  ).run(
    terminated ? 'Requires Review' : 'Submitted',
    warningCount,
    terminated
      ? `Auto-submitted (${terminationReason || 'Integrity warnings limit exceeded'})`
      : 'Examination submitted cleanly',
    String(attRow.candidate_id),
    asm.id
  );

  const stuRow = db
    .prepare('SELECT full_name FROM students WHERE id = ?')
    .get(String(attRow.student_id)) as { full_name: string } | undefined;

  addActivityEvent({
    candidateId: String(attRow.candidate_id),
    studentId: String(attRow.student_id),
    assessmentId: asm.id,
    type: 'ASSESSMENT_SUBMITTED',
    title: terminated ? 'Assessment Auto-Submitted' : 'Assessment Submitted',
    description: `${stuRow?.full_name || 'Student'} completed ${asm.title}.`,
    actor: stuRow?.full_name || 'Student',
    category: terminated || warningCount > 0 ? 'Requires Human Review' : 'Informational',
    reviewStatus: terminated || warningCount > 0 ? 'Pending' : 'Cleared',
  });

  addPortalNotification({
    title: 'Round 1 Assessment Submitted',
    message: `${stuRow?.full_name || 'Candidate'} submitted ${asm.title} (${graded.score}/${graded.maxScore} confidential score ready for HR review).`,
    targetRoute: `/admin/candidates/${String(attRow.candidate_id)}`,
  });

  const freshAttempt = db.prepare('SELECT * FROM test_attempts WHERE id = ?').get(id) as Row;
  const freshResult = db.prepare('SELECT * FROM assessment_results WHERE id = ?').get(resultId) as Row;
  const freshCand = db
    .prepare('SELECT * FROM candidates WHERE id = ?')
    .get(String(attRow.candidate_id)) as Row;

  res.json({
    attempt: mapAttempt(freshAttempt, isStudent),
    result: mapResult(freshResult, isStudent),
    candidate: mapCandidate(freshCand, isStudent),
  });
});

// 5. Log Browser Integrity Event (Fullscreen, Tab Visibility, Clipboard, Camera, Interview Lock)
examRouter.post('/activities/browser', (req: AuthenticatedRequest, res) => {
  const candidateId = isStudentAuth(req.auth)
    ? req.auth.candidateId
    : String(req.body?.candidateId || '');
  const studentId = isStudentAuth(req.auth)
    ? req.auth.studentId
    : String(req.body?.studentId || '');
  const assessmentId = req.body?.assessmentId ? String(req.body.assessmentId) : undefined;
  const type = String(req.body?.type || 'BROWSER_EVENT');
  const title = String(req.body?.title || 'Browser Integrity Event');
  const description = String(req.body?.description || '');
  const category = (req.body?.category as 'Informational' | 'Warning' | 'Requires Human Review') || 'Warning';

  if (!candidateId || !studentId) {
    res.status(400).json({ error: 'candidateId and studentId required.' });
    return;
  }

  const stuRow = db.prepare('SELECT full_name FROM students WHERE id = ?').get(studentId) as
    | { full_name: string }
    | undefined;

  const act = addActivityEvent({
    candidateId,
    studentId,
    assessmentId,
    type,
    title,
    description,
    actor: stuRow?.full_name || 'Browser Event',
    category,
    sourceType: 'browser_event',
    reviewStatus: category === 'Informational' ? 'Cleared' : 'Pending',
  });

  if (assessmentId && category !== 'Informational') {
    db.prepare(
      `UPDATE proctoring_records SET alert_count = alert_count + 1, latest_event_summary = ?, monitoring_status = 'Requires Review' WHERE candidate_id = ? AND assessment_id = ?`
    ).run(title, candidateId, assessmentId);
  }

  res.status(201).json({ activity: act });
});

// 6. Student Retest Request (Network Drop / Technical Issue)
examRouter.post('/retest-requests', (req: AuthenticatedRequest, res) => {
  const candidateId = isStudentAuth(req.auth)
    ? req.auth.candidateId
    : String(req.body?.candidateId || '');
  const studentId = isStudentAuth(req.auth)
    ? req.auth.studentId
    : String(req.body?.studentId || '');
  const assessmentId = String(req.body?.assessmentId || '');
  const attemptId = String(req.body?.attemptId || '');
  const reasonCategory = String(req.body?.reasonCategory || 'Network disconnection / browser issue');
  const studentNote = String(req.body?.studentNote || '');

  const cand = db.prepare('SELECT * FROM candidates WHERE id = ?').get(candidateId) as Row | undefined;
  const stu = db.prepare('SELECT * FROM students WHERE id = ?').get(studentId) as Row | undefined;
  if (!cand || !stu) {
    res.status(404).json({ error: 'Candidate or student profile not found.' });
    return;
  }

  const att = (
    attemptId
      ? db.prepare('SELECT * FROM test_attempts WHERE id = ?').get(attemptId)
      : db
          .prepare('SELECT * FROM test_attempts WHERE candidate_id = ? ORDER BY rowid DESC LIMIT 1')
          .get(candidateId)
  ) as Row | undefined;
  const resRow = att
    ? (db.prepare('SELECT * FROM assessment_results WHERE attempt_id = ?').get(String(att.id)) as
        | Row
        | undefined)
    : undefined;

  const now = new Date().toISOString();
  const id = makeId('ret');

  const qnaScore = resRow ? Number(resRow.qna_score || 0) : 0;
  const qnaMax = resRow ? Number(resRow.qna_max_score || 20) : 20;
  const codingScore = resRow ? Number(resRow.coding_score || 0) : 0;
  const codingMax = resRow ? Number(resRow.coding_max_score || 0) : 0;
  const behaviourScore = resRow
    ? Number(resRow.behaviour_score || 10)
    : att
      ? Number(att.behaviour_score || 10)
      : 10;
  const totalScore = resRow ? Number(resRow.score || 0) : behaviourScore;
  const maxScore = resRow ? Number(resRow.max_score || 50) : 50;
  const warningsCount = resRow
    ? Number(resRow.warnings_count || 0)
    : att
      ? Number(att.warning_count || 0)
      : 0;
  const qAttempted = resRow ? Number(resRow.questions_attempted || 0) : 0;
  const totalQ = resRow ? Number(resRow.total_questions || 21) : 21;
  const joinedAt = att?.joined_at ? String(att.joined_at) : String(cand.last_joined_at || now);

  db.prepare(
    `INSERT INTO retest_requests (id, candidate_id, student_id, assessment_id, attempt_id, student_name, student_email, application_id, course, reason_category, student_note, joined_at, requested_at, questions_attempted, total_questions, qna_score, qna_max_score, coding_score, coding_max_score, behaviour_score, total_score, max_score, warnings_count, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending HR Review')`
  ).run(
    id,
    candidateId,
    studentId,
    assessmentId,
    att ? String(att.id) : attemptId,
    String(stu.full_name),
    String(stu.email),
    String(cand.application_id),
    String(cand.domain),
    reasonCategory,
    studentNote,
    joinedAt,
    now,
    qAttempted,
    totalQ,
    qnaScore,
    qnaMax,
    codingScore,
    codingMax,
    behaviourScore,
    totalScore,
    maxScore,
    warningsCount
  );

  db.prepare("UPDATE candidates SET assessment_status = 'Retest Requested' WHERE id = ?").run(
    candidateId
  );

  addActivityEvent({
    candidateId,
    studentId,
    assessmentId,
    type: 'RETEST_REQUESTED',
    title: `Retest Requested (${reasonCategory})`,
    description: studentNote || 'Student requested retest permission after technical interruption.',
    actor: String(stu.full_name),
    category: 'Requires Human Review',
    reviewStatus: 'Pending',
  });

  addPortalNotification({
    title: 'New Retest Request Awaiting HR Decision',
    message: `${String(stu.full_name)} requested retest permission for ${String(cand.domain)}.`,
    targetRoute: '/hr/candidates',
  });

  const created = db.prepare('SELECT * FROM retest_requests WHERE id = ?').get(id) as Row;
  res.status(201).json({
    retestRequest: mapRetestRequest(created, isStudentAuth(req.auth)),
  });
});

// 7. HR/Admin Review Retest Request + Issue Fresh Retest Mail
examRouter.post(
  '/retest-requests/:id/review',
  requireStaff(['admin', 'hr']),
  async (req: AuthenticatedRequest, res) => {
    const id = String(req.params.id);
    const decision = req.body?.decision === 'Approved' ? 'Approved' : 'Rejected';
    const hrNote = req.body?.hrNote ? String(req.body.hrNote) : '';
    const senderEmail = req.body?.senderEmail ? String(req.body.senderEmail) : undefined;
    const origin =
      typeof req.body?.originUrl === 'string' && req.body.originUrl.startsWith('http')
        ? req.body.originUrl.replace(/\/+$/, '')
        : CONFIG.clientOrigin.replace(/\/+$/, '');

    const reqRow = db.prepare('SELECT * FROM retest_requests WHERE id = ?').get(id) as Row | undefined;
    if (!reqRow) {
      res.status(404).json({ error: 'Retest request not found.' });
      return;
    }

    const cand = db
      .prepare('SELECT * FROM candidates WHERE id = ?')
      .get(String(reqRow.candidate_id)) as Row;
    const stu = db
      .prepare('SELECT * FROM students WHERE id = ?')
      .get(String(reqRow.student_id)) as Row;
    const actor = req.auth?.tokenType === 'staff' ? req.auth.name : 'KORLANCE HR';
    const now = new Date().toISOString();

    let retestLink: string | null = null;
    let commResult = null;

    if (decision === 'Approved') {
      const freshToken = makeId('inv');
      retestLink = `/assessment-invite/${String(cand.id)}/${String(reqRow.assessment_id)}?token=${freshToken}&retest=1`;
      db.prepare(
        `UPDATE candidates SET retest_approved = 1, retest_count = retest_count + 1, assessment_status = 'Retest Approved', invite_token = ? WHERE id = ?`
      ).run(freshToken, String(cand.id));

      const asmRow = db
        .prepare('SELECT title, duration_minutes FROM assessments WHERE id = ?')
        .get(String(reqRow.assessment_id)) as { title: string; duration_minutes: number } | undefined;

      commResult = await createCommAndDispatch({
        candidateId: String(cand.id),
        candidateName: String(stu.full_name),
        recipientEmail: String(stu.email),
        senderEmail,
        templateKey: 'retest_invitation',
        templateNameFallback: 'Retest Invitation',
        ruleName: 'HR Retest Approval Dispatch',
        triggerEvent: 'RETEST_APPROVED',
        actionLink: retestLink,
        actionLabel: 'Open Round 1 Retest Link',
        vars: {
          student_name: String(stu.full_name),
          application_id: String(cand.application_id),
          company_name: 'KORLANCE',
          domain: String(cand.domain),
          assessment_name: asmRow?.title || `${String(cand.domain)} Retest`,
          assessment_date: 'Open Immediately',
          assessment_time: `${asmRow?.duration_minutes || 45} Mins`,
          assessment_link: `${origin}${retestLink}`,
          sender_email: senderEmail || 'hr@korlance.in',
        },
      });
    } else {
      db.prepare("UPDATE candidates SET assessment_status = 'Submitted' WHERE id = ?").run(
        String(cand.id)
      );
    }

    db.prepare(
      `UPDATE retest_requests SET status = ?, hr_decision_by = ?, hr_decision_at = ?, hr_note = ?, retest_link = ? WHERE id = ?`
    ).run(decision, actor, now, hrNote || null, retestLink, id);

    addActivityEvent({
      candidateId: String(cand.id),
      studentId: String(stu.id),
      assessmentId: String(reqRow.assessment_id),
      type: decision === 'Approved' ? 'RETEST_APPROVED' : 'RETEST_REJECTED',
      title: `Retest Request ${decision}`,
      description: hrNote || `Reviewed by ${actor}.`,
      actor,
    });

    const updatedReq = db.prepare('SELECT * FROM retest_requests WHERE id = ?').get(id) as Row;
    const updatedCand = db
      .prepare('SELECT * FROM candidates WHERE id = ?')
      .get(String(cand.id)) as Row;

    res.json({
      retestRequest: mapRetestRequest(updatedReq, false),
      candidate: mapCandidate(updatedCand, false),
      log: commResult?.log ?? null,
      mailOutcome: commResult?.mailOutcome ?? null,
    });
  }
);
