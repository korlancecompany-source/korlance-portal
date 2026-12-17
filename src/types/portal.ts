export type UserRole = 'admin' | 'hr' | 'evaluator' | 'student';

export interface AdminUser {
  id: string;
  name: string;
  email: string;
  role: Exclude<UserRole, 'student'>;
  title: string;
  department: string;
  location: 'Hyderabad' | 'Bengaluru';
  status: 'Active' | 'Invited';
  lastActiveAt: string;
}

export type SelectionStatus =
  | 'Registered'
  | 'Assessment Scheduled'
  | 'Round 1 In Progress'
  | 'Round 1 Completed'
  | 'Shortlisted'
  | 'Selected for Round 2'
  | 'Technical Interview Scheduled'
  | 'HR Interview Scheduled'
  | 'Final Selected'
  | 'On Hold'
  | 'Rejected';

export type AssessmentProgressStatus =
  | 'Not Assigned'
  | 'Scheduled'
  | 'In Progress'
  | 'Submitted'
  | 'Evaluated'
  | 'Expired';

export type RecruitmentRound =
  | 'Application Review'
  | 'Round 1 Assessment'
  | 'Round 2 Selection'
  | 'Technical Interview'
  | 'HR Interview'
  | 'Final Offer / Onboarding';

export interface CandidateDocument {
  id: string;
  name: string;
  type: 'Resume' | 'Academic Transcript' | 'Portfolio Evidence' | 'Offer Placeholder' | 'Certificate Placeholder';
  uploadedAt: string;
  sizeLabel: string;
  verificationStatus: 'Verified' | 'Pending Review' | 'Placeholder';
  notes?: string;
}

export interface Student {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  college: string;
  degree: string;
  department: string;
  academicYear: string;
  graduationYear: number;
  skills: string[];
  interestedDomain: string;
  city: string;
  portfolioUrl?: string;
  profileCompletion: number;
  registeredAt: string;
}

export interface Candidate {
  id: string;
  applicationId: string;
  studentId: string;
  campaignId: string;
  campaignName: string;
  domain: string;
  registrationDate: string;
  currentRound: RecruitmentRound;
  assessmentStatus: AssessmentProgressStatus;
  selectionStatus: SelectionStatus;
  assignedHrId: string;
  assignedEvaluatorId?: string;
  round1Score?: number;
  round1MaxScore?: number;
  round2Unlocked: boolean;
  round2Status: 'Pending' | 'Unlocked' | 'Invited' | 'Completed' | 'Cleared' | 'Hold' | 'Not Eligible';
  technicalEvaluationStatus: 'Pending' | 'Scheduled' | 'Completed';
  hrEvaluationStatus: 'Pending' | 'Scheduled' | 'Completed';
  finalDecision: 'Pending' | 'Recommended' | 'Selected' | 'On Hold' | 'Rejected';
  documents: CandidateDocument[];
  notes: string[];
  retestApproved?: boolean;
  retestCount?: number;
  lastJoinedAt?: string;
}

export type CodingLanguage = 'python' | 'java' | 'c' | 'cpp';

export interface CodingTestCase {
  id: string;
  name: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

export interface CourseConfig {
  id: string;
  name: string;
  category: 'IT' | 'Non-IT';
  programmingEnabled: boolean;
  qnaCount: number;
  qnaMaxMarks: number;
  codingCount: number;
  codingMaxMarks: number;
  behaviourMaxMarks: number;
  totalMaxMarks: number;
  durationMinutes: number;
  active: boolean;
  aliases?: string[];
  updatedAt: string;
}

export type CampaignStatus = 'Draft' | 'Upcoming' | 'Active' | 'Completed' | 'Archived';

export interface CampaignRoundConfig {
  id: string;
  name: string;
  durationMinutes: number;
  totalQuestions: number;
  maxMarks: number;
  passingPercentage: number;
  scheduledDate: string;
}

export interface Campaign {
  id: string;
  referenceId: string;
  name: string;
  description: string;
  department: string;
  domain: string;
  registrationStart: string;
  registrationEnd: string;
  status: CampaignStatus;
  createdAt: string;
  eligibility: {
    qualifications: string[];
    departments: string[];
    academicYears: string[];
    graduationYears: number[];
    requiredSkills: string[];
  };
  rounds: CampaignRoundConfig[];
  communication: {
    sendRegistrationConfirmation: boolean;
    sendTestInvitation: boolean;
    reminderHoursBefore: number;
    notifyHrOnSubmission: boolean;
  };
}

export type QuestionType =
  | 'MCQ'
  | 'MSQ'
  | 'TRUE_FALSE'
  | 'SHORT_ANSWER'
  | 'PARAGRAPH'
  | 'CODING'
  | 'LOGICAL';

export type QuestionDifficulty = 'Easy' | 'Medium' | 'Hard';

export interface AssessmentQuestion {
  id: string;
  type: QuestionType;
  prompt: string;
  domain: string;
  topic: string;
  difficulty: QuestionDifficulty;
  marks: number;
  options?: string[];
  correctAnswer: string | string[];
  explanation: string;
  starterCode?: string;
  codingLanguages?: CodingLanguage[];
  starterCodeByLanguage?: Partial<Record<CodingLanguage, string>>;
  testCases?: CodingTestCase[];
  sampleInput?: string;
  sampleOutput?: string;
  constraints?: string[];
  createdAt: string;
}

export interface Assessment {
  id: string;
  title: string;
  description: string;
  campaignId: string;
  domain: string;
  round: RecruitmentRound;
  durationMinutes: number;
  startDate: string;
  endDate: string;
  totalQuestions: number;
  totalMarks: number;
  passPercentage: number;
  negativeMarking: boolean;
  negativeMarkValue: number;
  randomizeQuestions: boolean;
  randomizeOptions: boolean;
  allowQuestionNavigation: boolean;
  reviewBeforeSubmit: boolean;
  requireFullscreen: boolean;
  requireCamera: boolean;
  requireMicrophone: boolean;
  instructions: string[];
  questionIds: string[];
  status: 'Draft' | 'Scheduled' | 'Active' | 'Completed';
}

export interface TestAttempt {
  id: string;
  assessmentId: string;
  candidateId: string;
  studentId: string;
  status: 'Not Started' | 'In Progress' | 'Interrupted' | 'Submitted' | 'Auto Submitted';
  startedAt?: string;
  joinedAt?: string;
  lastActiveAt?: string;
  submittedAt?: string;
  remainingSeconds: number;
  currentQuestionIndex: number;
  answers: Record<string, string | string[]>;
  markedForReview: string[];
  cameraPermission: 'pending' | 'granted' | 'denied' | 'unsupported';
  fullscreenActive: boolean;
  warningCount?: number;
  copyPasteAttempts?: number;
  behaviourScore?: number;
  codingLanguage?: CodingLanguage;
  codingCodeByLanguage?: Partial<Record<CodingLanguage, string>>;
  codingPassedCases?: number;
  codingTotalCases?: number;
  terminationReason?:
    | 'submitted'
    | 'timer_expired'
    | 'fullscreen_violations'
    | 'network_interrupted';
}

export interface AssessmentResult {
  id: string;
  attemptId: string;
  assessmentId: string;
  assessmentTitle: string;
  candidateId: string;
  studentId: string;
  score: number;
  maxScore: number;
  percentage: number;
  passed: boolean;
  qnaScore?: number;
  qnaMaxScore?: number;
  codingScore?: number;
  codingMaxScore?: number;
  behaviourScore?: number;
  behaviourMaxScore?: number;
  warningsCount?: number;
  joinedAt?: string;
  questionsAttempted?: number;
  totalQuestions?: number;
  terminationReason?: string;
  round: RecruitmentRound;
  evaluatedAt: string;
  isDemoResult: boolean;
  feedback: string;
}

export type RetestRequestStatus = 'Pending HR Review' | 'Approved & Mail Sent' | 'Declined';

export interface RetestRequest {
  id: string;
  candidateId: string;
  studentId: string;
  assessmentId: string;
  attemptId: string;
  studentName: string;
  studentEmail: string;
  applicationId: string;
  course: string;
  reasonCategory: 'Network Issue' | 'Accidental Exit' | 'Camera / Hardware Drop' | 'Other';
  studentNote: string;
  joinedAt: string;
  requestedAt: string;
  questionsAttempted: number;
  totalQuestions: number;
  qnaScore: number;
  qnaMaxScore: number;
  codingScore: number;
  codingMaxScore: number;
  behaviourScore: number;
  totalScore: number;
  maxScore: number;
  warningsCount: number;
  status: RetestRequestStatus;
  hrDecisionBy?: string;
  hrDecisionAt?: string;
  hrNote?: string;
  retestLink?: string;
}

export type EventCategory = 'Informational' | 'Warning' | 'Requires Human Review';
export type EventReviewStatus = 'Pending' | 'Reviewed' | 'Cleared';

export interface ActivityEvent {
  id: string;
  candidateId: string;
  studentId: string;
  campaignId?: string;
  assessmentId?: string;
  type: string;
  title: string;
  description: string;
  timestamp: string;
  actor: string;
  category: EventCategory;
  sourceType: 'browser_event' | 'demo_simulation' | 'user_action';
  reviewStatus: EventReviewStatus;
  adminRemarks?: string;
}

export type MonitoringStatus =
  | 'Not Started'
  | 'Camera Permission Pending'
  | 'Active'
  | 'Submitted'
  | 'Interrupted'
  | 'Requires Review';

export interface ProctoringEvent {
  id: string;
  candidateId: string;
  assessmentId: string;
  assessmentTitle: string;
  candidateName: string;
  applicationId: string;
  testStartTime: string;
  durationMinutes: number;
  cameraPermission: 'Pending' | 'Granted' | 'Denied' | 'Not Required';
  monitoringStatus: MonitoringStatus;
  alertCount: number;
  reviewStatus: EventReviewStatus;
  latestEventSummary: string;
}

export type InterviewStatus = 'Pending' | 'Scheduled' | 'Completed' | 'Rescheduled' | 'Cancelled';

export interface Interview {
  id: string;
  candidateId: string;
  candidateName: string;
  applicationId: string;
  domain: string;
  round: 'Technical Interview' | 'HR Interview';
  interviewerId: string;
  interviewerName: string;
  date: string;
  time: string;
  meetingLink: string;
  status: InterviewStatus;
  notes?: string;
}

export type EvaluationRecommendation =
  | 'Strongly Recommended'
  | 'Recommended'
  | 'On Hold'
  | 'Not Recommended';

export interface Evaluation {
  id: string;
  interviewId: string;
  candidateId: string;
  evaluatorId: string;
  evaluatorName: string;
  round: 'Technical Interview' | 'HR Interview';
  scores: {
    technicalKnowledge: number;
    problemSolving: number;
    communication: number;
    projectUnderstanding: number;
    domainKnowledge: number;
    confidenceClarity: number;
  };
  averageScore: number;
  remarks: string;
  recommendation: EvaluationRecommendation;
  submittedAt: string;
}

export interface EmailTemplate {
  id: string;
  key:
    | 'registration_confirmation'
    | 'assessment_invitation'
    | 'assessment_reminder'
    | 'assessment_submission'
    | 'round_2_selection'
    | 'rejection_notification'
    | 'interview_invitation'
    | 'retest_invitation'
    | 'final_selection'
    | 'onboarding';
  name: string;
  subject: string;
  body: string;
  updatedAt: string;
}

export type AutomationTrigger =
  | 'Student registered'
  | 'Application submitted'
  | 'Round 1 scheduled'
  | 'Assessment reminder time reached'
  | 'Test submitted'
  | 'Retest requested'
  | 'Retest approved'
  | 'Student marked selected'
  | 'Student marked rejected'
  | 'Student placed on hold'
  | 'Student selected for Round 2'
  | 'Interview scheduled'
  | 'Final selection approved';

export type AutomationAction =
  | 'Generate confirmation email preview'
  | 'Generate assessment invitation preview'
  | 'Generate reminder preview'
  | 'Generate Round 2 invitation preview'
  | 'Generate rejection notification preview'
  | 'Generate interview invitation preview'
  | 'Generate final selection preview';

export interface AutomationRule {
  id: string;
  name: string;
  trigger: AutomationTrigger;
  conditionDomain: string;
  conditionCampaignId: string;
  conditionRound: string;
  action: AutomationAction;
  templateId: string;
  enabled: boolean;
  lastTriggeredAt?: string;
}

export interface SmtpAccountPublic {
  id: string;
  label: string;
  email: string;
  host: string;
  port: number;
  secure: boolean;
  authUser: string;
  hasPasskey: boolean;
  isDefault: boolean;
  status: string;
  lastVerifiedAt?: string;
  createdAt: string;
}

export interface CommunicationLog {
  id: string;
  candidateId: string;
  candidateName: string;
  senderEmail?: string;
  recipientEmail: string;
  templateName: string;
  ruleName: string;
  trigger: AutomationTrigger;
  subject: string;
  bodyPreview: string;
  actionLink?: string;
  actionLabel?: string;
  status: string;
  createdAt: string;
  lastEditedAt?: string;
  deliveryError?: string;
}

export interface PlatformSettings {
  companyDisplayName: string;
  tagline: string;
  contactEmail: string;
  senderEmails?: string[];
  brandTheme: 'korlance-violet' | 'slate-neutral';
  defaultExamDuration: number;
  defaultCameraRequired: boolean;
  defaultFullscreenRequired: boolean;
  defaultInstructions: string;
  notifyOnSubmission: boolean;
  notifyOnProctoringAlert: boolean;
  sessionTimeoutMinutes: number;
  mfaPlaceholderEnabled: boolean;
  emailTransportMode?: 'smtp' | 'apps_script' | 'resend';
  appsScriptWebhookUrl?: string;
  resendFromEmail?: string;
  hasResendKey?: boolean;
  ephemeralRenderStorage?: boolean;
}

export interface PortalNotification {
  id: string;
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  targetRoute?: string;
  roles: UserRole[];
}

export interface PortalState {
  students: Student[];
  candidates: Candidate[];
  staffUsers: AdminUser[];
  campaigns: Campaign[];
  assessments: Assessment[];
  questions: AssessmentQuestion[];
  attempts: TestAttempt[];
  results: AssessmentResult[];
  activities: ActivityEvent[];
  proctoringRecords: ProctoringEvent[];
  interviews: Interview[];
  evaluations: Evaluation[];
  emailTemplates: EmailTemplate[];
  automationRules: AutomationRule[];
  communicationLogs: CommunicationLog[];
  courses: CourseConfig[];
  retestRequests: RetestRequest[];
  smtpAccounts?: SmtpAccountPublic[];
  schemaVersion?: number;
  settings: PlatformSettings;
  notifications: PortalNotification[];
  activeDemoStudentId: string;
}
