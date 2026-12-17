import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { BrandMark } from '@/components/shared/BrandMark';
import { PortalLayout } from '@/components/layout/PortalLayout';
import { PageSkeleton } from '@/components/shared/Skeleton';
import { usePortal } from '@/context/PortalContext';
import { UserRole } from '@/types/portal';

const LoginPage = lazy(() =>
  import('@/pages/auth/LoginPage').then((m) => ({ default: m.LoginPage }))
);
const ForgotPasswordPage = lazy(() =>
  import('@/pages/auth/ForgotPasswordPage').then((m) => ({ default: m.ForgotPasswordPage }))
);
const AdminDashboardPage = lazy(() =>
  import('@/pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const CandidatesPage = lazy(() =>
  import('@/pages/admin/CandidatesPage').then((m) => ({ default: m.CandidatesPage }))
);
const CandidateProfilePage = lazy(() =>
  import('@/pages/admin/CandidateProfilePage').then((m) => ({
    default: m.CandidateProfilePage,
  }))
);
const CampaignsPage = lazy(() =>
  import('@/pages/admin/CampaignsPage').then((m) => ({ default: m.CampaignsPage }))
);
const CampaignWizardPage = lazy(() =>
  import('@/pages/admin/CampaignWizardPage').then((m) => ({ default: m.CampaignWizardPage }))
);
const AssessmentsPage = lazy(() =>
  import('@/pages/admin/AssessmentsPage').then((m) => ({ default: m.AssessmentsPage }))
);
const AssessmentBuilderPage = lazy(() =>
  import('@/pages/admin/AssessmentBuilderPage').then((m) => ({
    default: m.AssessmentBuilderPage,
  }))
);
const QuestionBankPage = lazy(() =>
  import('@/pages/admin/QuestionBankPage').then((m) => ({ default: m.QuestionBankPage }))
);
const MonitoringCenterPage = lazy(() =>
  import('@/pages/admin/MonitoringCenterPage').then((m) => ({
    default: m.MonitoringCenterPage,
  }))
);
const InterviewsPage = lazy(() =>
  import('@/pages/admin/InterviewsPage').then((m) => ({ default: m.InterviewsPage }))
);
const CommunicationsPage = lazy(() =>
  import('@/pages/admin/CommunicationsPage').then((m) => ({ default: m.CommunicationsPage }))
);
const AnalyticsReportsPage = lazy(() =>
  import('@/pages/admin/AnalyticsReportsPage').then((m) => ({
    default: m.AnalyticsReportsPage,
  }))
);
const SettingsPage = lazy(() =>
  import('@/pages/admin/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const CoursesPage = lazy(() =>
  import('@/pages/admin/CoursesPage').then((m) => ({ default: m.CoursesPage }))
);

const HrDashboardPage = lazy(() =>
  import('@/pages/hr/HrWorkspacePages').then((m) => ({ default: m.HrDashboardPage }))
);
const HrShortlistingPage = lazy(() =>
  import('@/pages/hr/HrWorkspacePages').then((m) => ({ default: m.HrShortlistingPage }))
);
const HrBulkImportPage = lazy(() =>
  import('@/pages/hr/HrBulkImportPage').then((m) => ({ default: m.HrBulkImportPage }))
);

const EvaluatorDashboardPage = lazy(() =>
  import('@/pages/evaluator/EvaluatorWorkspacePages').then((m) => ({
    default: m.EvaluatorDashboardPage,
  }))
);
const EvaluatorAssignedCandidatesPage = lazy(() =>
  import('@/pages/evaluator/EvaluatorWorkspacePages').then((m) => ({
    default: m.EvaluatorAssignedCandidatesPage,
  }))
);
const EvaluatorScorecardsPage = lazy(() =>
  import('@/pages/evaluator/EvaluatorWorkspacePages').then((m) => ({
    default: m.EvaluatorScorecardsPage,
  }))
);
const EvaluatorHistoryPage = lazy(() =>
  import('@/pages/evaluator/EvaluatorWorkspacePages').then((m) => ({
    default: m.EvaluatorHistoryPage,
  }))
);

const StudentAssessmentInstructionsPage = lazy(() =>
  import('@/pages/student/StudentAssessmentInstructionsPage').then((m) => ({
    default: m.StudentAssessmentInstructionsPage,
  }))
);
const StudentAssessmentInviteEntryPage = lazy(() =>
  import('@/pages/student/StudentAssessmentInviteEntryPage').then((m) => ({
    default: m.StudentAssessmentInviteEntryPage,
  }))
);
const InterviewRoomPage = lazy(() =>
  import('@/pages/interview/InterviewRoomPage').then((m) => ({
    default: m.InterviewRoomPage,
  }))
);
const StudentAssessmentAttemptPage = lazy(() =>
  import('@/pages/student/StudentAssessmentAttemptPage').then((m) => ({
    default: m.StudentAssessmentAttemptPage,
  }))
);
const StudentDashboardPage = lazy(() =>
  import('@/pages/student/StudentPortalPages').then((m) => ({
    default: m.StudentDashboardPage,
  }))
);
const StudentProfilePage = lazy(() =>
  import('@/pages/student/StudentPortalPages').then((m) => ({
    default: m.StudentProfilePage,
  }))
);
const StudentApplicationPage = lazy(() =>
  import('@/pages/student/StudentPortalPages').then((m) => ({
    default: m.StudentApplicationPage,
  }))
);
const StudentAssessmentsPage = lazy(() =>
  import('@/pages/student/StudentPortalPages').then((m) => ({
    default: m.StudentAssessmentsPage,
  }))
);
const StudentResultsPage = lazy(() =>
  import('@/pages/student/StudentPortalPages').then((m) => ({
    default: m.StudentResultsPage,
  }))
);
const StudentInterviewsPage = lazy(() =>
  import('@/pages/student/StudentPortalPages').then((m) => ({
    default: m.StudentInterviewsPage,
  }))
);
const StudentDocumentsPage = lazy(() =>
  import('@/pages/student/StudentPortalPages').then((m) => ({
    default: m.StudentDocumentsPage,
  }))
);
const StudentSupportPage = lazy(() =>
  import('@/pages/student/StudentPortalPages').then((m) => ({
    default: m.StudentSupportPage,
  }))
);

const StudentInviteRequiredPage: React.FC<{ title?: string; subtitle?: string }> = ({
  title = 'Open Your Personal Invitation Link',
  subtitle = 'KORLANCE candidates do not use staff sign-in screens. Open the unique assessment or Round 2 interview link sent directly to your email ID by KORLANCE HR.',
}) => (
  <div className="min-h-screen bg-[#faf9fc] flex items-center justify-center p-6">
    <div className="w-full max-w-md rounded-2xl border border-[#eae6f0] bg-white p-8 text-center space-y-4 shadow-sm">
      <div className="flex justify-center">
        <BrandMark showTagline />
      </div>
      <h1 className="text-lg font-extrabold text-[#17131f]">{title}</h1>
      <p className="text-xs text-[#514a59] leading-relaxed">{subtitle}</p>
    </div>
  </div>
);

const DefaultHomeRedirect: React.FC = () => {
  const { session, authLoading } = usePortal();
  if (authLoading) {
    return (
      <div className="p-6 max-w-[1440px] mx-auto">
        <PageSkeleton />
      </div>
    );
  }
  if (!session.isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  switch (session.role) {
    case 'hr':
      return <Navigate to="/hr/dashboard" replace />;
    case 'evaluator':
      return <Navigate to="/evaluator/dashboard" replace />;
    case 'student':
      return <Navigate to="/student/dashboard" replace />;
    default:
      return <Navigate to="/admin/dashboard" replace />;
  }
};

const RoleRouteGuard: React.FC<{ allowed: UserRole[] }> = ({ allowed }) => {
  const { session, authLoading } = usePortal();
  if (authLoading) {
    return (
      <div className="p-6 max-w-[1440px] mx-auto">
        <PageSkeleton />
      </div>
    );
  }
  if (!session.isAuthenticated) {
    if (allowed.includes('student') && allowed.length === 1) {
      return <StudentInviteRequiredPage />;
    }
    return <Navigate to="/login" replace />;
  }
  if (!allowed.includes(session.role)) {
    return <DefaultHomeRedirect />;
  }
  return <Outlet />;
};

export const AppRouter: React.FC = () => {
  return (
    <BrowserRouter>
      <Suspense
        fallback={
          <div className="p-6 max-w-[1440px] mx-auto">
            <PageSkeleton />
          </div>
        }
      >
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />

          {/* Zero-Login Direct Student Invite Links (From HR Email Links) */}
          <Route
            path="/assessment-invite/:candidateId/:assessmentId"
            element={<StudentAssessmentInviteEntryPage />}
          />
          <Route
            path="/interview-invite/:candidateId/:interviewId"
            element={<InterviewRoomPage forceStudentView />}
          />
          <Route
            path="/student/session-closed"
            element={
              <StudentInviteRequiredPage
                title="Candidate Session Closed"
                subtitle="You may safely close this browser window. To return later, click your personal KORLANCE assessment or Round 2 interview invite link again."
              />
            }
          />

          {/* Distraction-Free Student Examination & Video Call Routes */}
          <Route
            path="/student/assessment/:id/instructions"
            element={<StudentAssessmentInstructionsPage />}
          />
          <Route
            path="/student/assessment/:id/attempt"
            element={<StudentAssessmentAttemptPage />}
          />
          <Route
            path="/student/interview-room/:interviewId"
            element={<InterviewRoomPage forceStudentView />}
          />
          <Route
            path="/hr/interview-room/:interviewId"
            element={<InterviewRoomPage />}
          />
          <Route
            path="/admin/interview-room/:interviewId"
            element={<InterviewRoomPage />}
          />

          {/* Authenticated Portal Shell */}
          <Route element={<PortalLayout />}>
            {/* Admin Routes */}
            <Route element={<RoleRouteGuard allowed={['admin']} />}>
              <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
              <Route path="/admin/candidates" element={<CandidatesPage roleScope="admin" />} />
              <Route path="/admin/candidates/:id" element={<CandidateProfilePage />} />
              <Route path="/admin/campaigns" element={<CampaignsPage />} />
              <Route path="/admin/campaigns/new" element={<CampaignWizardPage />} />
              <Route path="/admin/assessments" element={<AssessmentsPage />} />
              <Route path="/admin/courses" element={<CoursesPage />} />
              <Route path="/admin/assessments/new" element={<AssessmentBuilderPage />} />
              <Route path="/admin/question-bank" element={<QuestionBankPage />} />
              <Route path="/admin/monitoring" element={<MonitoringCenterPage />} />
              <Route path="/admin/interviews" element={<InterviewsPage roleScope="admin" />} />
              <Route
                path="/admin/communications"
                element={<CommunicationsPage roleScope="admin" />}
              />
              <Route path="/admin/analytics" element={<AnalyticsReportsPage mode="analytics" />} />
              <Route path="/admin/reports" element={<AnalyticsReportsPage mode="reports" />} />
              <Route path="/admin/settings" element={<SettingsPage />} />
            </Route>

            {/* HR Routes */}
            <Route element={<RoleRouteGuard allowed={['hr', 'admin']} />}>
              <Route path="/hr/dashboard" element={<HrDashboardPage />} />
              <Route path="/hr/candidates" element={<CandidatesPage roleScope="hr" />} />
              <Route
                path="/hr/candidates/:id"
                element={<CandidateProfilePage roleScope="hr" />}
              />
              <Route path="/hr/bulk-import" element={<HrBulkImportPage />} />
              <Route path="/hr/shortlisting" element={<HrShortlistingPage />} />
              <Route path="/hr/interviews" element={<InterviewsPage roleScope="hr" />} />
              <Route path="/hr/communications" element={<CommunicationsPage roleScope="hr" />} />
            </Route>

            {/* Evaluator Routes */}
            <Route element={<RoleRouteGuard allowed={['evaluator', 'admin']} />}>
              <Route path="/evaluator/dashboard" element={<EvaluatorDashboardPage />} />
              <Route
                path="/evaluator/assigned-candidates"
                element={<EvaluatorAssignedCandidatesPage />}
              />
              <Route path="/evaluator/scorecards" element={<EvaluatorScorecardsPage />} />
              <Route path="/evaluator/history" element={<EvaluatorHistoryPage />} />
            </Route>

            {/* Student Portal Routes (Strictly isolated from Staff Login) */}
            <Route element={<RoleRouteGuard allowed={['student']} />}>
              <Route path="/student/dashboard" element={<StudentDashboardPage />} />
              <Route path="/student/profile" element={<StudentProfilePage />} />
              <Route path="/student/application" element={<StudentApplicationPage />} />
              <Route path="/student/assessments" element={<StudentAssessmentsPage />} />
              <Route path="/student/results" element={<StudentResultsPage />} />
              <Route path="/student/interviews" element={<StudentInterviewsPage />} />
              <Route path="/student/documents" element={<StudentDocumentsPage />} />
              <Route path="/student/support" element={<StudentSupportPage />} />
            </Route>
          </Route>

          {/* Fallbacks */}
          <Route path="/" element={<DefaultHomeRedirect />} />
          <Route path="*" element={<DefaultHomeRedirect />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
};
