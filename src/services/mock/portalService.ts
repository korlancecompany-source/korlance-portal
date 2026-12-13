import { INITIAL_PORTAL_STATE } from '@/data/mock/seedData';
import {
  buildDefaultAssessmentsForCourses,
  calculateBehaviourScore,
  COURSE_CORE_20_QUESTIONS,
  COURSE_DEFAULT_CODING_PROBLEMS,
  COURSE_EXTENDED_10_QUESTIONS,
  DEFAULT_COURSES,
} from '@/data/mock/courseCatalog';
import {
  ActivityEvent,
  Assessment,
  AssessmentQuestion,
  AssessmentResult,
  AutomationRule,
  Campaign,
  Candidate,
  CommunicationLog,
  EmailTemplate,
  Evaluation,
  Interview,
  PlatformSettings,
  PortalState,
  ProctoringEvent,
  SelectionStatus,
  Student,
  TestAttempt,
  UserRole,
} from '@/types/portal';
import { generateId } from '@/utils/format';

const STORAGE_KEY = 'korlance_portal_state_v1';
const AUTH_STORAGE_KEY = 'korlance_portal_auth_v1';

export interface DemoSession {
  isAuthenticated: boolean;
  role: UserRole;
  userId: string;
  userName: string;
  userEmail: string;
}

const DEFAULT_SESSION: DemoSession = {
  isAuthenticated: true,
  role: 'admin',
  userId: 'usr-admin-1',
  userName: 'Kavitha Rao',
  userEmail: 'kavitha.rao@korlance.in',
};

function delay(ms = 120): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function loadPortalState(): PortalState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_PORTAL_STATE));
      return structuredClone(INITIAL_PORTAL_STATE);
    }
    const parsed = JSON.parse(raw) as PortalState;
    if (!parsed || !Array.isArray(parsed.candidates) || !Array.isArray(parsed.students)) {
      return structuredClone(INITIAL_PORTAL_STATE);
    }
    if (!Array.isArray(parsed.courses) || parsed.courses.length === 0) {
      parsed.courses = structuredClone(DEFAULT_COURSES);
    }
    if (!Array.isArray(parsed.retestRequests)) {
      parsed.retestRequests = [];
    }
    if (!Array.isArray(parsed.settings?.senderEmails) || parsed.settings.senderEmails.length === 0) {
      parsed.settings = {
        ...parsed.settings,
        senderEmails: ['contact@korlance.in', 'hr@korlance.in', 'assessments@korlance.in'],
      };
    }
    if (!parsed.schemaVersion || parsed.schemaVersion < 2) {
      const existingQIds = new Set(parsed.questions.map((q) => q.id));
      const newCourseQuestions = [
        ...COURSE_CORE_20_QUESTIONS,
        ...COURSE_EXTENDED_10_QUESTIONS,
        ...COURSE_DEFAULT_CODING_PROBLEMS,
      ].filter((q) => !existingQIds.has(q.id));
      parsed.questions = [...parsed.questions, ...newCourseQuestions];

      const upgradedCourseAssessments = buildDefaultAssessmentsForCourses(parsed.courses);
      const upgradedMap = new Map(upgradedCourseAssessments.map((a) => [a.id, a]));
      const mergedAssessments = parsed.assessments.map((a) => upgradedMap.get(a.id) ?? a);
      const existingAIds = new Set(mergedAssessments.map((a) => a.id));
      for (const a of upgradedCourseAssessments) {
        if (!existingAIds.has(a.id)) mergedAssessments.push(a);
      }
      parsed.assessments = mergedAssessments;

      if (!parsed.emailTemplates.some((t) => t.key === 'retest_invitation')) {
        const retestTpl = INITIAL_PORTAL_STATE.emailTemplates.find(
          (t) => t.key === 'retest_invitation'
        );
        if (retestTpl) parsed.emailTemplates = [...parsed.emailTemplates, retestTpl];
      }
      parsed.schemaVersion = 2;
      savePortalState(parsed);
    }
    parsed.candidates = parsed.candidates.map((c) => ({
      ...c,
      round2Unlocked:
        typeof c.round2Unlocked === 'boolean'
          ? c.round2Unlocked
          : [
              'Selected for Round 2',
              'Technical Interview Scheduled',
              'HR Interview Scheduled',
              'Final Selected',
            ].includes(c.selectionStatus),
    }));
    return parsed;
  } catch {
    return structuredClone(INITIAL_PORTAL_STATE);
  }
}

export function savePortalState(state: PortalState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota errors in demo mode
  }
}

export function resetPortalState(): PortalState {
  const fresh = structuredClone(INITIAL_PORTAL_STATE);
  savePortalState(fresh);
  return fresh;
}

export function loadDemoSession(): DemoSession {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return DEFAULT_SESSION;
    return JSON.parse(raw) as DemoSession;
  } catch {
    return DEFAULT_SESSION;
  }
}

export function saveDemoSession(session: DemoSession): void {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Ignore storage issues
  }
}

export function interpolateTemplate(
  templateText: string,
  variables: Record<string, string>
): string {
  return templateText.replace(/\{\{(\w+)\}\}/g, (_, key: string) => {
    return variables[key] ?? `{{${key}}}`;
  });
}

/**
 * API-ready mock service facades.
 * Replace each method's internal implementation with HTTP/fetch calls when backend APIs are ready.
 */
export const studentService = {
  async getStudents(): Promise<Student[]> {
    await delay(80);
    return loadPortalState().students;
  },
  async updateStudent(student: Student): Promise<Student> {
    await delay(100);
    return student;
  },
};

export const candidateService = {
  async getCandidates(): Promise<Candidate[]> {
    await delay(80);
    return loadPortalState().candidates;
  },
  async updateStatus(
    candidateId: string,
    selectionStatus: SelectionStatus
  ): Promise<{ candidateId: string; selectionStatus: SelectionStatus }> {
    await delay(120);
    return { candidateId, selectionStatus };
  },
};

export const campaignService = {
  async getCampaigns(): Promise<Campaign[]> {
    await delay(80);
    return loadPortalState().campaigns;
  },
  async createCampaign(campaign: Campaign): Promise<Campaign> {
    await delay(120);
    return campaign;
  },
};

export const assessmentService = {
  async getAssessments(): Promise<Assessment[]> {
    await delay(80);
    return loadPortalState().assessments;
  },
  async createAssessment(assessment: Assessment): Promise<Assessment> {
    await delay(120);
    return assessment;
  },
  async submitAttempt(attempt: TestAttempt): Promise<TestAttempt> {
    await delay(120);
    return attempt;
  },
};

export const questionService = {
  async getQuestions(): Promise<AssessmentQuestion[]> {
    await delay(80);
    return loadPortalState().questions;
  },
  async saveQuestion(question: AssessmentQuestion): Promise<AssessmentQuestion> {
    await delay(100);
    return question;
  },
};

export const monitoringService = {
  async getActivityEvents(): Promise<ActivityEvent[]> {
    await delay(80);
    return loadPortalState().activities;
  },
  async getProctoringRecords(): Promise<ProctoringEvent[]> {
    await delay(80);
    return loadPortalState().proctoringRecords;
  },
};

export const interviewService = {
  async getInterviews(): Promise<Interview[]> {
    await delay(80);
    return loadPortalState().interviews;
  },
  async createSchedule(interview: Interview): Promise<Interview> {
    await delay(120);
    return interview;
  },
};

export const evaluationService = {
  async submitEvaluation(evaluation: Evaluation): Promise<Evaluation> {
    await delay(120);
    return evaluation;
  },
};

export const emailService = {
  async generatePreview(params: {
    template: EmailTemplate;
    rule?: AutomationRule;
    candidate: Candidate;
    student: Student;
    assessmentName?: string;
    interviewDate?: string;
    interviewTime?: string;
  }): Promise<CommunicationLog> {
    await delay(90);
    const vars: Record<string, string> = {
      student_name: params.student.fullName,
      application_id: params.candidate.applicationId,
      company_name: 'KORLANCE',
      domain: params.candidate.domain,
      assessment_name: params.assessmentName ?? `${params.candidate.domain} – Round 1 Assessment`,
      assessment_date: '2026-12-14',
      assessment_time: '10:00 IST (Demo Window)',
      assessment_link: 'https://korlance.in/student/assessments',
      interview_date: params.interviewDate ?? '2026-12-16',
      interview_time: params.interviewTime ?? '11:00 IST',
    };
    return {
      id: generateId('log'),
      candidateId: params.candidate.id,
      candidateName: params.student.fullName,
      recipientEmail: params.student.email,
      templateName: params.template.name,
      ruleName: params.rule?.name ?? 'Manual Template Preview',
      trigger: params.rule?.trigger ?? 'Student selected for Round 2',
      subject: interpolateTemplate(params.template.subject, vars),
      bodyPreview: interpolateTemplate(params.template.body, vars),
      status: 'DEMO MODE – EMAIL NOT SENT',
      createdAt: new Date().toISOString(),
    };
  },
};

export const settingsService = {
  async updateSettings(settings: PlatformSettings): Promise<PlatformSettings> {
    await delay(100);
    return settings;
  },
};

export function gradeDemoAttempt(
  assessment: Assessment,
  questions: AssessmentQuestion[],
  attempt: TestAttempt
): AssessmentResult {
  let qnaScore = 0;
  let qnaMaxScore = 0;
  let codingScore = 0;
  let codingMaxScore = 0;
  let questionsAttempted = 0;

  for (const q of questions) {
    const ans = attempt.answers[q.id];
    const hasAns = Array.isArray(ans)
      ? ans.length > 0
      : typeof ans === 'string' && ans.trim().length > 0;
    if (hasAns) questionsAttempted += 1;

    if (q.type === 'CODING') {
      codingMaxScore += q.marks;
      if (
        attempt.codingPassedCases !== undefined &&
        attempt.codingTotalCases &&
        attempt.codingTotalCases > 0
      ) {
        codingScore += Math.round((attempt.codingPassedCases / attempt.codingTotalCases) * q.marks);
      } else if (typeof ans === 'string' && ans.trim().length >= 30 && !ans.includes('TODO: implement')) {
        codingScore += Math.round(q.marks * 0.5);
      }
      continue;
    }

    qnaMaxScore += q.marks;
    if (!ans) continue;

    if (q.type === 'MCQ' || q.type === 'TRUE_FALSE' || q.type === 'LOGICAL') {
      if (typeof ans === 'string' && ans === q.correctAnswer) {
        qnaScore += q.marks;
      } else if (assessment.negativeMarking) {
        qnaScore = Math.max(0, qnaScore - assessment.negativeMarkValue);
      }
    } else if (q.type === 'MSQ') {
      const expected = Array.isArray(q.correctAnswer) ? [...q.correctAnswer].sort() : [];
      const given = Array.isArray(ans) ? [...ans].sort() : [];
      if (
        expected.length === given.length &&
        expected.every((val, idx) => val === given[idx])
      ) {
        qnaScore += q.marks;
      }
    } else {
      const text = typeof ans === 'string' ? ans.trim() : '';
      if (text.length >= 25) {
        qnaScore += Math.round(q.marks * 0.8);
      } else if (text.length > 0) {
        qnaScore += Math.round(q.marks * 0.4);
      }
    }
  }

  const behaviourMaxScore = 10;
  const warningsCount = attempt.warningCount ?? 0;
  const behaviourScore = calculateBehaviourScore(warningsCount);

  const rawTotalScore = qnaScore + codingScore + behaviourScore;
  const safeMax = (qnaMaxScore + codingMaxScore > 0 ? qnaMaxScore + codingMaxScore : assessment.totalMarks - behaviourMaxScore) + behaviourMaxScore;
  const percentage = safeMax > 0 ? Math.round((rawTotalScore / safeMax) * 1000) / 10 : 0;
  const passed = percentage >= assessment.passPercentage;

  return {
    id: generateId('res'),
    attemptId: attempt.id,
    assessmentId: assessment.id,
    assessmentTitle: assessment.title,
    candidateId: attempt.candidateId,
    studentId: attempt.studentId,
    score: rawTotalScore,
    maxScore: safeMax,
    percentage,
    passed,
    qnaScore,
    qnaMaxScore,
    codingScore,
    codingMaxScore,
    behaviourScore,
    behaviourMaxScore,
    warningsCount,
    joinedAt: attempt.joinedAt ?? attempt.startedAt,
    questionsAttempted,
    totalQuestions: questions.length,
    terminationReason: attempt.terminationReason,
    round: assessment.round,
    evaluatedAt: new Date().toISOString(),
    isDemoResult: true,
    feedback: passed
      ? 'Evaluation recorded: QnA, Coding Compiler test cases, and Exam Behaviour score met the threshold.'
      : 'Evaluation recorded: QnA, Coding Compiler test cases, and Exam Behaviour score logged for HR review.',
  };
}
