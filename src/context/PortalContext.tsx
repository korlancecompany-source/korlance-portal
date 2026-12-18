import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  ActivityEvent,
  Assessment,
  AssessmentQuestion,
  AssessmentResult,
  AutomationRule,
  Campaign,
  Candidate,
  CodingLanguage,
  CommunicationLog,
  EmailTemplate,
  Evaluation,
  EventReviewStatus,
  Interview,
  InterviewStatus,
  PlatformSettings,
  PortalState,
  RetestRequest,
  SelectionStatus,
  Student,
  TestAttempt,
  UserRole,
} from '@/types/portal';
import {
  ApiError,
  apiDelete,
  apiGet,
  apiPatch,
  apiPost,
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from '@/services/apiClient';
import { formatTime12, generateId } from '@/utils/format';

function mergeAttemptPatch(
  base: Partial<TestAttempt> | undefined,
  incoming: Partial<TestAttempt>
): Partial<TestAttempt> {
  const merged: Partial<TestAttempt> = { ...(base ?? {}), ...incoming };
  if (base?.answers || incoming.answers) {
    merged.answers = { ...(base?.answers ?? {}), ...(incoming.answers ?? {}) };
  }
  if (base?.codingCodeByLanguage || incoming.codingCodeByLanguage) {
    merged.codingCodeByLanguage = {
      ...(base?.codingCodeByLanguage ?? {}),
      ...(incoming.codingCodeByLanguage ?? {}),
    };
  }
  return merged;
}

export interface DemoSession {
  isAuthenticated: boolean;
  role: UserRole;
  userId: string;
  userName: string;
  userEmail: string;
  candidateId?: string;
}

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: 'success' | 'info' | 'warning' | 'error';
  actionLabel?: string;
  onAction?: () => void;
}

export interface ServerCodeExecutionReport {
  language: CodingLanguage;
  compiled: boolean;
  executionMode: 'native-python' | 'native-compiled' | 'judge0' | 'sandbox-fallback';
  diagnostic: string;
  stdout: string;
  passedCount: number;
  totalCount: number;
  results: Array<{
    testCaseId: string;
    name: string;
    input: string;
    expectedOutput: string;
    actualOutput: string;
    passed: boolean;
    isHidden: boolean;
    runtimeMs: number;
  }>;
}

const DEFAULT_SETTINGS: PlatformSettings = {
  companyDisplayName: 'KORLANCE',
  tagline: 'Build today. Lead tomorrow.',
  contactEmail: 'contact@korlance.in',
  senderEmails: ['hr@korlance.in'],
  brandTheme: 'korlance-violet',
  defaultExamDuration: 45,
  defaultCameraRequired: true,
  defaultFullscreenRequired: true,
  defaultInstructions:
    'Ensure a quiet workspace, grant mandatory camera access, and stay in locked full-screen mode throughout the examination.',
  notifyOnSubmission: true,
  notifyOnProctoringAlert: true,
  sessionTimeoutMinutes: 60,
  mfaPlaceholderEnabled: false,
};

const EMPTY_PORTAL_STATE: PortalState = {
  schemaVersion: 3,
  students: [],
  candidates: [],
  staffUsers: [],
  smtpAccounts: [],
  campaigns: [],
  assessments: [],
  questions: [],
  attempts: [],
  results: [],
  retestRequests: [],
  activities: [],
  proctoringRecords: [],
  interviews: [],
  evaluations: [],
  emailTemplates: [],
  automationRules: [],
  communicationLogs: [],
  courses: [],
  settings: DEFAULT_SETTINGS,
  notifications: [],
  activeDemoStudentId: '',
};

const UNAUTH_SESSION: DemoSession = {
  isAuthenticated: false,
  role: 'student',
  userId: '',
  userName: '',
  userEmail: '',
};

interface PortalContextValue {
  state: PortalState;
  session: DemoSession;
  authLoading: boolean;
  toasts: ToastItem[];
  latestGeneratedEmailLog: CommunicationLog | null;
  clearLatestEmailLog: () => void;
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;

  // Real Backend Auth & Student Invite Session
  loginWithCredentials: (email: string, password: string) => Promise<DemoSession>;
  activateStudentInvite: (
    candidateId: string,
    tokenParam?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  activateDirectStudentSession: (candidateOrStudentId: string, tokenParam?: string) => void;
  logoutDemo: () => void;
  refreshBootstrap: () => Promise<void>;

  // Admin Staff & SMTP Vault Management
  createStaffUser: (payload: {
    name: string;
    email: string;
    password: string;
    role: 'admin' | 'hr';
    title?: string;
    department?: string;
    location?: 'Hyderabad' | 'Bengaluru';
  }) => Promise<void>;
  updateStaffUser: (
    id: string,
    patch: {
      name?: string;
      role?: 'admin' | 'hr';
      status?: 'Active' | 'Inactive';
      title?: string;
      password?: string;
    }
  ) => Promise<void>;
  upsertSmtpAccount: (payload: {
    label: string;
    email: string;
    host: string;
    port: number;
    secure: boolean;
    authUser: string;
    passkey?: string;
    isDefault?: boolean;
  }) => Promise<void>;
  verifySmtpAccount: (id: string) => Promise<{ ok: boolean; message: string }>;
  sendTestSmtpMail: (
    id: string,
    to: string
  ) => Promise<{ dispatched: boolean; statusLabel: string; error?: string }>;
  deleteSmtpAccount: (id: string) => Promise<void>;
  saveMailGateway: (payload: {
    emailTransportMode: 'smtp' | 'apps_script' | 'resend';
    appsScriptWebhookUrl?: string;
    resendApiKey?: string;
    resendFromEmail?: string;
  }) => Promise<void>;
  testMailGateway: (
    to: string,
    senderEmail?: string
  ) => Promise<{ dispatched: boolean; statusLabel: string; error?: string }>;
  purgeAllStudents: () => Promise<void>;
  restoreDatabaseSnapshot: (snapshot: unknown) => Promise<void>;

  // Candidate & Student Actions
  addStudentCandidate: (payload: {
    student: Omit<Student, 'id' | 'profileCompletion' | 'registeredAt'>;
    campaignId: string;
  }) => void;
  updateStudentProfile: (studentId: string, patch: Partial<Student>) => void;
  updateCandidateStatus: (
    candidateId: string,
    newStatus: SelectionStatus,
    note?: string
  ) => CommunicationLog | null;
  bulkUpdateCandidateStatus: (candidateIds: string[], newStatus: SelectionStatus) => number;
  deleteCandidate: (candidateId: string, candidateName?: string) => Promise<void>;
  bulkDeleteCandidates: (candidateIds: string[]) => Promise<number>;
  setRound2Lock: (candidateId: string, unlocked: boolean) => void;
  addCandidateNote: (candidateId: string, note: string) => void;

  // Campaign Actions
  createCampaign: (campaign: Omit<Campaign, 'id' | 'createdAt'>) => Campaign;
  updateCampaignStatus: (campaignId: string, status: Campaign['status']) => void;

  // Assessment & Question Bank Actions
  createAssessment: (assessment: Omit<Assessment, 'id'>) => Assessment;
  updateAssessment: (assessment: Assessment) => void;
  saveQuestion: (
    question: Omit<AssessmentQuestion, 'id' | 'createdAt'> & { id?: string }
  ) => AssessmentQuestion;
  deleteQuestion: (questionId: string) => void;
  duplicateQuestion: (questionId: string) => AssessmentQuestion | null;

  // Student Exam, Code Compiler, Retest & Proctoring Actions
  startOrResumeAttempt: (
    assessmentId: string,
    candidateId: string,
    studentId: string
  ) => Promise<TestAttempt | null>;
  updateAttemptState: (attemptId: string, patch: Partial<TestAttempt>) => void;
  executeCodeOnServer: (payload: {
    attemptId?: string;
    questionId: string;
    language: CodingLanguage;
    code: string;
    customInput?: string;
  }) => Promise<ServerCodeExecutionReport>;
  submitTestAttempt: (
    attemptId: string,
    autoSubmitted?: boolean,
    reason?: TestAttempt['terminationReason']
  ) => Promise<AssessmentResult | null>;
  requestRetest: (payload: {
    attemptId: string;
    reasonCategory: RetestRequest['reasonCategory'];
    studentNote: string;
  }) => Promise<RetestRequest | null>;
  reviewRetestRequest: (payload: {
    requestId: string;
    approve: boolean;
    hrNote?: string;
  }) => void;

  // Course & Excel Bulk Automation Actions
  toggleCourseProgramming: (courseId: string) => void;
  upsertCourse: (payload: {
    id?: string;
    name: string;
    category: 'IT' | 'Non-IT';
    programmingEnabled: boolean;
    durationMinutes: number;
    active: boolean;
  }) => void;
  bulkImportStudentsAndSendRound1: (payload: {
    campaignId: string;
    sendRound1Mail: boolean;
    prepareOnly?: boolean;
    senderEmail?: string;
    senderPasskey?: string;
    rows: {
      fullName: string;
      email: string;
      phone?: string;
      college?: string;
      degree?: string;
      department?: string;
      academicYear?: string;
      graduationYear?: number;
      courseOrDomain: string;
    }[];
  }) => Promise<{
    importedCount: number;
    skippedDuplicates: number;
    dispatchedCount: number;
    draftCount: number;
    createdLogs: CommunicationLog[];
    createdCandidates: Candidate[];
  }>;
  bulkDispatchRound1Mails: (payload: {
    autoLogIds: string[];
    manualLogIds: string[];
    senderEmail?: string;
    senderPasskey?: string;
  }) => Promise<{
    sentCount: number;
    failedCount: number;
    manualCount: number;
    updatedLogs: CommunicationLog[];
  }>;
  recordBrowserActivityEvent: (payload: {
    candidateId: string;
    studentId: string;
    assessmentId: string;
    type: string;
    title: string;
    description: string;
    category: ActivityEvent['category'];
  }) => void;
  updateEventReviewStatus: (
    eventId: string,
    reviewStatus: EventReviewStatus,
    adminRemarks?: string
  ) => void;
  updateProctoringRecordReview: (recordId: string, reviewStatus: EventReviewStatus) => void;

  // Interview & Evaluation Actions
  scheduleInterview: (payload: Omit<Interview, 'id'>) => void;
  unlockRound2AndSchedule: (payload: {
    candidateId: string;
    round: 'HR Interview' | 'Technical Interview';
    interviewerId: string;
    date: string;
    time: string;
    notes?: string;
  }) => void;
  updateInterviewStatus: (interviewId: string, status: InterviewStatus) => void;
  submitEvaluation: (payload: Omit<Evaluation, 'id' | 'averageScore' | 'submittedAt'>) => void;

  // Email & Automation Actions
  updateEmailTemplate: (template: EmailTemplate) => void;
  updateCommunicationLog: (
    logId: string,
    patch: {
      senderEmail?: string;
      senderPasskey?: string;
      recipientEmail?: string;
      subject?: string;
      bodyPreview?: string;
      saveSenderToSettings?: boolean;
    }
  ) => Promise<void>;
  toggleAutomationRule: (ruleId: string) => void;
  createAutomationRule: (rule: Omit<AutomationRule, 'id'>) => void;
  generateManualEmailPreview: (candidateId: string, templateId: string) => void;
  shareAssessmentLink: (candidateId: string, assessmentId?: string) => void;
  shareInterviewLink: (candidateId: string, interviewId?: string) => void;

  // Settings & Notifications
  updateSettings: (patch: Partial<PlatformSettings>) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
}

const PortalContext = createContext<PortalContextValue | undefined>(undefined);

export const PortalProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PortalState>(EMPTY_PORTAL_STATE);
  const [session, setSession] = useState<DemoSession>(UNAUTH_SESSION);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [latestGeneratedEmailLog, setLatestGeneratedEmailLog] =
    useState<CommunicationLog | null>(null);

  const attemptSyncTimerRef = useRef<number | null>(null);
  const pendingAttemptPatchesRef = useRef<Record<string, Partial<TestAttempt>>>({});
  const stateRef = useRef(state);
  stateRef.current = state;

  const clearLatestEmailLog = useCallback(() => setLatestGeneratedEmailLog(null), []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast: Omit<ToastItem, 'id'>) => {
      const id = generateId('toast');
      setToasts((prev) => [...prev, { ...toast, id }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 5000);
    },
    [dismissToast]
  );

  const refreshBootstrap = useCallback(async () => {
    if (!getAuthToken()) return;
    const data = await apiGet<PortalState>('/auth/bootstrap');
    setState(data);
  }, []);

  useEffect(() => {
    let active = true;
    const init = async () => {
      const token = getAuthToken();
      if (!token) {
        if (active) setAuthLoading(false);
        return;
      }
      try {
        const [me, bootstrap] = await Promise.all([
          apiGet<DemoSession>('/auth/me'),
          apiGet<PortalState>('/auth/bootstrap'),
        ]);
        if (active) {
          setSession(me);
          setState(bootstrap);
        }
      } catch {
        clearAuthToken();
        if (active) {
          setSession(UNAUTH_SESSION);
          setState(EMPTY_PORTAL_STATE);
        }
      } finally {
        if (active) setAuthLoading(false);
      }
    };
    void init();
    return () => {
      active = false;
    };
  }, []);

  const loginWithCredentials = useCallback(
    async (email: string, password: string) => {
      const res = await apiPost<{ token: string; user: DemoSession }>('/auth/login', {
        email,
        password,
      });
      setAuthToken(res.token);
      setSession(res.user);
      const bootstrap = await apiGet<PortalState>('/auth/bootstrap');
      setState(bootstrap);
      pushToast({
        title: `Signed in as ${res.user.userName}`,
        description: `${res.user.role.toUpperCase()} Portal session initialized`,
        variant: 'success',
      });
      return res.user;
    },
    [pushToast]
  );

  const activateStudentInvite = useCallback(
    async (candidateId: string, tokenParam?: string): Promise<{ ok: boolean; error?: string }> => {
      try {
        const res = await apiPost<{ token: string; user: DemoSession }>('/auth/student-invite', {
          candidateId,
          token: tokenParam || '',
        });
        setAuthToken(res.token);
        setSession(res.user);
        const bootstrap = await apiGet<PortalState>('/auth/bootstrap');
        setState(bootstrap);
        return { ok: true };
      } catch (err) {
        return {
          ok: false,
          error: err instanceof ApiError ? err.message : 'Unable to validate student invite link.',
        };
      }
    },
    []
  );

  const activateDirectStudentSession = useCallback(
    (candidateOrStudentId: string, tokenParam?: string) => {
      void activateStudentInvite(candidateOrStudentId, tokenParam);
    },
    [activateStudentInvite]
  );

  const logoutDemo = useCallback(() => {
    clearAuthToken();
    setSession(UNAUTH_SESSION);
    setState(EMPTY_PORTAL_STATE);
    setLatestGeneratedEmailLog(null);
  }, []);

  // Admin Staff Management & SMTP Vault
  const createStaffUser = useCallback(
    async (payload: {
      name: string;
      email: string;
      password: string;
      role: 'admin' | 'hr';
      title?: string;
      department?: string;
      location?: 'Hyderabad' | 'Bengaluru';
    }) => {
      await apiPost('/admin/staff', payload);
      await refreshBootstrap();
      pushToast({
        title: 'Staff Login Created',
        description: `${payload.email} (${payload.role.toUpperCase()}) can now log in.`,
        variant: 'success',
      });
    },
    [pushToast, refreshBootstrap]
  );

  const updateStaffUser = useCallback(
    async (
      id: string,
      patch: {
        name?: string;
        role?: 'admin' | 'hr';
        status?: 'Active' | 'Inactive';
        title?: string;
        password?: string;
      }
    ) => {
      await apiPatch(`/admin/staff/${id}`, patch);
      await refreshBootstrap();
      pushToast({
        title: 'Staff Credentials Updated',
        variant: 'success',
      });
    },
    [pushToast, refreshBootstrap]
  );

  const upsertSmtpAccount = useCallback(
    async (payload: {
      label: string;
      email: string;
      host: string;
      port: number;
      secure: boolean;
      authUser: string;
      passkey?: string;
      isDefault?: boolean;
    }) => {
      await apiPost('/smtp', payload);
      await refreshBootstrap();
      pushToast({
        title: 'Company Sender Mail & Passkey Saved',
        description: `${payload.email} stored encrypted in KORLANCE SMTP Vault.`,
        variant: 'success',
      });
    },
    [pushToast, refreshBootstrap]
  );

  const verifySmtpAccount = useCallback(
    async (id: string) => {
      const res = await apiPost<{ ok: boolean; message: string }>(`/smtp/${id}/verify`, {});
      await refreshBootstrap();
      pushToast({
        title: res.ok ? 'SMTP Connection Verified' : 'SMTP Verification Needs Attention',
        description: res.message,
        variant: res.ok ? 'success' : 'warning',
      });
      return res;
    },
    [pushToast, refreshBootstrap]
  );

  const sendTestSmtpMail = useCallback(
    async (id: string, to: string) => {
      const res = await apiPost<{ dispatched: boolean; statusLabel: string; error?: string }>(
        `/smtp/${id}/test-send`,
        { to }
      );
      pushToast({
        title: res.dispatched ? 'Test Email Sent Live' : 'Test Email Could Not Send',
        description: res.dispatched ? `Delivered to ${to}` : res.error || res.statusLabel,
        variant: res.dispatched ? 'success' : 'error',
      });
      return res;
    },
    [pushToast]
  );

  const deleteSmtpAccount = useCallback(
    async (id: string) => {
      await apiDelete(`/smtp/${id}`);
      await refreshBootstrap();
      pushToast({ title: 'Sender Mail ID removed', variant: 'info' });
    },
    [pushToast, refreshBootstrap]
  );

  const saveMailGateway = useCallback(
    async (payload: {
      emailTransportMode: 'smtp' | 'apps_script' | 'resend';
      appsScriptWebhookUrl?: string;
      resendApiKey?: string;
      resendFromEmail?: string;
    }) => {
      await apiPost('/mail-gateway', payload);
      await refreshBootstrap();
      pushToast({
        title: `Email Gateway Saved (${payload.emailTransportMode.toUpperCase()})`,
        variant: 'success',
      });
    },
    [pushToast, refreshBootstrap]
  );

  const testMailGateway = useCallback(
    async (to: string, senderEmail?: string) => {
      const res = await apiPost<{ dispatched: boolean; statusLabel: string; error?: string }>(
        '/mail-gateway/test',
        { to, senderEmail }
      );
      pushToast({
        title: res.dispatched ? 'Gateway Test Email Sent!' : 'Gateway Test Failed',
        description: res.dispatched
          ? `Delivered to ${to} (${res.statusLabel})`
          : res.error || res.statusLabel,
        variant: res.dispatched ? 'success' : 'error',
      });
      return res;
    },
    [pushToast]
  );

  const purgeAllStudents = useCallback(async () => {
    await apiPost('/admin/students/purge-demo', {});
    await refreshBootstrap();
    pushToast({
      title: 'All Old/Demo Student Records Purged',
      description: 'Database now starts clean with 0 students.',
      variant: 'success',
    });
  }, [pushToast, refreshBootstrap]);

  const restoreDatabaseSnapshot = useCallback(
    async (snapshot: unknown) => {
      try {
        const res = await apiPost<{
          ok: boolean;
          restored: {
            students: number;
            candidates: number;
            interviews: number;
            evaluations: number;
          };
        }>('/admin/backup/restore', { snapshot });
        await refreshBootstrap();
        pushToast({
          title: 'Database Snapshot Restored',
          description: `Restored ${res.restored.students} student(s), ${res.restored.interviews} interview(s), and ${res.restored.evaluations} scorecard(s).`,
          variant: 'success',
        });
      } catch (err) {
        pushToast({
          title: 'Snapshot Restore Failed',
          description: err instanceof Error ? err.message : 'Invalid snapshot JSON file.',
          variant: 'error',
        });
        throw err;
      }
    },
    [pushToast, refreshBootstrap]
  );

  // Candidate & Student Actions
  const addStudentCandidate = useCallback(
    (payload: {
      student: Omit<Student, 'id' | 'profileCompletion' | 'registeredAt'>;
      campaignId: string;
    }) => {
      void apiPost('/candidates', {
        ...payload.student,
        domain: payload.student.interestedDomain,
        campaignId: payload.campaignId,
        originUrl: window.location.origin,
      })
        .then(async () => {
          await refreshBootstrap();
          pushToast({
            title: 'Candidate Registered',
            description: `${payload.student.fullName} added to database.`,
            variant: 'success',
          });
        })
        .catch((err) =>
          pushToast({
            title: 'Failed to add candidate',
            description: err instanceof Error ? err.message : 'Error',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const updateStudentProfile = useCallback(
    (studentId: string, patch: Partial<Student>) => {
      setState((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentId ? { ...s, ...patch, profileCompletion: 100 } : s
        ),
      }));
      void apiPatch(`/students/${studentId}/profile`, patch)
        .then(() => refreshBootstrap())
        .then(() =>
          pushToast({
            title: 'Profile Updated',
            variant: 'success',
          })
        )
        .catch((err) => {
          void refreshBootstrap();
          pushToast({
            title: 'Profile Update Failed',
            description: err instanceof Error ? err.message : 'Unable to save profile.',
            variant: 'error',
          });
        });
    },
    [pushToast, refreshBootstrap]
  );

  const updateCandidateStatus = useCallback(
    (candidateId: string, newStatus: SelectionStatus): CommunicationLog | null => {
      void apiPost<{ candidate: Candidate; communication: CommunicationLog | null }>(
        `/candidates/${candidateId}/status`,
        {
          status: newStatus,
          originUrl: window.location.origin,
        }
      )
        .then(async (res) => {
          await refreshBootstrap();
          if (res.communication) {
            setLatestGeneratedEmailLog(res.communication);
          }
          pushToast({
            title: `Status Updated -> ${newStatus}`,
            description: res.communication
              ? `${res.communication.status} (${res.communication.recipientEmail})`
              : undefined,
            variant: 'success',
          });
        })
        .catch((err) =>
          pushToast({
            title: 'Status update failed',
            description: err instanceof Error ? err.message : 'Error',
            variant: 'error',
          })
        );
      return null;
    },
    [pushToast, refreshBootstrap]
  );

  const bulkUpdateCandidateStatus = useCallback(
    (candidateIds: string[], newStatus: SelectionStatus): number => {
      if (candidateIds.length === 0) return 0;
      void apiPost('/candidates/bulk-status', { ids: candidateIds, status: newStatus })
        .then(async () => {
          await refreshBootstrap();
          pushToast({
            title: `${candidateIds.length} Candidates Updated -> ${newStatus}`,
            variant: 'success',
          });
        })
        .catch((err) =>
          pushToast({
            title: 'Bulk Status Update Failed',
            description: err instanceof Error ? err.message : 'Unable to update selected candidates.',
            variant: 'error',
          })
        );
      return candidateIds.length;
    },
    [pushToast, refreshBootstrap]
  );

  const deleteCandidate = useCallback(
    async (candidateId: string, candidateName?: string): Promise<void> => {
      try {
        await apiDelete(`/candidates/${candidateId}`);
        await refreshBootstrap();
        pushToast({
          title: 'Student Record Deleted',
          description: candidateName
            ? `${candidateName} and associated logs were permanently removed.`
            : 'Candidate and associated records were permanently removed.',
          variant: 'success',
        });
      } catch (err) {
        pushToast({
          title: 'Delete Failed',
          description: err instanceof Error ? err.message : 'Unable to delete candidate record.',
          variant: 'error',
        });
        throw err;
      }
    },
    [pushToast, refreshBootstrap]
  );

  const bulkDeleteCandidates = useCallback(
    async (candidateIds: string[]): Promise<number> => {
      if (candidateIds.length === 0) return 0;
      try {
        const res = await apiPost<{ ok: boolean; deletedCount: number }>('/candidates/bulk-delete', {
          ids: candidateIds,
        });
        await refreshBootstrap();
        const deleted = res.deletedCount ?? candidateIds.length;
        pushToast({
          title: `${deleted} Student${deleted === 1 ? '' : 's'} Deleted`,
          description: 'Selected student records, scores, and interviews were permanently deleted.',
          variant: 'success',
        });
        return deleted;
      } catch (err) {
        pushToast({
          title: 'Bulk Delete Failed',
          description: err instanceof Error ? err.message : 'Unable to delete selected candidates.',
          variant: 'error',
        });
        throw err;
      }
    },
    [pushToast, refreshBootstrap]
  );

  const setRound2Lock = useCallback(
    (candidateId: string, unlocked: boolean) => {
      const targetStatus: SelectionStatus = unlocked ? 'Selected for Round 2' : 'On Hold';
      void updateCandidateStatus(candidateId, targetStatus);
    },
    [updateCandidateStatus]
  );

  const addCandidateNote = useCallback(
    (candidateId: string, note: string) => {
      if (!note.trim()) return;
      void apiPost(`/candidates/${candidateId}/notes`, { note })
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: 'HR Evaluation Note Saved', variant: 'info' }))
        .catch((err) =>
          pushToast({
            title: 'Note Save Failed',
            description: err instanceof Error ? err.message : 'Unable to save note.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  // Campaigns
  const createCampaign = useCallback(
    (campaign: Omit<Campaign, 'id' | 'createdAt'>): Campaign => {
      const temp: Campaign = {
        ...campaign,
        id: generateId('cmp'),
        createdAt: new Date().toISOString(),
      };
      void apiPost('/campaigns', campaign)
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: 'Campaign Created', variant: 'success' }))
        .catch((err) =>
          pushToast({
            title: 'Campaign Save Failed',
            description: err instanceof Error ? err.message : 'Unable to create campaign.',
            variant: 'error',
          })
        );
      return temp;
    },
    [pushToast, refreshBootstrap]
  );

  const updateCampaignStatus = useCallback(
    (campaignId: string, status: Campaign['status']) => {
      void apiPatch(`/campaigns/${campaignId}/status`, { status })
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: `Campaign Status -> ${status}`, variant: 'info' }))
        .catch((err) =>
          pushToast({
            title: 'Campaign Status Update Failed',
            description: err instanceof Error ? err.message : 'Unable to update campaign.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  // Assessments & Question Bank
  const createAssessment = useCallback(
    (assessment: Omit<Assessment, 'id'>): Assessment => {
      const temp: Assessment = { ...assessment, id: generateId('asm') };
      void apiPost('/assessments', assessment)
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: 'Assessment Saved', variant: 'success' }))
        .catch((err) =>
          pushToast({
            title: 'Assessment Save Failed',
            description: err instanceof Error ? err.message : 'Unable to create assessment.',
            variant: 'error',
          })
        );
      return temp;
    },
    [pushToast, refreshBootstrap]
  );

  const updateAssessment = useCallback(
    (assessment: Assessment) => {
      void apiPatch(`/assessments/${assessment.id}`, assessment)
        .then(() => refreshBootstrap())
        .then(() =>
          pushToast({
            title: `Assessment Updated -> ${assessment.status}`,
            description: assessment.title,
            variant: 'success',
          })
        )
        .catch((err) =>
          pushToast({
            title: 'Assessment Update Failed',
            description: err instanceof Error ? err.message : 'Unable to save assessment changes.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const saveQuestion = useCallback(
    (
      question: Omit<AssessmentQuestion, 'id' | 'createdAt'> & { id?: string }
    ): AssessmentQuestion => {
      const temp: AssessmentQuestion = {
        ...question,
        id: question.id || generateId('q'),
        createdAt: new Date().toISOString(),
      };
      void apiPost('/questions/upsert', question)
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: 'Question Bank Updated', variant: 'success' }))
        .catch((err) =>
          pushToast({
            title: 'Question Save Failed',
            description: err instanceof Error ? err.message : 'Unable to save question.',
            variant: 'error',
          })
        );
      return temp;
    },
    [pushToast, refreshBootstrap]
  );

  const deleteQuestion = useCallback(
    (questionId: string) => {
      void apiDelete(`/questions/${questionId}`)
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: 'Question Deleted', variant: 'info' }))
        .catch((err) =>
          pushToast({
            title: 'Question Delete Failed',
            description: err instanceof Error ? err.message : 'Unable to delete question.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const duplicateQuestion = useCallback(
    (questionId: string): AssessmentQuestion | null => {
      void apiPost(`/questions/${questionId}/duplicate`, {})
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: 'Question Duplicated', variant: 'success' }))
        .catch((err) =>
          pushToast({
            title: 'Question Duplicate Failed',
            description: err instanceof Error ? err.message : 'Unable to duplicate question.',
            variant: 'error',
          })
        );
      return null;
    },
    [pushToast, refreshBootstrap]
  );

  // Student Exam & Code Compiler Actions
  const startOrResumeAttempt = useCallback(
    async (assessmentId: string, candidateId: string, studentId: string): Promise<TestAttempt | null> => {
      try {
        const res = await apiPost<{
          attempt: TestAttempt;
          candidate: Candidate;
          assessment?: Assessment;
          questions?: AssessmentQuestion[];
        }>('/attempts/start', {
          assessmentId,
          candidateId,
          studentId,
        });
        setState((prev) => {
          const exists = prev.attempts.some((a) => a.id === res.attempt.id);
          const nextAssessments = res.assessment
            ? prev.assessments.some((a) => a.id === res.assessment!.id)
              ? prev.assessments.map((a) => (a.id === res.assessment!.id ? res.assessment! : a))
              : [res.assessment, ...prev.assessments]
            : prev.assessments;
          const qMap = new Map(prev.questions.map((q) => [q.id, q]));
          for (const q of res.questions ?? []) {
            qMap.set(q.id, q);
          }
          return {
            ...prev,
            assessments: nextAssessments,
            questions: Array.from(qMap.values()),
            attempts: exists
              ? prev.attempts.map((a) => (a.id === res.attempt.id ? res.attempt : a))
              : [res.attempt, ...prev.attempts],
            candidates: prev.candidates.map((c) => (c.id === res.candidate.id ? res.candidate : c)),
          };
        });
        return res.attempt;
      } catch (err) {
        pushToast({
          title: 'Unable to start exam session',
          description: err instanceof Error ? err.message : 'Error',
          variant: 'error',
        });
        return null;
      }
    },
    [pushToast]
  );

  const flushAttemptSync = useCallback(
    async (attemptId: string) => {
      if (attemptSyncTimerRef.current) {
        window.clearTimeout(attemptSyncTimerRef.current);
        attemptSyncTimerRef.current = null;
      }
      const pending = pendingAttemptPatchesRef.current[attemptId];
      if (!pending) return;
      delete pendingAttemptPatchesRef.current[attemptId];

      try {
        const res = await apiPatch<{
          attempt?: TestAttempt;
          expired?: boolean;
          result?: AssessmentResult | null;
          candidate?: Candidate;
        }>(`/attempts/${attemptId}`, pending);
        if (res.expired) {
          await refreshBootstrap();
          return;
        }
        if (res.attempt) {
          setState((prev) => ({
            ...prev,
            attempts: prev.attempts.map((a) =>
              a.id === attemptId
                ? {
                    ...a,
                    remainingSeconds: res.attempt!.remainingSeconds,
                    warningCount: Math.max(a.warningCount ?? 0, res.attempt!.warningCount ?? 0),
                    behaviourScore: res.attempt!.behaviourScore,
                  }
                : a
            ),
          }));
        }
      } catch {
        pendingAttemptPatchesRef.current[attemptId] = mergeAttemptPatch(
          pending,
          pendingAttemptPatchesRef.current[attemptId] ?? {}
        );
        attemptSyncTimerRef.current = window.setTimeout(() => {
          void flushAttemptSync(attemptId);
        }, 1500);
      }
    },
    [refreshBootstrap]
  );

  const updateAttemptState = useCallback(
    (attemptId: string, patch: Partial<TestAttempt>) => {
      setState((prev) => ({
        ...prev,
        attempts: prev.attempts.map((a) =>
          a.id === attemptId ? { ...a, ...mergeAttemptPatch(a, patch) } : a
        ),
      }));
      pendingAttemptPatchesRef.current[attemptId] = mergeAttemptPatch(
        pendingAttemptPatchesRef.current[attemptId],
        patch
      );
      if (attemptSyncTimerRef.current) {
        window.clearTimeout(attemptSyncTimerRef.current);
      }
      attemptSyncTimerRef.current = window.setTimeout(() => {
        void flushAttemptSync(attemptId);
      }, 350);
    },
    [flushAttemptSync]
  );

  const executeCodeOnServer = useCallback(
    async (payload: {
      attemptId?: string;
      questionId: string;
      language: CodingLanguage;
      code: string;
      customInput?: string;
    }): Promise<ServerCodeExecutionReport> => {
      const report = await apiPost<ServerCodeExecutionReport>('/code/execute', payload);
      if (payload.attemptId) {
        setState((prev) => ({
          ...prev,
          attempts: prev.attempts.map((a) =>
            a.id === payload.attemptId
              ? {
                  ...a,
                  codingLanguage: payload.language,
                  codingPassedCases: report.passedCount,
                  codingTotalCases: report.totalCount,
                }
              : a
          ),
        }));
      }
      return report;
    },
    []
  );

  const submitTestAttempt = useCallback(
    async (
      attemptId: string,
      autoSubmitted = false,
      reason?: TestAttempt['terminationReason']
    ): Promise<AssessmentResult | null> => {
      if (attemptSyncTimerRef.current) {
        window.clearTimeout(attemptSyncTimerRef.current);
        attemptSyncTimerRef.current = null;
      }
      const currentAttempt = stateRef.current.attempts.find((a) => a.id === attemptId);
      const pending = pendingAttemptPatchesRef.current[attemptId];
      delete pendingAttemptPatchesRef.current[attemptId];
      const mergedAnswers = {
        ...(currentAttempt?.answers ?? {}),
        ...(pending?.answers ?? {}),
      };
      try {
        const res = await apiPost<{
          attempt: TestAttempt;
          result: AssessmentResult | null;
          candidate: Candidate;
        }>(`/attempts/${attemptId}/submit`, {
          autoSubmitted,
          terminationReason: reason,
          answers: mergedAnswers,
        });
        await refreshBootstrap();
        pushToast({
          title: autoSubmitted
            ? 'Assessment Auto-Submitted'
            : 'Assessment Submitted Successfully',
          description:
            session.role === 'student'
              ? 'Submitted securely. Your marks remain confidential for HR evaluation.'
              : 'Graded and saved in SQLite database.',
          variant: autoSubmitted ? 'warning' : 'success',
        });
        return res.result;
      } catch (err) {
        pushToast({
          title: 'Submission Failed',
          description: err instanceof Error ? err.message : 'Network error',
          variant: 'error',
        });
        return null;
      }
    },
    [pushToast, refreshBootstrap, session.role]
  );

  const requestRetest = useCallback(
    async (payload: {
      attemptId: string;
      reasonCategory: RetestRequest['reasonCategory'];
      studentNote: string;
    }): Promise<RetestRequest | null> => {
      const att = state.attempts.find((a) => a.id === payload.attemptId);
      const res = await apiPost<{ retestRequest: RetestRequest }>('/retest-requests', {
        ...payload,
        candidateId: att?.candidateId,
        studentId: att?.studentId,
        assessmentId: att?.assessmentId,
      });
      await refreshBootstrap();
      pushToast({
        title: 'Retest Request Sent to HR',
        description: 'HR can inspect your exact session time and approve a fresh retest link.',
        variant: 'info',
      });
      return res.retestRequest;
    },
    [pushToast, refreshBootstrap, state.attempts]
  );

  const reviewRetestRequest = useCallback(
    (payload: { requestId: string; approve: boolean; hrNote?: string }) => {
      void apiPost<{
        retestRequest: RetestRequest;
        log: CommunicationLog | null;
        mailOutcome: { dispatched: boolean; statusLabel: string } | null;
      }>(`/retest-requests/${payload.requestId}/review`, {
        decision: payload.approve ? 'Approved' : 'Rejected',
        hrNote: payload.hrNote,
        originUrl: window.location.origin,
      })
        .then(async (res) => {
          await refreshBootstrap();
          if (res.log) setLatestGeneratedEmailLog(res.log);
          pushToast({
            title: payload.approve
              ? 'Retest Permission Granted & Mail Processed'
              : 'Retest Request Rejected',
            description: res.mailOutcome?.statusLabel,
            variant: payload.approve ? 'success' : 'info',
          });
        })
        .catch((err) =>
          pushToast({
            title: 'Retest Review Failed',
            description: err instanceof Error ? err.message : 'Unable to review retest request.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  // Courses & Excel Bulk Import
  const toggleCourseProgramming = useCallback(
    (courseId: string) => {
      void apiPost(`/courses/${courseId}/toggle-programming`, {})
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: 'Course Test Mode Toggled', variant: 'success' }))
        .catch((err) =>
          pushToast({
            title: 'Toggle Failed',
            description: err instanceof Error ? err.message : 'Unable to update course mode.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const upsertCourse = useCallback(
    (payload: {
      id?: string;
      name: string;
      category: 'IT' | 'Non-IT';
      programmingEnabled: boolean;
      durationMinutes: number;
      active: boolean;
    }) => {
      void apiPost('/courses/upsert', payload)
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: `Course Saved (${payload.name})`, variant: 'success' }))
        .catch((err) =>
          pushToast({
            title: 'Course Save Failed',
            description: err instanceof Error ? err.message : 'Unable to save course.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const bulkImportStudentsAndSendRound1 = useCallback(
    async (payload: {
      campaignId: string;
      sendRound1Mail: boolean;
      prepareOnly?: boolean;
      senderEmail?: string;
      senderPasskey?: string;
      rows: {
        fullName: string;
        email: string;
        phone?: string;
        college?: string;
        degree?: string;
        department?: string;
        academicYear?: string;
        graduationYear?: number;
        courseOrDomain: string;
      }[];
    }) => {
      const res = await apiPost<{
        createdCount: number;
        updatedCount: number;
        dispatchedCount: number;
        draftCount: number;
        imported: Array<{ student: Student; candidate: Candidate }>;
        logs: CommunicationLog[];
      }>('/candidates/bulk-import', {
        rows: payload.rows.map((r) => ({
          ...r,
          domain: r.courseOrDomain,
        })),
        sendRound1Now: payload.sendRound1Mail,
        prepareOnly: payload.prepareOnly,
        senderEmail: payload.senderEmail,
        senderPasskey: payload.senderPasskey,
        originUrl: window.location.origin,
      });

      await refreshBootstrap();

      pushToast({
        title: `Imported ${res.imported.length} Student${res.imported.length === 1 ? '' : 's'}`,
        description: payload.prepareOnly
          ? `${res.logs.length} Round 1 link(s) queued — choose Auto or Manual per student and click Send All.`
          : res.dispatchedCount > 0
            ? `${res.dispatchedCount} invitation email(s) sent live.`
            : `${res.draftCount} invite link(s) generated cleanly.`,
        variant: 'success',
      });

      return {
        importedCount: res.imported.length,
        skippedDuplicates: 0,
        dispatchedCount: res.dispatchedCount,
        draftCount: res.draftCount,
        createdLogs: res.logs,
        createdCandidates: res.imported.map((item) => item.candidate),
      };
    },
    [pushToast, refreshBootstrap]
  );

  const bulkDispatchRound1Mails = useCallback(
    async (payload: {
      autoLogIds: string[];
      manualLogIds: string[];
      senderEmail?: string;
      senderPasskey?: string;
    }) => {
      const res = await apiPost<{
        ok: boolean;
        sentCount: number;
        failedCount: number;
        manualCount: number;
        updatedLogs: CommunicationLog[];
      }>('/communications/bulk-dispatch', payload);

      await refreshBootstrap();

      const parts: string[] = [];
      if (res.sentCount > 0) parts.push(`${res.sentCount} sent automatically`);
      if (res.failedCount > 0) parts.push(`${res.failedCount} Auto failed (check SMTP passkey or switch to Manual)`);
      if (res.manualCount > 0) parts.push(`${res.manualCount} opened as browser draft`);

      pushToast({
        title:
          res.failedCount > 0 && res.sentCount === 0 && res.manualCount === 0
            ? 'Automatic Dispatch Needs Mail Gateway / Passkey'
            : 'Send All Completed',
        description: parts.join(' · ') || 'No mails dispatched.',
        variant: res.failedCount > 0 && res.sentCount === 0 ? 'warning' : 'success',
      });

      return {
        sentCount: res.sentCount,
        failedCount: res.failedCount,
        manualCount: res.manualCount,
        updatedLogs: res.updatedLogs,
      };
    },
    [pushToast, refreshBootstrap]
  );

  // Activity & Proctoring
  const recordBrowserActivityEvent = useCallback(
    (payload: {
      candidateId: string;
      studentId: string;
      assessmentId: string;
      type: string;
      title: string;
      description: string;
      category: ActivityEvent['category'];
    }) => {
      void apiPost('/activities/browser', payload)
        .then(() => {
          if (session.role !== 'student') void refreshBootstrap();
        })
        .catch(() => {});
    },
    [refreshBootstrap, session.role]
  );

  const updateEventReviewStatus = useCallback(
    (eventId: string, reviewStatus: EventReviewStatus, adminRemarks?: string) => {
      void apiPatch(`/activities/${eventId}/review`, { reviewStatus, adminRemarks })
        .then(() => refreshBootstrap())
        .catch(() => {});
    },
    [refreshBootstrap]
  );

  const updateProctoringRecordReview = useCallback(
    (recordId: string, reviewStatus: EventReviewStatus) => {
      void apiPatch(`/proctoring/${recordId}/review`, { reviewStatus })
        .then(() => refreshBootstrap())
        .catch(() => {});
    },
    [refreshBootstrap]
  );

  // Interviews & Evaluations
  const scheduleInterview = useCallback(
    (payload: Omit<Interview, 'id'>) => {
      void apiPost<{ log?: CommunicationLog }>('/interviews', {
        ...payload,
        originUrl: window.location.origin,
      })
        .then(async (res) => {
          await refreshBootstrap();
          if (res.log) setLatestGeneratedEmailLog(res.log);
          pushToast({
            title: `Interview Scheduled (${formatTime12(payload.time)})`,
            variant: 'success',
          });
        })
        .catch((err) =>
          pushToast({
            title: 'Schedule Interview Failed',
            description: err instanceof Error ? err.message : 'Unable to schedule interview.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const unlockRound2AndSchedule = useCallback(
    (payload: {
      candidateId: string;
      round: 'HR Interview' | 'Technical Interview';
      interviewerId: string;
      date: string;
      time: string;
      notes?: string;
    }) => {
      const interviewer = state.staffUsers.find((u) => u.id === payload.interviewerId);
      void apiPost<{ log: CommunicationLog; mailOutcome: { statusLabel: string } }>(
        `/candidates/${payload.candidateId}/unlock-round2`,
        {
          ...payload,
          interviewerName: interviewer?.name || 'KORLANCE HR Panel',
          originUrl: window.location.origin,
        }
      )
        .then(async (res) => {
          await refreshBootstrap();
          setLatestGeneratedEmailLog(res.log);
          pushToast({
            title: `Round 2 Unlocked & Scheduled (${formatTime12(payload.time)})`,
            description: res.mailOutcome?.statusLabel,
            variant: 'success',
          });
        })
        .catch((err) =>
          pushToast({
            title: 'Round 2 scheduling failed',
            description: err instanceof Error ? err.message : 'Error',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap, state.staffUsers]
  );

  const updateInterviewStatus = useCallback(
    (interviewId: string, status: InterviewStatus) => {
      void apiPatch(`/interviews/${interviewId}/status`, { status })
        .then(() => refreshBootstrap())
        .catch((err) =>
          pushToast({
            title: 'Interview Status Update Failed',
            description: err instanceof Error ? err.message : 'Error',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const submitEvaluation = useCallback(
    (payload: Omit<Evaluation, 'id' | 'averageScore' | 'submittedAt'>) => {
      void apiPost('/evaluations', payload)
        .then(async () => {
          await refreshBootstrap();
          pushToast({
            title: 'Evaluation Scorecard Saved & Interview Completed',
            description: 'Student details and ratings are updated across HR & Admin views.',
            variant: 'success',
          });
        })
        .catch((err) =>
          pushToast({
            title: 'Failed to Save Evaluation Scorecard',
            description: err instanceof Error ? err.message : 'Unable to save scorecard.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  // Communications & Templates
  const updateEmailTemplate = useCallback(
    (template: EmailTemplate) => {
      void apiPatch(`/templates/${template.id}`, template)
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: 'Email Template Saved', variant: 'success' }))
        .catch((err) =>
          pushToast({
            title: 'Template Save Failed',
            description: err instanceof Error ? err.message : 'Unable to save template.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const updateCommunicationLog = useCallback(
    async (
      logId: string,
      patch: {
        senderEmail?: string;
        senderPasskey?: string;
        recipientEmail?: string;
        subject?: string;
        bodyPreview?: string;
        saveSenderToSettings?: boolean;
      }
    ) => {
      const res = await apiPatch<{
        log: CommunicationLog;
        mailOutcome: { dispatched: boolean; statusLabel: string; error?: string } | null;
      }>(`/communications/${logId}`, {
        ...patch,
        dispatchNow: true,
      });
      await refreshBootstrap();
      setLatestGeneratedEmailLog(res.log);
      pushToast({
        title: res.mailOutcome?.dispatched
          ? `Sent Live via ${res.log.senderEmail}`
          : 'Mail Saved (Passkey Required for Live Send)',
        description: res.mailOutcome?.dispatched
          ? `Delivered to ${res.log.recipientEmail}`
          : res.mailOutcome?.error || res.mailOutcome?.statusLabel,
        variant: res.mailOutcome?.dispatched ? 'success' : 'warning',
      });
    },
    [pushToast, refreshBootstrap]
  );

  const toggleAutomationRule = useCallback(
    (ruleId: string) => {
      void apiPost(`/rules/${ruleId}/toggle`, {})
        .then(() => refreshBootstrap())
        .catch((err) =>
          pushToast({
            title: 'Rule Toggle Failed',
            description: err instanceof Error ? err.message : 'Unable to toggle rule.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const createAutomationRule = useCallback(
    (rule: Omit<AutomationRule, 'id'>) => {
      void apiPost('/rules', rule)
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: 'Automation Rule Created', variant: 'success' }))
        .catch((err) =>
          pushToast({
            title: 'Rule Save Failed',
            description: err instanceof Error ? err.message : 'Unable to create rule.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const shareAssessmentLink = useCallback(
    (candidateId: string, assessmentId?: string) => {
      void apiPost<{
        link: string;
        fullUrl: string;
        log: CommunicationLog;
        mailOutcome: { dispatched: boolean; statusLabel: string };
      }>(`/candidates/${candidateId}/share-assessment`, {
        assessmentId,
        originUrl: window.location.origin,
      })
        .then(async (res) => {
          await refreshBootstrap();
          setLatestGeneratedEmailLog(res.log);
          pushToast({
            title: res.mailOutcome?.dispatched
              ? 'Round 1 Assessment Link Sent via SMTP'
              : 'Round 1 Assessment Link Generated',
            description: res.link,
            variant: 'success',
          });
        })
        .catch((err) =>
          pushToast({
            title: 'Failed to Share Assessment Link',
            description: err instanceof Error ? err.message : 'Unable to generate link.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const shareInterviewLink = useCallback(
    (candidateId: string, interviewId?: string) => {
      void apiPost<{
        link: string;
        log: CommunicationLog;
        mailOutcome: { dispatched: boolean; statusLabel: string };
      }>(`/candidates/${candidateId}/share-interview`, {
        interviewId,
        originUrl: window.location.origin,
      })
        .then(async (res) => {
          await refreshBootstrap();
          setLatestGeneratedEmailLog(res.log);
          pushToast({
            title: res.mailOutcome?.dispatched
              ? 'Round 2 Video Room Link Sent via SMTP'
              : 'Round 2 Video Room Link Ready',
            description: res.link,
            variant: 'success',
          });
        })
        .catch((err) =>
          pushToast({
            title: 'Failed to Share Interview Link',
            description: err instanceof Error ? err.message : 'Unable to share video call link.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const generateManualEmailPreview = useCallback(
    (candidateId: string, _templateId: string) => {
      void shareAssessmentLink(candidateId);
    },
    [shareAssessmentLink]
  );

  // Settings & Notifications
  const updateSettings = useCallback(
    (patch: Partial<PlatformSettings>) => {
      void apiPatch('/settings', patch)
        .then(() => refreshBootstrap())
        .then(() => pushToast({ title: 'Platform Settings Updated', variant: 'success' }))
        .catch((err) =>
          pushToast({
            title: 'Settings Update Failed',
            description: err instanceof Error ? err.message : 'Unable to update settings.',
            variant: 'error',
          })
        );
    },
    [pushToast, refreshBootstrap]
  );

  const markNotificationRead = useCallback((notificationId: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) =>
        n.id === notificationId ? { ...n, read: true } : n
      ),
    }));
    void apiPost(`/notifications/${notificationId}/read`, {}).catch(() => {});
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    if (session.role !== 'student') {
      void apiPost('/notifications/read-all', {}).catch(() => {});
    }
  }, [session.role]);

  const value = useMemo<PortalContextValue>(
    () => ({
      state,
      session,
      authLoading,
      toasts,
      latestGeneratedEmailLog,
      clearLatestEmailLog,
      pushToast,
      dismissToast,
      loginWithCredentials,
      activateStudentInvite,
      activateDirectStudentSession,
      logoutDemo,
      refreshBootstrap,
      createStaffUser,
      updateStaffUser,
      upsertSmtpAccount,
      verifySmtpAccount,
      sendTestSmtpMail,
      deleteSmtpAccount,
      saveMailGateway,
      testMailGateway,
      purgeAllStudents,
      restoreDatabaseSnapshot,
      addStudentCandidate,
      updateStudentProfile,
      updateCandidateStatus,
      bulkUpdateCandidateStatus,
      deleteCandidate,
      bulkDeleteCandidates,
      setRound2Lock,
      addCandidateNote,
      createCampaign,
      updateCampaignStatus,
      createAssessment,
      updateAssessment,
      saveQuestion,
      deleteQuestion,
      duplicateQuestion,
      startOrResumeAttempt,
      updateAttemptState,
      executeCodeOnServer,
      submitTestAttempt,
      requestRetest,
      reviewRetestRequest,
      toggleCourseProgramming,
      upsertCourse,
      bulkImportStudentsAndSendRound1,
      bulkDispatchRound1Mails,
      recordBrowserActivityEvent,
      updateEventReviewStatus,
      updateProctoringRecordReview,
      scheduleInterview,
      unlockRound2AndSchedule,
      updateInterviewStatus,
      submitEvaluation,
      updateEmailTemplate,
      updateCommunicationLog,
      toggleAutomationRule,
      createAutomationRule,
      generateManualEmailPreview,
      shareAssessmentLink,
      shareInterviewLink,
      updateSettings,
      markNotificationRead,
      markAllNotificationsRead,
    }),
    [
      state,
      session,
      authLoading,
      toasts,
      latestGeneratedEmailLog,
      clearLatestEmailLog,
      pushToast,
      dismissToast,
      loginWithCredentials,
      activateStudentInvite,
      activateDirectStudentSession,
      logoutDemo,
      refreshBootstrap,
      createStaffUser,
      updateStaffUser,
      upsertSmtpAccount,
      verifySmtpAccount,
      sendTestSmtpMail,
      deleteSmtpAccount,
      saveMailGateway,
      testMailGateway,
      purgeAllStudents,
      restoreDatabaseSnapshot,
      addStudentCandidate,
      updateStudentProfile,
      updateCandidateStatus,
      bulkUpdateCandidateStatus,
      deleteCandidate,
      bulkDeleteCandidates,
      setRound2Lock,
      addCandidateNote,
      createCampaign,
      updateCampaignStatus,
      createAssessment,
      updateAssessment,
      saveQuestion,
      deleteQuestion,
      duplicateQuestion,
      startOrResumeAttempt,
      updateAttemptState,
      executeCodeOnServer,
      submitTestAttempt,
      requestRetest,
      reviewRetestRequest,
      toggleCourseProgramming,
      upsertCourse,
      bulkImportStudentsAndSendRound1,
      bulkDispatchRound1Mails,
      recordBrowserActivityEvent,
      updateEventReviewStatus,
      updateProctoringRecordReview,
      scheduleInterview,
      unlockRound2AndSchedule,
      updateInterviewStatus,
      submitEvaluation,
      updateEmailTemplate,
      updateCommunicationLog,
      toggleAutomationRule,
      createAutomationRule,
      generateManualEmailPreview,
      shareAssessmentLink,
      shareInterviewLink,
      updateSettings,
      markNotificationRead,
      markAllNotificationsRead,
    ]
  );

  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>;
};

export function usePortal(): PortalContextValue {
  const ctx = useContext(PortalContext);
  if (!ctx) throw new Error('usePortal must be used within PortalProvider');
  return ctx;
}
