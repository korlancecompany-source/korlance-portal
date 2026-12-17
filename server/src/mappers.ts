type Row = Record<string, unknown>;

function jsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function mapStaffUser(row: Row) {
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    role: row.role as 'admin' | 'hr',
    title: String(row.title),
    department: String(row.department),
    location: String(row.location) as 'Hyderabad' | 'Bengaluru',
    status: String(row.status) as 'Active' | 'Invited',
    lastActiveAt: String(row.last_active_at),
  };
}

export function mapSmtpAccountPublic(row: Row) {
  const pass = String(row.encrypted_passkey || '');
  return {
    id: String(row.id),
    label: String(row.label),
    email: String(row.email),
    host: String(row.host),
    port: Number(row.port),
    secure: Boolean(row.secure),
    authUser: String(row.auth_user),
    hasPasskey: pass.length > 0,
    isDefault: Boolean(row.is_default),
    status: String(row.status),
    lastVerifiedAt: row.last_verified_at ? String(row.last_verified_at) : undefined,
    createdAt: String(row.created_at),
  };
}

export function mapCourse(row: Row) {
  return {
    id: String(row.id),
    name: String(row.name),
    category: row.category as 'IT' | 'Non-IT',
    programmingEnabled: Boolean(row.programming_enabled),
    qnaCount: Number(row.qna_count),
    qnaMaxMarks: Number(row.qna_max_marks),
    codingCount: Number(row.coding_count),
    codingMaxMarks: Number(row.coding_max_marks),
    behaviourMaxMarks: Number(row.behaviour_max_marks),
    totalMaxMarks: Number(row.total_max_marks),
    durationMinutes: Number(row.duration_minutes),
    active: Boolean(row.active),
    aliases: jsonParse<string[]>(row.aliases_json, []),
    updatedAt: String(row.updated_at),
  };
}

export function mapCampaign(row: Row) {
  return {
    id: String(row.id),
    referenceId: String(row.reference_id),
    name: String(row.name),
    description: String(row.description),
    department: String(row.department),
    domain: String(row.domain),
    registrationStart: String(row.registration_start),
    registrationEnd: String(row.registration_end),
    status: String(row.status),
    createdAt: String(row.created_at),
    eligibility: jsonParse(row.eligibility_json, {
      qualifications: [],
      departments: [],
      academicYears: [],
      graduationYears: [],
      requiredSkills: [],
    }),
    rounds: jsonParse(row.rounds_json, []),
    communication: jsonParse(row.communication_json, {
      sendRegistrationConfirmation: true,
      sendTestInvitation: true,
      reminderHoursBefore: 24,
      notifyHrOnSubmission: true,
    }),
  };
}

export function mapQuestion(row: Row, redactAnswers = false) {
  const mapped = {
    id: String(row.id),
    type: String(row.type),
    prompt: String(row.prompt),
    domain: String(row.domain),
    topic: String(row.topic),
    difficulty: String(row.difficulty),
    marks: Number(row.marks),
    options: row.options_json ? jsonParse<string[]>(row.options_json, []) : undefined,
    correctAnswer: redactAnswers ? '' : jsonParse<string | string[]>(row.correct_answer_json, ''),
    explanation: redactAnswers ? '' : String(row.explanation || ''),
    starterCode: row.starter_code ? String(row.starter_code) : undefined,
    codingLanguages: row.coding_languages_json
      ? jsonParse<string[]>(row.coding_languages_json, ['python', 'java', 'c', 'cpp'])
      : undefined,
    starterCodeByLanguage: row.starter_code_by_lang_json
      ? jsonParse<Record<string, string>>(row.starter_code_by_lang_json, {})
      : undefined,
    testCases: row.test_cases_json
      ? jsonParse<Array<{ id: string; name: string; input: string; expectedOutput: string; isHidden: boolean }>>(
          row.test_cases_json,
          []
        ).map((tc) =>
          redactAnswers && tc.isHidden
            ? { ...tc, input: '[Hidden]', expectedOutput: '[Hidden]' }
            : tc
        )
      : undefined,
    sampleInput: row.sample_input ? String(row.sample_input) : undefined,
    sampleOutput: row.sample_output ? String(row.sample_output) : undefined,
    constraints: row.constraints_json ? jsonParse<string[]>(row.constraints_json, []) : undefined,
    createdAt: String(row.created_at),
  };
  return mapped;
}

export function mapAssessment(row: Row) {
  return {
    id: String(row.id),
    title: String(row.title),
    description: String(row.description),
    campaignId: String(row.campaign_id),
    domain: String(row.domain),
    round: String(row.round),
    durationMinutes: Number(row.duration_minutes),
    startDate: String(row.start_date),
    endDate: String(row.end_date),
    totalQuestions: Number(row.total_questions),
    totalMarks: Number(row.total_marks),
    passPercentage: Number(row.pass_percentage),
    negativeMarking: Boolean(row.negative_marking),
    negativeMarkValue: Number(row.negative_mark_value),
    randomizeQuestions: Boolean(row.randomize_questions),
    randomizeOptions: Boolean(row.randomize_options),
    allowQuestionNavigation: Boolean(row.allow_question_navigation),
    reviewBeforeSubmit: Boolean(row.review_before_submit),
    requireFullscreen: Boolean(row.require_fullscreen),
    requireCamera: Boolean(row.require_camera),
    requireMicrophone: Boolean(row.require_microphone),
    instructions: jsonParse<string[]>(row.instructions_json, []),
    questionIds: jsonParse<string[]>(row.question_ids_json, []),
    status: String(row.status),
  };
}

export function mapStudent(row: Row) {
  return {
    id: String(row.id),
    fullName: String(row.full_name),
    email: String(row.email),
    phone: String(row.phone),
    college: String(row.college),
    degree: String(row.degree),
    department: String(row.department),
    academicYear: String(row.academic_year),
    graduationYear: Number(row.graduation_year),
    skills: jsonParse<string[]>(row.skills_json, []),
    interestedDomain: String(row.interested_domain),
    city: String(row.city),
    portfolioUrl: row.portfolio_url ? String(row.portfolio_url) : undefined,
    profileCompletion: Number(row.profile_completion),
    registeredAt: String(row.registered_at),
  };
}

export function mapCandidate(row: Row, redactForStudent = false) {
  return {
    id: String(row.id),
    applicationId: String(row.application_id),
    studentId: String(row.student_id),
    campaignId: String(row.campaign_id),
    campaignName: String(row.campaign_name),
    domain: String(row.domain),
    registrationDate: String(row.registration_date),
    currentRound: String(row.current_round),
    assessmentStatus: String(row.assessment_status),
    selectionStatus: String(row.selection_status),
    assignedHrId: String(row.assigned_hr_id),
    round1Score:
      redactForStudent || row.round1_score === null || row.round1_score === undefined
        ? undefined
        : Number(row.round1_score),
    round1MaxScore:
      redactForStudent || row.round1_max_score === null || row.round1_max_score === undefined
        ? undefined
        : Number(row.round1_max_score),
    round2Unlocked: Boolean(row.round2_unlocked),
    round2Status: String(row.round2_status),
    technicalEvaluationStatus: String(row.technical_evaluation_status),
    hrEvaluationStatus: String(row.hr_evaluation_status),
    finalDecision: String(row.final_decision),
    documents: jsonParse<Array<Record<string, unknown>>>(row.documents_json, []).map((d, idx) => ({
      id: String(d.id || `doc-${String(row.id)}-${idx}`),
      name: String(d.name || 'Resume_Portfolio.pdf'),
      type: String(d.type || 'Resume'),
      uploadedAt: String(d.uploadedAt || ''),
      sizeLabel: String(d.sizeLabel || 'PDF'),
      verificationStatus: String(d.verificationStatus || d.status || 'Verified'),
      notes: d.notes ? String(d.notes) : undefined,
    })),
    notes: redactForStudent ? [] : jsonParse<string[]>(row.notes_json, []),
    retestApproved: Boolean(row.retest_approved),
    retestCount: Number(row.retest_count || 0),
    lastJoinedAt: row.last_joined_at ? String(row.last_joined_at) : undefined,
  };
}

export function mapAttempt(row: Row, redactForStudent = false) {
  return {
    id: String(row.id),
    assessmentId: String(row.assessment_id),
    candidateId: String(row.candidate_id),
    studentId: String(row.student_id),
    status: String(row.status),
    startedAt: row.started_at ? String(row.started_at) : undefined,
    joinedAt: row.joined_at ? String(row.joined_at) : undefined,
    lastActiveAt: row.last_active_at ? String(row.last_active_at) : undefined,
    submittedAt: row.submitted_at ? String(row.submitted_at) : undefined,
    remainingSeconds: Number(row.remaining_seconds),
    currentQuestionIndex: Number(row.current_question_index),
    answers: jsonParse<Record<string, string | string[]>>(row.answers_json, {}),
    markedForReview: jsonParse<string[]>(row.marked_for_review_json, []),
    cameraPermission: String(row.camera_permission),
    fullscreenActive: Boolean(row.fullscreen_active),
    warningCount: Number(row.warning_count || 0),
    copyPasteAttempts: Number(row.copy_paste_attempts || 0),
    behaviourScore: redactForStudent ? undefined : Number(row.behaviour_score ?? 10),
    codingLanguage: row.coding_language ? String(row.coding_language) : 'python',
    codingCodeByLanguage: jsonParse<Record<string, string>>(row.coding_code_by_lang_json, {}),
    codingPassedCases:
      row.coding_passed_cases !== null && row.coding_passed_cases !== undefined
        ? Number(row.coding_passed_cases)
        : undefined,
    codingTotalCases:
      row.coding_total_cases !== null && row.coding_total_cases !== undefined
        ? Number(row.coding_total_cases)
        : undefined,
    terminationReason: row.termination_reason ? String(row.termination_reason) : undefined,
  };
}

export function mapResult(row: Row, redactForStudent = false) {
  if (redactForStudent) {
    return {
      id: String(row.id),
      attemptId: String(row.attempt_id),
      assessmentId: String(row.assessment_id),
      assessmentTitle: String(row.assessment_title),
      candidateId: String(row.candidate_id),
      studentId: String(row.student_id),
      score: 0,
      maxScore: 0,
      percentage: 0,
      passed: false,
      joinedAt: row.joined_at ? String(row.joined_at) : undefined,
      terminationReason: row.termination_reason ? String(row.termination_reason) : undefined,
      round: String(row.round),
      evaluatedAt: String(row.evaluated_at),
      isDemoResult: false,
      feedback: 'Your assessment submission has been recorded for confidential HR review.',
    };
  }
  return {
    id: String(row.id),
    attemptId: String(row.attempt_id),
    assessmentId: String(row.assessment_id),
    assessmentTitle: String(row.assessment_title),
    candidateId: String(row.candidate_id),
    studentId: String(row.student_id),
    score: Number(row.score),
    maxScore: Number(row.max_score),
    percentage: Number(row.percentage),
    passed: Boolean(row.passed),
    qnaScore: row.qna_score !== null ? Number(row.qna_score) : undefined,
    qnaMaxScore: row.qna_max_score !== null ? Number(row.qna_max_score) : undefined,
    codingScore: row.coding_score !== null ? Number(row.coding_score) : undefined,
    codingMaxScore: row.coding_max_score !== null ? Number(row.coding_max_score) : undefined,
    behaviourScore: row.behaviour_score !== null ? Number(row.behaviour_score) : undefined,
    behaviourMaxScore:
      row.behaviour_max_score !== null ? Number(row.behaviour_max_score) : undefined,
    warningsCount: row.warnings_count !== null ? Number(row.warnings_count) : undefined,
    joinedAt: row.joined_at ? String(row.joined_at) : undefined,
    questionsAttempted:
      row.questions_attempted !== null ? Number(row.questions_attempted) : undefined,
    totalQuestions: row.total_questions !== null ? Number(row.total_questions) : undefined,
    terminationReason: row.termination_reason ? String(row.termination_reason) : undefined,
    round: String(row.round),
    evaluatedAt: String(row.evaluated_at),
    isDemoResult: Boolean(row.is_demo_result),
    feedback: String(row.feedback),
  };
}

export function mapRetestRequest(row: Row, redactForStudent = false) {
  return {
    id: String(row.id),
    candidateId: String(row.candidate_id),
    studentId: String(row.student_id),
    assessmentId: String(row.assessment_id),
    attemptId: String(row.attempt_id),
    studentName: String(row.student_name),
    studentEmail: String(row.student_email),
    applicationId: String(row.application_id),
    course: String(row.course),
    reasonCategory: String(row.reason_category),
    studentNote: String(row.student_note),
    joinedAt: String(row.joined_at),
    requestedAt: String(row.requested_at),
    questionsAttempted: redactForStudent ? 0 : Number(row.questions_attempted),
    totalQuestions: Number(row.total_questions),
    qnaScore: redactForStudent ? 0 : Number(row.qna_score),
    qnaMaxScore: Number(row.qna_max_score),
    codingScore: redactForStudent ? 0 : Number(row.coding_score),
    codingMaxScore: Number(row.coding_max_score),
    behaviourScore: redactForStudent ? 0 : Number(row.behaviour_score),
    totalScore: redactForStudent ? 0 : Number(row.total_score),
    maxScore: Number(row.max_score),
    warningsCount: Number(row.warnings_count),
    status: String(row.status),
    hrDecisionBy: row.hr_decision_by ? String(row.hr_decision_by) : undefined,
    hrDecisionAt: row.hr_decision_at ? String(row.hr_decision_at) : undefined,
    hrNote: row.hr_note ? String(row.hr_note) : undefined,
    retestLink: row.retest_link ? String(row.retest_link) : undefined,
  };
}

export function mapInterview(row: Row) {
  return {
    id: String(row.id),
    candidateId: String(row.candidate_id),
    candidateName: String(row.candidate_name),
    applicationId: String(row.application_id),
    domain: String(row.domain),
    round: String(row.round),
    interviewerId: String(row.interviewer_id),
    interviewerName: String(row.interviewer_name),
    date: String(row.date),
    time: String(row.time),
    meetingLink: String(row.meeting_link),
    status: String(row.status),
    notes: row.notes ? String(row.notes) : undefined,
  };
}

export function mapEvaluation(row: Row) {
  return {
    id: String(row.id),
    interviewId: String(row.interview_id),
    candidateId: String(row.candidate_id),
    evaluatorId: String(row.evaluator_id),
    evaluatorName: String(row.evaluator_name),
    round: String(row.round),
    scores: jsonParse(row.scores_json, {
      technicalKnowledge: 8,
      problemSolving: 8,
      communication: 8,
      projectUnderstanding: 8,
      domainKnowledge: 8,
      confidenceClarity: 8,
    }),
    averageScore: Number(row.average_score),
    remarks: String(row.remarks),
    recommendation: String(row.recommendation),
    submittedAt: String(row.submitted_at),
  };
}

export function mapActivity(row: Row) {
  return {
    id: String(row.id),
    candidateId: String(row.candidate_id),
    studentId: String(row.student_id),
    campaignId: row.campaign_id ? String(row.campaign_id) : undefined,
    assessmentId: row.assessment_id ? String(row.assessment_id) : undefined,
    type: String(row.type),
    title: String(row.title),
    description: String(row.description),
    timestamp: String(row.timestamp),
    actor: String(row.actor),
    category: String(row.category),
    sourceType: String(row.source_type),
    reviewStatus: String(row.review_status),
    adminRemarks: row.admin_remarks ? String(row.admin_remarks) : undefined,
  };
}

export function mapProctoring(row: Row) {
  return {
    id: String(row.id),
    candidateId: String(row.candidate_id),
    assessmentId: String(row.assessment_id),
    assessmentTitle: String(row.assessment_title),
    candidateName: String(row.candidate_name),
    applicationId: String(row.application_id),
    testStartTime: String(row.test_start_time),
    durationMinutes: Number(row.duration_minutes),
    cameraPermission: String(row.camera_permission),
    monitoringStatus: String(row.monitoring_status),
    alertCount: Number(row.alert_count),
    reviewStatus: String(row.review_status),
    latestEventSummary: String(row.latest_event_summary),
  };
}

export function mapEmailTemplate(row: Row) {
  return {
    id: String(row.id),
    key: String(row.key),
    name: String(row.name),
    subject: String(row.subject),
    body: String(row.body),
    updatedAt: String(row.updated_at),
  };
}

export function mapAutomationRule(row: Row) {
  return {
    id: String(row.id),
    name: String(row.name),
    trigger: String(row.trigger_event),
    conditionDomain: String(row.condition_domain),
    conditionCampaignId: String(row.condition_campaign_id),
    conditionRound: String(row.condition_round),
    action: String(row.action),
    templateId: String(row.template_id),
    enabled: Boolean(row.enabled),
    lastTriggeredAt: row.last_triggered_at ? String(row.last_triggered_at) : undefined,
  };
}

export function mapCommunicationLog(row: Row) {
  return {
    id: String(row.id),
    candidateId: String(row.candidate_id),
    candidateName: String(row.candidate_name),
    senderEmail: String(row.sender_email),
    recipientEmail: String(row.recipient_email),
    templateName: String(row.template_name),
    ruleName: String(row.rule_name),
    trigger: String(row.trigger_event),
    subject: String(row.subject),
    bodyPreview: String(row.body_preview),
    actionLink: row.action_link ? String(row.action_link) : undefined,
    actionLabel: row.action_label ? String(row.action_label) : undefined,
    status: String(row.status),
    createdAt: String(row.created_at),
    lastEditedAt: row.last_edited_at ? String(row.last_edited_at) : undefined,
    deliveryError: row.delivery_error ? String(row.delivery_error) : undefined,
  };
}

export function mapNotification(row: Row) {
  return {
    id: String(row.id),
    title: String(row.title),
    message: String(row.message),
    timestamp: String(row.timestamp),
    read: Boolean(row.read),
    targetRoute: row.target_route ? String(row.target_route) : undefined,
    roles: jsonParse<string[]>(row.roles_json, ['admin', 'hr']),
  };
}
