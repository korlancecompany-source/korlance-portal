import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Activity,
  Award,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Download,
  Eye,
  FileBarChart,
  FolderKanban,
  Mail,
  Sparkles,
  UserCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BRAND } from '@/assets/brand/brandConfig';
import { ChartTooltip } from '@/components/shared/ChartTooltip';
import { MetricCard } from '@/components/shared/MetricCard';
import { Modal } from '@/components/shared/Modal';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { exportToCsv } from '@/utils/csv';
import { formatDateTime } from '@/utils/format';

const addStudentSchema = z.object({
  fullName: z.string().min(2, 'Full name is required'),
  email: z.string().email('Valid email is required'),
  phone: z.string().min(8, 'Phone number is required'),
  college: z.string().min(2, 'College name is required'),
  degree: z.string().min(2, 'Degree is required'),
  department: z.string().min(2, 'Department is required'),
  academicYear: z.string().min(2, 'Academic year is required'),
  graduationYear: z.coerce.number().min(2025).max(2032),
  interestedDomain: z.string().min(2, 'Domain is required'),
  city: z.string().min(2, 'City is required'),
  skillsText: z.string().min(2, 'Enter at least one skill'),
  campaignId: z.string().min(1, 'Select a campaign'),
});

type AddStudentForm = z.infer<typeof addStudentSchema>;

const PIE_COLORS = ['#7c3aed', '#10b981', '#0ea5e9', '#f59e0b', '#ef4444'];

export const AdminDashboardPage: React.FC = () => {
  const { state, addStudentCandidate, pushToast } = usePortal();
  const navigate = useNavigate();
  const [addStudentOpen, setAddStudentOpen] = useState(false);

  const metrics = useMemo(() => {
    const totalStudents = state.students.length;
    const totalCandidates = state.candidates.length;
    const activeCampaigns = state.campaigns.filter((c) => c.status === 'Active').length;
    const scheduledTests = state.candidates.filter(
      (c) => c.assessmentStatus === 'Scheduled' || c.assessmentStatus === 'In Progress'
    ).length;
    const completedTests = state.candidates.filter(
      (c) => c.assessmentStatus === 'Submitted' || c.assessmentStatus === 'Evaluated'
    ).length;
    const pendingEvaluations = state.candidates.filter(
      (c) =>
        c.assessmentStatus === 'Submitted' ||
        c.technicalEvaluationStatus === 'Scheduled' ||
        c.hrEvaluationStatus === 'Scheduled' ||
        state.interviews.some((iv) => iv.candidateId === c.id && iv.status === 'Scheduled')
    ).length;
    const shortlisted = state.candidates.filter(
      (c) => c.selectionStatus === 'Shortlisted'
    ).length;
    const selectedRound2 = state.candidates.filter(
      (c) =>
        c.round2Unlocked ||
        c.selectionStatus === 'Selected for Round 2' ||
        c.selectionStatus === 'HR Interview Scheduled' ||
        c.selectionStatus === 'Technical Interview Scheduled' ||
        (c.selectionStatus as string) === 'Interview Scheduled' ||
        c.round2Status === 'Invited' ||
        c.round2Status === 'Unlocked' ||
        c.round2Status === 'Completed' ||
        c.round2Status === 'Cleared'
    ).length;
    const finalSelected = state.candidates.filter(
      (c) => c.selectionStatus === 'Final Selected' || c.finalDecision === 'Selected'
    ).length;

    const completionRate =
      totalCandidates > 0 ? Math.round((completedTests / totalCandidates) * 100) : 0;
    const r2Rate =
      totalCandidates > 0 ? Math.round((selectedRound2 / totalCandidates) * 100) : 0;

    return {
      totalStudents,
      activeCampaigns,
      scheduledTests,
      completedTests,
      pendingEvaluations,
      shortlisted,
      selectedRound2,
      finalSelected,
      completionRate,
      r2Rate,
    };
  }, [state.campaigns, state.candidates, state.students.length]);

  // Registration trend derived from student registeredAt dates
  const registrationTrend = useMemo(() => {
    const grouped: Record<string, number> = {};
    state.students.forEach((s) => {
      const dateKey = s.registeredAt.slice(5, 10);
      grouped[dateKey] = (grouped[dateKey] ?? 0) + 1;
    });
    return Object.entries(grouped)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, count]) => ({ date, registrations: count }));
  }, [state.students]);

  // Domain-wise student distribution derived from candidates
  const domainDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    state.candidates.forEach((c) => {
      counts[c.domain] = (counts[c.domain] ?? 0) + 1;
    });
    return Object.entries(counts).map(([domain, count]) => ({
      domain: domain
        .replace(' Development', '')
        .replace(' / Machine Learning', '/ML')
        .replace('Pharmacovigilance', 'Pharma'),
      fullDomain: domain,
      candidates: count,
    }));
  }, [state.candidates]);

  // Assessment completion statistics breakdown
  const assessmentCompletionStats = useMemo(() => {
    const statuses = ['Not Assigned', 'Scheduled', 'In Progress', 'Submitted', 'Evaluated'];
    return statuses.map((status) => ({
      status,
      count: state.candidates.filter((c) => c.assessmentStatus === status).length,
    }));
  }, [state.candidates]);

  // Round-wise selection funnel derived from candidate records
  const selectionFunnel = useMemo(() => {
    const total = state.candidates.length;
    const round1Done = state.candidates.filter(
      (c) => c.assessmentStatus === 'Submitted' || c.assessmentStatus === 'Evaluated'
    ).length;
    const round2Plus = state.candidates.filter((c) =>
      [
        'Shortlisted',
        'Selected for Round 2',
        'Technical Interview Scheduled',
        'HR Interview Scheduled',
        'Interview Scheduled',
        'Final Selected',
      ].includes(c.selectionStatus)
    ).length;
    const interviews = state.candidates.filter(
      (c) =>
        [
          'Technical Interview Scheduled',
          'HR Interview Scheduled',
          'Interview Scheduled',
          'Final Selected',
        ].includes(c.selectionStatus) ||
        c.round2Status === 'Completed'
    ).length;
    const finalSel = state.candidates.filter((c) => c.selectionStatus === 'Final Selected').length;

    return [
      { stage: 'Registered', count: total },
      { stage: 'R1 Completed', count: round1Done },
      { stage: 'R2 / Shortlisted', count: round2Plus },
      { stage: 'Interviews', count: interviews },
      { stage: 'Final Selected', count: finalSel },
    ];
  }, [state.candidates]);

  // Selection vs rejection distribution
  const decisionDistribution = useMemo(() => {
    const selected = state.candidates.filter(
      (c) =>
        c.selectionStatus === 'Final Selected' ||
        c.selectionStatus === 'Selected for Round 2' ||
        c.selectionStatus === 'Shortlisted'
    ).length;
    const inPipeline = state.candidates.filter((c) =>
      [
        'Registered',
        'Assessment Scheduled',
        'Round 1 In Progress',
        'Round 1 Completed',
        'Assessment Submitted',
        'Technical Interview Scheduled',
        'HR Interview Scheduled',
        'Interview Scheduled',
      ].includes(c.selectionStatus)
    ).length;
    const onHold = state.candidates.filter((c) => c.selectionStatus === 'On Hold').length;
    const rejected = state.candidates.filter((c) => c.selectionStatus === 'Rejected').length;

    return [
      { name: 'Selected / Advancing', value: selected },
      { name: 'Active Pipeline', value: inPipeline },
      { name: 'On Hold', value: onHold },
      { name: 'Rejected', value: rejected },
    ].filter((item) => item.value > 0);
  }, [state.candidates]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AddStudentForm>({
    resolver: zodResolver(addStudentSchema),
    defaultValues: {
      degree: 'B.Tech',
      academicYear: '4th Year',
      graduationYear: 2027,
      interestedDomain: BRAND.domains[0],
      city: 'Hyderabad',
      campaignId: state.campaigns[0]?.id ?? '',
    },
  });

  const handleAddStudent = (values: AddStudentForm) => {
    addStudentCandidate({
      campaignId: values.campaignId,
      student: {
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        college: values.college,
        degree: values.degree,
        department: values.department,
        academicYear: values.academicYear,
        graduationYear: values.graduationYear,
        interestedDomain: values.interestedDomain,
        city: values.city,
        skills: values.skillsText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      },
    });
    reset();
    setAddStudentOpen(false);
  };

  const handleExportSnapshot = () => {
    exportToCsv(
      `korlance-dashboard-snapshot-${new Date().toISOString().slice(0, 10)}.csv`,
      state.candidates,
      [
        { header: 'Application ID', accessor: (c) => c.applicationId },
        {
          header: 'Student',
          accessor: (c) => state.students.find((s) => s.id === c.studentId)?.fullName ?? '',
        },
        { header: 'Domain', accessor: (c) => c.domain },
        { header: 'Current Round', accessor: (c) => c.currentRound },
        { header: 'Assessment Status', accessor: (c) => c.assessmentStatus },
        { header: 'Selection Status', accessor: (c) => c.selectionStatus },
      ]
    );
    pushToast({ title: 'Dashboard CSV snapshot exported', variant: 'success' });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Admin Operations Dashboard"
        subtitle="Real-time overview of KORLANCE assessment sprints, candidate progression, and evaluation queues."
        breadcrumbs={[{ label: 'Admin' }, { label: 'Dashboard' }]}
        actions={
          <>
            <button
              type="button"
              onClick={handleExportSnapshot}
              className="inline-flex items-center gap-2 rounded-lg border border-[#ded5e9] bg-white px-3.5 py-2 text-xs font-bold text-[#17131f] hover:bg-[#f1edf7]"
            >
              <Download className="h-4 w-4 text-[#7c3aed]" />
              Export Snapshot
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/reports')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#130a24] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#241640]"
            >
              <FileBarChart className="h-4 w-4 text-[#c4b5fd]" />
              View Reports
            </button>
          </>
        }
      />

      {/* Quick Actions Launcher */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {[
          {
            label: 'Create Assessment',
            icon: ClipboardCheck,
            onClick: () => navigate('/admin/assessments/new'),
          },
          {
            label: 'Add Student',
            icon: UserPlus,
            onClick: () => setAddStudentOpen(true),
          },
          {
            label: 'Create Campaign',
            icon: FolderKanban,
            onClick: () => navigate('/admin/campaigns/new'),
          },
          {
            label: 'Add Questions',
            icon: BookOpen,
            onClick: () => navigate('/admin/question-bank'),
          },
          {
            label: 'View Monitoring',
            icon: Eye,
            onClick: () => navigate('/admin/monitoring'),
          },
          {
            label: 'Manage Emails',
            icon: Mail,
            onClick: () => navigate('/admin/communications'),
          },
        ].map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.label}
              type="button"
              onClick={action.onClick}
              className="group flex items-center gap-2 rounded-xl border border-[#eae6f0] bg-white px-3 py-2.5 text-left text-xs font-bold text-[#17131f] transition-all hover:-translate-y-0.5 hover:border-[#c4b5fd] hover:bg-[#faf7ff] hover:shadow-xs"
            >
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#faf7ff] text-[#7c3aed] group-hover:bg-[#7c3aed] group-hover:text-white transition-colors">
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="leading-tight">{action.label}</span>
            </button>
          );
        })}
      </div>

      {/* 8 Derived Metric Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Total Registered Students"
          value={metrics.totalStudents}
          helper="Across active & upcoming cohorts"
          icon={Users}
          accent="violet"
          onClick={() => navigate('/admin/candidates')}
        />
        <MetricCard
          label="Active Assessment Campaigns"
          value={metrics.activeCampaigns}
          helper={`${state.campaigns.length} total campaigns configured`}
          icon={FolderKanban}
          accent="sky"
          onClick={() => navigate('/admin/campaigns')}
        />
        <MetricCard
          label="Scheduled Tests"
          value={metrics.scheduledTests}
          helper="Round 1 scheduled or in progress"
          icon={CalendarCheck}
          accent="amber"
          onClick={() => navigate('/admin/assessments')}
        />
        <MetricCard
          label="Completed Tests"
          value={metrics.completedTests}
          ratioLabel={`${metrics.completionRate}%`}
          helper="Submitted or evaluated attempts"
          icon={CheckCircle2}
          accent="emerald"
          onClick={() => navigate('/admin/candidates')}
        />
        <MetricCard
          label="Pending Evaluations"
          value={metrics.pendingEvaluations}
          helper="Awaiting assessment or interview scorecard"
          icon={ClipboardCheck}
          accent="amber"
          onClick={() => navigate('/admin/interviews')}
        />
        <MetricCard
          label="Shortlisted Students"
          value={metrics.shortlisted}
          helper="Ready for Round 2 invitation"
          icon={UserCheck}
          accent="violet"
          onClick={() => navigate('/admin/candidates')}
        />
        <MetricCard
          label="Selected for Round 2"
          value={metrics.selectedRound2}
          ratioLabel={`${metrics.r2Rate}%`}
          helper="Round 2 invited or cleared"
          icon={Sparkles}
          accent="sky"
          onClick={() => navigate('/admin/candidates')}
        />
        <MetricCard
          label="Final Selected Students"
          value={metrics.finalSelected}
          helper="Approved for onboarding"
          icon={Award}
          accent="emerald"
          onClick={() => navigate('/admin/reports')}
        />
      </div>

      {/* Visualizations Row 1 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#17131f]">Student Registration Trend</h2>
              <p className="text-xs text-[#6f6878]">Daily registrations in demonstration dataset</p>
            </div>
            <StatusBadge label="Live State" tone="violet" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={registrationTrend}>
                <defs>
                  <linearGradient id="korlanceVioletFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#7c3aed" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#7c3aed" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#eae6f0" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#6f6878' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6f6878' }} />
                <Tooltip content={<ChartTooltip />} />
                <Area
                  type="monotone"
                  name="Registrations"
                  dataKey="registrations"
                  stroke="#7c3aed"
                  strokeWidth={2.5}
                  fill="url(#korlanceVioletFill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-[#eae6f0] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#17131f]">Domain-Wise Student Distribution</h2>
              <p className="text-xs text-[#6f6878]">Technology &amp; healthcare pathways</p>
            </div>
            <StatusBadge label={`${domainDistribution.length} Domains`} tone="neutral" />
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={domainDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eae6f0" />
                <XAxis dataKey="domain" tick={{ fontSize: 10, fill: '#6f6878' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6f6878' }} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="candidates" name="Candidates" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Visualizations Row 2 */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5">
          <h2 className="text-sm font-bold text-[#17131f]">Assessment Completion Statistics</h2>
          <p className="text-xs text-[#6f6878] mb-4">Candidates grouped by test progress state</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={assessmentCompletionStats}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eae6f0" />
                <XAxis dataKey="status" tick={{ fontSize: 10, fill: '#6f6878' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6f6878' }} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="count" name="Students" fill="#0ea5e9" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-[#eae6f0] bg-white p-5">
          <h2 className="text-sm font-bold text-[#17131f]">Round-Wise Selection Funnel</h2>
          <p className="text-xs text-[#6f6878] mb-4">Candidate progression across stages</p>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={selectionFunnel} layout="vertical" margin={{ left: 16 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eae6f0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11, fill: '#6f6878' }} />
                <YAxis
                  type="category"
                  dataKey="stage"
                  width={98}
                  tick={{ fontSize: 11, fill: '#514a59' }}
                />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="count" name="Candidates" fill="#671eb8" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-[#eae6f0] bg-white p-5">
          <h2 className="text-sm font-bold text-[#17131f]">Selection vs. Rejection Distribution</h2>
          <p className="text-xs text-[#6f6878] mb-4">Current cohort decision breakdown</p>
          <div className="h-44 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={decisionDistribution}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={42}
                  outerRadius={68}
                  paddingAngle={3}
                >
                  {decisionDistribution.map((entry, idx) => (
                    <Cell key={entry.name} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1.5 text-xs">
            {decisionDistribution.map((d, idx) => (
              <div key={d.name} className="flex items-center gap-1.5 text-[#514a59]">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: PIE_COLORS[idx % PIE_COLORS.length] }}
                />
                <span className="truncate">
                  {d.name}: <strong>{d.value}</strong>
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Recent Activity Timeline */}
      <section className="rounded-xl border border-[#eae6f0] bg-white p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-sm font-bold text-[#17131f]">Recent Activity Timeline</h2>
            <p className="text-xs text-[#6f6878]">
              Latest registrations, submissions, shortlisting decisions, and monitoring logs
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/admin/monitoring')}
            className="inline-flex items-center gap-1.5 text-xs font-bold text-[#7c3aed] hover:underline"
          >
            <Activity className="h-4 w-4" />
            Open Full Activity Log
          </button>
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {state.activities.slice(0, 6).map((act) => (
            <div
              key={act.id}
              className="rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3.5 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-[#17131f] truncate">{act.title}</p>
                <StatusBadge label={act.category} className="text-[10px] px-2 py-0" />
              </div>
              <p className="text-xs text-[#514a59] line-clamp-2">{act.description}</p>
              <p className="text-[11px] text-[#81798a]">
                {act.actor} · {formatDateTime(act.timestamp)}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Add Student Modal */}
      <Modal
        open={addStudentOpen}
        onClose={() => setAddStudentOpen(false)}
        title="Add Student Candidate (Demo Mode)"
        description="Creates a new student record, assigns an Application ID, and triggers registration rules."
        size="lg"
      >
        <form onSubmit={handleSubmit(handleAddStudent)} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">Full Name</label>
              <input
                {...register('fullName')}
                placeholder="e.g. Aditya Kulkarni"
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
              />
              {errors.fullName && (
                <p className="text-xs text-rose-600 mt-1">{errors.fullName.message}</p>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">
                Email (use example.com for demo)
              </label>
              <input
                {...register('email')}
                placeholder="aditya.k@example.com"
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
              />
              {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email.message}</p>}
            </div>
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">Phone</label>
              <input
                {...register('phone')}
                placeholder="+91 98490 00112"
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">City</label>
              <input
                {...register('city')}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">College</label>
              <input
                {...register('college')}
                placeholder="e.g. JNTU Hyderabad"
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">Department</label>
              <input
                {...register('department')}
                placeholder="Computer Science"
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">Degree</label>
              <input
                {...register('degree')}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">Academic Year</label>
                <input
                  {...register('academicYear')}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">Grad Year</label>
                <input
                  type="number"
                  {...register('graduationYear')}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">
                Interested Domain
              </label>
              <select
                {...register('interestedDomain')}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm bg-white"
              >
                {BRAND.domains.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">Campaign</label>
              <select
                {...register('campaignId')}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm bg-white"
              >
                {state.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-[#514a59] mb-1">
              Skills (comma-separated)
            </label>
            <input
              {...register('skillsText')}
              placeholder="Python, SQL, React, Git"
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddStudentOpen(false)}
              className="rounded-lg border border-[#ded5e9] px-4 py-2 text-sm font-semibold text-[#514a59]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#7c3aed] px-4 py-2 text-sm font-bold text-white hover:bg-[#671eb8]"
            >
              Create Candidate Record
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
