/**
 * KORLANCE Portal Service Contracts (Backend-Ready Integration Layer).
 *
 * Today, mock state and local signalling are backed by `src/services/mock/portalService.ts`
 * and `BroadcastChannel` (`src/hooks/useWebRtcInterview.ts`).
 * When introducing the backend API, replace these contract implementations with typed
 * HTTP/WebSocket clients without rewriting UI components.
 */
import type {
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
  ProctoringEvent,
  SelectionStatus,
  Student,
  TestAttempt,
  UserRole,
} from '@/types/portal';

export interface AuthSessionContract {
  isAuthenticated: boolean;
  role: UserRole;
  userId: string;
  userName: string;
  userEmail: string;
}

export interface StudentServiceContract {
  getStudents(): Promise<Student[]>;
  updateStudent(student: Student): Promise<Student>;
}

export interface CandidateServiceContract {
  getCandidates(): Promise<Candidate[]>;
  updateStatus(
    candidateId: string,
    selectionStatus: SelectionStatus
  ): Promise<{ candidateId: string; selectionStatus: SelectionStatus }>;
}

export interface CampaignServiceContract {
  getCampaigns(): Promise<Campaign[]>;
  createCampaign(campaign: Campaign): Promise<Campaign>;
}

export interface AssessmentServiceContract {
  getAssessments(): Promise<Assessment[]>;
  createAssessment(assessment: Assessment): Promise<Assessment>;
  submitAttempt(attempt: TestAttempt): Promise<TestAttempt>;
}

export interface QuestionServiceContract {
  getQuestions(): Promise<AssessmentQuestion[]>;
  saveQuestion(question: AssessmentQuestion): Promise<AssessmentQuestion>;
}

export interface MonitoringServiceContract {
  getActivityEvents(): Promise<ActivityEvent[]>;
  getProctoringRecords(): Promise<ProctoringEvent[]>;
}

export interface InterviewServiceContract {
  getInterviews(): Promise<Interview[]>;
  createSchedule(interview: Interview): Promise<Interview>;
}

export interface EvaluationServiceContract {
  submitEvaluation(evaluation: Evaluation): Promise<Evaluation>;
}

export interface EmailServiceContract {
  generatePreview(params: {
    template: EmailTemplate;
    rule?: AutomationRule;
    candidate: Candidate;
    student: Student;
    assessmentName?: string;
    interviewDate?: string;
    interviewTime?: string;
  }): Promise<CommunicationLog>;
}

export interface SettingsServiceContract {
  updateSettings(settings: PlatformSettings): Promise<PlatformSettings>;
}

/**
 * WebRTC signalling transport abstraction for KORLANCE Round 2 live interviews.
 * Phase 1 uses browser `BroadcastChannel` for same-origin tab-to-tab calls;
 * Phase 2 replaces this transport with a WebSocket / Socket.IO signalling gateway + TURN server.
 */
export type InterviewSignalPacket =
  | { type: 'join'; from: 'hr' | 'student'; name: string }
  | { type: 'host-ready'; name: string }
  | { type: 'bye'; from: 'hr' | 'student' }
  | { type: 'offer'; sdp: RTCSessionDescriptionInit }
  | { type: 'answer'; sdp: RTCSessionDescriptionInit }
  | { type: 'ice'; candidate: RTCIceCandidateInit }
  | { type: 'chat'; id: string; sender: 'HR' | 'Student'; senderName: string; text: string; sentAt: string }
  | { type: 'prompt-sync'; prompt: string; code: string; updatedBy: string };

export interface PortalBackendContracts {
  studentService: StudentServiceContract;
  candidateService: CandidateServiceContract;
  campaignService: CampaignServiceContract;
  assessmentService: AssessmentServiceContract;
  questionService: QuestionServiceContract;
  monitoringService: MonitoringServiceContract;
  interviewService: InterviewServiceContract;
  evaluationService: EvaluationServiceContract;
  emailService: EmailServiceContract;
  settingsService: SettingsServiceContract;
}

/** Note: Student results intentionally redact `AssessmentResult.score`, `percentage`, and `passed` until HR decision. */
export type ConfidentialStudentSubmissionReceipt = Pick<
  TestAttempt,
  'id' | 'assessmentId' | 'status' | 'submittedAt'
>;

export type ConfidentialStudentResultContract = Omit<
  AssessmentResult,
  'score' | 'maxScore' | 'percentage' | 'passed'
>;
