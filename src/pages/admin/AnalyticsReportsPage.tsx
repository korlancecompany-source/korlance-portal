import React, { useMemo, useState } from 'react';
import { BarChart3, Download, FileBarChart } from 'lucide-react';
import {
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
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { exportToCsv } from '@/utils/csv';

const CHART_COLORS = ['#7c3aed', '#671eb8', '#0ea5e9', '#10b981', '#f59e0b', '#ef4444'];

export const AnalyticsReportsPage: React.FC<{ mode?: 'analytics' | 'reports' }> = ({
  mode = 'analytics',
}) => {
  const { state } = usePortal();
  const [domainFilter, setDomainFilter] = useState('All');
  const [campaignFilter, setCampaignFilter] = useState('All');
  const [dateFrom, setDateFrom] = useState('');

  const filteredCandidates = useMemo(() => {
    return state.candidates.filter((c) => {
      if (domainFilter !== 'All' && c.domain !== domainFilter) return false;
      if (campaignFilter !== 'All' && c.campaignId !== campaignFilter) return false;
      if (dateFrom && c.registrationDate < dateFrom) return false;
      return true;
    });
  }, [campaignFilter, dateFrom, domainFilter, state.candidates]);

  const campaignPerformance = useMemo(() => {
    return state.campaigns.map((cmp) => {
      const cands = filteredCandidates.filter((c) => c.campaignId === cmp.id);
      const selected = cands.filter((c) =>
        [
          'Selected for Round 2',
          'Technical Interview Scheduled',
          'HR Interview Scheduled',
          'Interview Scheduled',
          'Final Selected',
        ].includes(c.selectionStatus)
      ).length;
      return {
        name: cmp.referenceId,
        fullName: cmp.name,
        total: cands.length,
        advancing: selected,
        completedTests: cands.filter(
          (c) => c.assessmentStatus === 'Submitted' || c.assessmentStatus === 'Evaluated'
        ).length,
      };
    });
  }, [filteredCandidates, state.campaigns]);

  const domainBreakdown = useMemo(() => {
    const map: Record<string, number> = {};
    filteredCandidates.forEach((c) => {
      map[c.domain] = (map[c.domain] ?? 0) + 1;
    });
    return Object.entries(map).map(([domain, count]) => ({ domain, count }));
  }, [filteredCandidates]);

  const evaluationAverages = useMemo(() => {
    return state.evaluations.map((ev) => {
      const cand = state.candidates.find((c) => c.id === ev.candidateId);
      const stu = cand ? state.students.find((s) => s.id === cand.studentId) : undefined;
      return {
        candidate: stu?.fullName ?? ev.candidateId,
        score: ev.averageScore,
        recommendation: ev.recommendation,
      };
    });
  }, [state.candidates, state.evaluations, state.students]);

  const exportSummaryCsv = () => {
    exportToCsv(
      `korlance-report-${new Date().toISOString().slice(0, 10)}.csv`,
      filteredCandidates,
      [
        { header: 'Application ID', accessor: (c) => c.applicationId },
        {
          header: 'Student',
          accessor: (c) => state.students.find((s) => s.id === c.studentId)?.fullName ?? '',
        },
        { header: 'Campaign', accessor: (c) => c.campaignName },
        { header: 'Domain', accessor: (c) => c.domain },
        { header: 'Registration Date', accessor: (c) => c.registrationDate },
        { header: 'Current Round', accessor: (c) => c.currentRound },
        { header: 'Assessment Status', accessor: (c) => c.assessmentStatus },
        { header: 'Selection Status', accessor: (c) => c.selectionStatus },
        {
          header: 'Round 1 Score',
          accessor: (c) =>
            c.round1Score !== undefined ? `${c.round1Score}/${c.round1MaxScore}` : 'Pending',
        },
      ]
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={mode === 'analytics' ? 'Recruitment & Assessment Analytics' : 'Reports & Exports'}
        subtitle="Consistent metrics, domain breakdowns, evaluation distributions, and CSV exports derived from shared demonstration records."
        breadcrumbs={[
          { label: 'Admin', to: '/admin/dashboard' },
          { label: mode === 'analytics' ? 'Analytics' : 'Reports' },
        ]}
        actions={
          <button
            type="button"
            onClick={exportSummaryCsv}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
          >
            <Download className="h-4 w-4" />
            Export Filtered CSV ({filteredCandidates.length})
          </button>
        }
      />

      {/* Shared Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#eae6f0] bg-white p-4 sm:grid-cols-3">
        <div>
          <label className="block text-[11px] font-bold text-[#6f6878] mb-1">Domain</label>
          <select
            value={domainFilter}
            onChange={(e) => setDomainFilter(e.target.value)}
            className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-semibold"
          >
            <option value="All">All Domains</option>
            {BRAND.domains.map((d) => (
              <option key={d} value={d}>
                {d}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#6f6878] mb-1">Campaign</label>
          <select
            value={campaignFilter}
            onChange={(e) => setCampaignFilter(e.target.value)}
            className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-semibold"
          >
            <option value="All">All Campaigns</option>
            {state.campaigns.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
            Registered After
          </label>
          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#17131f]">Campaign Performance</h2>
              <p className="text-xs text-[#6f6878]">Total candidates vs. completed tests &amp; advancing</p>
            </div>
            <BarChart3 className="h-4 w-4 text-[#7c3aed]" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={campaignPerformance}>
                <CartesianGrid strokeDasharray="3 3" stroke="#eae6f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#6f6878' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6f6878' }} />
                <Tooltip content={<ChartTooltip />} />
                <Bar dataKey="total" name="Candidates" fill="#7c3aed" radius={[4, 4, 0, 0]} />
                <Bar
                  dataKey="completedTests"
                  name="Completed Tests"
                  fill="#0ea5e9"
                  radius={[4, 4, 0, 0]}
                />
                <Bar dataKey="advancing" name="Advancing R2+" fill="#10b981" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        <section className="rounded-xl border border-[#eae6f0] bg-white p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-bold text-[#17131f]">Domain-Wise Applications</h2>
              <p className="text-xs text-[#6f6878]">Distribution across filtered candidates</p>
            </div>
            <StatusBadge label={`${filteredCandidates.length} Total`} tone="violet" />
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={domainBreakdown}
                  dataKey="count"
                  nameKey="domain"
                  outerRadius={88}
                  innerRadius={42}
                  paddingAngle={2}
                >
                  {domainBreakdown.map((entry, idx) => (
                    <Cell key={entry.domain} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip content={<ChartTooltip />} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Report Tables: Email Automation & Interview Evaluations */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
              <FileBarChart className="h-4 w-4 text-[#7c3aed]" />
              Email Automation Summary
            </h2>
            <button
              type="button"
              onClick={() =>
                exportToCsv('korlance-email-automation-log.csv', state.communicationLogs, [
                  { header: 'Candidate', accessor: (l) => l.candidateName },
                  { header: 'Email', accessor: (l) => l.recipientEmail },
                  { header: 'Rule', accessor: (l) => l.ruleName },
                  { header: 'Template', accessor: (l) => l.templateName },
                  { header: 'Status', accessor: (l) => l.status },
                  { header: 'Created At', accessor: (l) => l.createdAt },
                ])
              }
              className="text-xs font-bold text-[#7c3aed] hover:underline"
            >
              Export CSV
            </button>
          </div>
          <div className="space-y-2 text-xs">
            <div className="flex justify-between rounded-lg bg-[#faf9fc] p-3">
              <span className="text-[#514a59]">Configured Rules</span>
              <strong>{state.automationRules.length}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-[#faf9fc] p-3">
              <span className="text-[#514a59]">Active Rules</span>
              <strong>{state.automationRules.filter((r) => r.enabled).length}</strong>
            </div>
            <div className="flex justify-between rounded-lg bg-[#faf9fc] p-3">
              <span className="text-[#514a59]">Generated Demo Email Previews</span>
              <strong>{state.communicationLogs.length}</strong>
            </div>
          </div>
        </section>

        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#17131f]">Interview Evaluation Summary</h2>
            <button
              type="button"
              onClick={() =>
                exportToCsv('korlance-evaluations.csv', state.evaluations, [
                  { header: 'Candidate ID', accessor: (e) => e.candidateId },
                  { header: 'Round', accessor: (e) => e.round },
                  { header: 'Evaluator', accessor: (e) => e.evaluatorName },
                  { header: 'Average Score', accessor: (e) => e.averageScore },
                  { header: 'Recommendation', accessor: (e) => e.recommendation },
                ])
              }
              className="text-xs font-bold text-[#7c3aed] hover:underline"
            >
              Export CSV
            </button>
          </div>
          <div className="space-y-2 text-xs">
            {evaluationAverages.map((item, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between rounded-lg border border-[#eae6f0] p-3"
              >
                <span className="font-bold text-[#17131f]">{item.candidate}</span>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-[#7c3aed]">{item.score}/10</span>
                  <StatusBadge label={item.recommendation} />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
