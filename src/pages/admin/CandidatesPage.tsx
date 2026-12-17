import React, { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUpDown,
  Columns3,
  Download,
  ExternalLink,
  Filter,
  LayoutList,
  Link2,
  Lock,
  Search,
  SlidersHorizontal,
  Trash2,
  Unlock,
  UserCheck,
  Video,
} from 'lucide-react';
import { BRAND } from '@/assets/brand/brandConfig';
import { ConfirmDialog, SlideOverDrawer } from '@/components/shared/Modal';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { Pagination } from '@/components/shared/Pagination';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { SelectionStatus } from '@/types/portal';
import { exportToCsv } from '@/utils/csv';
import { formatDate, formatDateTime, formatTime12 } from '@/utils/format';

const ALL_SELECTION_STATUSES: SelectionStatus[] = [
  'Registered',
  'Assessment Scheduled',
  'Round 1 In Progress',
  'Round 1 Completed',
  'Shortlisted',
  'Selected for Round 2',
  'Technical Interview Scheduled',
  'HR Interview Scheduled',
  'Final Selected',
  'On Hold',
  'Rejected',
];

const PIPELINE_COLUMNS: {
  id: string;
  title: string;
  statuses: SelectionStatus[];
  nextAction?: { label: string; status: SelectionStatus };
}[] = [
  {
    id: 'stage-1',
    title: 'Registered',
    statuses: ['Registered'],
    nextAction: { label: 'Schedule R1', status: 'Assessment Scheduled' },
  },
  {
    id: 'stage-2',
    title: 'Round 1 Assessment',
    statuses: ['Assessment Scheduled', 'Round 1 In Progress', 'Round 1 Completed'],
    nextAction: { label: 'Shortlist', status: 'Shortlisted' },
  },
  {
    id: 'stage-3',
    title: 'Shortlisted & Round 2',
    statuses: ['Shortlisted', 'Selected for Round 2'],
    nextAction: { label: 'Select R2', status: 'Selected for Round 2' },
  },
  {
    id: 'stage-4',
    title: 'Interviews',
    statuses: [
      'Technical Interview Scheduled',
      'HR Interview Scheduled',
      'Interview Scheduled' as SelectionStatus,
    ],
    nextAction: { label: 'Final Select', status: 'Final Selected' },
  },
  {
    id: 'stage-5',
    title: 'Decisions (Selected / Hold / Rejected)',
    statuses: ['Final Selected', 'On Hold', 'Rejected'],
  },
];

type SortField = 'applicationId' | 'fullName' | 'domain' | 'registrationDate' | 'selectionStatus';

export const CandidatesPage: React.FC<{ roleScope?: 'admin' | 'hr' }> = ({
  roleScope = 'admin',
}) => {
  const {
    state,
    updateCandidateStatus,
    bulkUpdateCandidateStatus,
    deleteCandidate,
    bulkDeleteCandidates,
    setRound2Lock,
    addCandidateNote,
    shareAssessmentLink,
    shareInterviewLink,
  } = usePortal();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [viewMode, setViewMode] = useState<'table' | 'board'>('table');
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [domainFilter, setDomainFilter] = useState('All');
  const [collegeFilter, setCollegeFilter] = useState('All');
  const [yearFilter, setYearFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [assessmentFilter, setAssessmentFilter] = useState('All');
  const [selectionFilter, setSelectionFilter] = useState('All');
  const [roundFilter, setRoundFilter] = useState('All');
  const [campaignFilter, setCampaignFilter] = useState('All');
  const [showFilters, setShowFilters] = useState(false);

  const [sortField, setSortField] = useState<SortField>('registrationDate');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkStatus, setBulkStatus] = useState<SelectionStatus>('Selected for Round 2');
  const [confirmBulkOpen, setConfirmBulkOpen] = useState(false);
  const [confirmBulkDeleteOpen, setConfirmBulkDeleteOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{
    id: string;
    name: string;
    applicationId: string;
  } | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [drawerCandidateId, setDrawerCandidateId] = useState<string | null>(null);
  const [quickNote, setQuickNote] = useState('');

  const enrichedRows = useMemo(() => {
    return state.candidates
      .map((cand) => {
        const stu = state.students.find((s) => s.id === cand.studentId);
        if (!stu) return null;
        return { cand, stu };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item));
  }, [state.candidates, state.students]);

  const colleges = useMemo(
    () => Array.from(new Set(enrichedRows.map((r) => r.stu.college))).sort(),
    [enrichedRows]
  );
  const years = useMemo(
    () => Array.from(new Set(enrichedRows.map((r) => r.stu.academicYear))).sort(),
    [enrichedRows]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedRows
      .filter(({ cand, stu }) => {
        if (q) {
          const hit =
            stu.fullName.toLowerCase().includes(q) ||
            stu.email.toLowerCase().includes(q) ||
            cand.applicationId.toLowerCase().includes(q);
          if (!hit) return false;
        }
        if (domainFilter !== 'All' && cand.domain !== domainFilter) return false;
        if (collegeFilter !== 'All' && stu.college !== collegeFilter) return false;
        if (yearFilter !== 'All' && stu.academicYear !== yearFilter) return false;
        if (dateFilter && cand.registrationDate !== dateFilter) return false;
        if (assessmentFilter !== 'All' && cand.assessmentStatus !== assessmentFilter) return false;
        if (selectionFilter !== 'All' && cand.selectionStatus !== selectionFilter) return false;
        if (roundFilter !== 'All' && cand.currentRound !== roundFilter) return false;
        if (campaignFilter !== 'All' && cand.campaignId !== campaignFilter) return false;
        return true;
      })
      .sort((a, b) => {
        const getVal = (row: typeof a) => {
          switch (sortField) {
            case 'applicationId':
              return row.cand.applicationId;
            case 'fullName':
              return row.stu.fullName;
            case 'domain':
              return row.cand.domain;
            case 'registrationDate':
              return row.cand.registrationDate;
            case 'selectionStatus':
              return row.cand.selectionStatus;
          }
        };
        const cmp = getVal(a).localeCompare(getVal(b));
        return sortDir === 'asc' ? cmp : -cmp;
      });
  }, [
    assessmentFilter,
    campaignFilter,
    collegeFilter,
    dateFilter,
    domainFilter,
    enrichedRows,
    roundFilter,
    search,
    selectionFilter,
    sortDir,
    sortField,
    yearFilter,
  ]);

  const paged = useMemo(() => {
    const start = (page - 1) * pageSize;
    return filtered.slice(start, start + pageSize);
  }, [filtered, page]);

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const toggleSelectAllPage = () => {
    const pageIds = paged.map((r) => r.cand.id);
    const allSelected = pageIds.every((id) => selectedIds.includes(id));
    if (allSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleExportCsv = () => {
    exportToCsv(
      `korlance-candidates-${new Date().toISOString().slice(0, 10)}.csv`,
      filtered,
      [
        { header: 'Application ID', accessor: (r) => r.cand.applicationId },
        { header: 'Student Name', accessor: (r) => r.stu.fullName },
        { header: 'Email', accessor: (r) => r.stu.email },
        { header: 'Phone', accessor: (r) => r.stu.phone },
        { header: 'College', accessor: (r) => r.stu.college },
        { header: 'Degree', accessor: (r) => r.stu.degree },
        { header: 'Academic Year', accessor: (r) => r.stu.academicYear },
        { header: 'Selected Domain', accessor: (r) => r.cand.domain },
        { header: 'Application Date', accessor: (r) => r.cand.registrationDate },
        { header: 'Current Round', accessor: (r) => r.cand.currentRound },
        { header: 'Assessment Status', accessor: (r) => r.cand.assessmentStatus },
        { header: 'Selection Status', accessor: (r) => r.cand.selectionStatus },
      ]
    );
  };

  const drawerData = drawerCandidateId
    ? enrichedRows.find((r) => r.cand.id === drawerCandidateId) ?? null
    : null;

  const baseRoute = roleScope === 'hr' ? '/hr' : '/admin';

  return (
    <div className="space-y-5">
      <PageHeader
        title="Candidate Management"
        subtitle="Filter, inspect, advance recruitment stages, and trigger automated demonstration email previews."
        breadcrumbs={[{ label: roleScope === 'hr' ? 'HR' : 'Admin' }, { label: 'Candidates' }]}
        actions={
          <>
            <div className="inline-flex rounded-lg border border-[#ded5e9] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === 'table'
                    ? 'bg-[#7c3aed] text-white'
                    : 'text-[#514a59] hover:bg-[#f1edf7]'
                }`}
              >
                <LayoutList className="h-3.5 w-3.5" />
                Table
              </button>
              <button
                type="button"
                onClick={() => setViewMode('board')}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  viewMode === 'board'
                    ? 'bg-[#7c3aed] text-white'
                    : 'text-[#514a59] hover:bg-[#f1edf7]'
                }`}
              >
                <Columns3 className="h-3.5 w-3.5" />
                Pipeline Board
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg border border-[#ded5e9] bg-white px-3.5 py-2 text-xs font-bold text-[#17131f] hover:bg-[#f1edf7]"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#7c3aed]" />
              {showFilters ? 'Hide Filters' : 'Filters'}
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-2 rounded-lg bg-[#7c3aed] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              <Download className="h-4 w-4" />
              Export CSV ({filtered.length})
            </button>
          </>
        }
      />

      {/* Search & Bulk Action Bar */}
      <div className="rounded-xl border border-[#eae6f0] bg-white p-4 space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#81798a]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search by student name, email, or APP ID..."
              className="w-full rounded-lg border border-[#ded5e9] bg-[#faf9fc] py-2 pl-9 pr-3 text-sm text-[#17131f] focus:border-[#7c3aed] focus:bg-white focus:outline-none"
            />
          </div>

          {selectedIds.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#c4b5fd] bg-[#faf7ff] px-3 py-2">
              <span className="text-xs font-bold text-[#671eb8]">
                {selectedIds.length} selected
              </span>
              <select
                aria-label="Bulk status selection"
                value={bulkStatus}
                onChange={(e) => setBulkStatus(e.target.value as SelectionStatus)}
                className="rounded-md border border-[#ded5e9] bg-white px-2.5 py-1 text-xs font-semibold text-[#17131f]"
              >
                {ALL_SELECTION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setConfirmBulkOpen(true)}
                className="rounded-md bg-[#7c3aed] px-3 py-1 text-xs font-bold text-white hover:bg-[#671eb8]"
              >
                Apply Bulk Status
              </button>
              <button
                type="button"
                onClick={() => setConfirmBulkDeleteOpen(true)}
                className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-3 py-1 text-xs font-bold text-white hover:bg-rose-700"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Selected
              </button>
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="text-xs font-semibold text-[#6f6878] hover:text-[#17131f]"
              >
                Clear
              </button>
            </div>
          )}
        </div>

        {/* Multi-criteria Filter Panel */}
        {showFilters && (
          <div className="grid grid-cols-1 gap-3 border-t border-[#eae6f0] pt-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-[11px] font-bold text-[#6f6878] mb-1">Domain</label>
              <select
                value={domainFilter}
                onChange={(e) => {
                  setDomainFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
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
              <label className="block text-[11px] font-bold text-[#6f6878] mb-1">College</label>
              <select
                value={collegeFilter}
                onChange={(e) => {
                  setCollegeFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="All">All Colleges</option>
                {colleges.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
                Academic Year
              </label>
              <select
                value={yearFilter}
                onChange={(e) => {
                  setYearFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="All">All Academic Years</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
                Application Date
              </label>
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => {
                  setDateFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
                Assessment Status
              </label>
              <select
                value={assessmentFilter}
                onChange={(e) => {
                  setAssessmentFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="All">All Assessment Statuses</option>
                {['Not Assigned', 'Scheduled', 'In Progress', 'Submitted', 'Evaluated', 'Expired'].map(
                  (s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  )
                )}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
                Selection Status
              </label>
              <select
                value={selectionFilter}
                onChange={(e) => {
                  setSelectionFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="All">All Selection Statuses</option>
                {ALL_SELECTION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6f6878] mb-1">
                Current Round
              </label>
              <select
                value={roundFilter}
                onChange={(e) => {
                  setRoundFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="All">All Rounds</option>
                {[
                  'Application Review',
                  'Round 1 Assessment',
                  'Round 2 Selection',
                  'Technical Interview',
                  'HR Interview',
                  'Final Offer / Onboarding',
                ].map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-bold text-[#6f6878] mb-1">Campaign</label>
              <select
                value={campaignFilter}
                onChange={(e) => {
                  setCampaignFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="All">All Campaigns</option>
                {state.campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
      </div>

      {/* Empty State / Table / Pipeline Board */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Filter}
          title="No candidates match current filters"
          description="Try clearing search keywords or adjusting domain, round, or status filters."
          action={
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setDomainFilter('All');
                setCollegeFilter('All');
                setYearFilter('All');
                setDateFilter('');
                setAssessmentFilter('All');
                setSelectionFilter('All');
                setRoundFilter('All');
                setCampaignFilter('All');
              }}
              className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white"
            >
              Reset All Filters
            </button>
          }
        />
      ) : viewMode === 'board' ? (
        /* ATS Pipeline Board View */
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
          {PIPELINE_COLUMNS.map((col) => {
            const colRows = filtered.filter((r) =>
              col.statuses.includes(r.cand.selectionStatus)
            );
            return (
              <div
                key={col.id}
                className="flex flex-col rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-3"
              >
                <div className="mb-3 flex items-center justify-between gap-2 px-1">
                  <h3 className="text-xs font-extrabold text-[#17131f]">{col.title}</h3>
                  <span className="rounded-full bg-white border border-[#ded5e9] px-2 py-0.5 font-mono text-[11px] font-bold text-[#671eb8]">
                    {colRows.length}
                  </span>
                </div>
                <div className="space-y-2.5 flex-1">
                  {colRows.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[#ded5e9] p-4 text-center text-[11px] text-[#81798a]">
                      No candidates in stage
                    </div>
                  ) : (
                    colRows.map(({ cand, stu }) => (
                      <div
                        key={cand.id}
                        className="rounded-xl border border-[#eae6f0] bg-white p-3 space-y-2 shadow-2xs hover:border-[#c4b5fd] transition-colors"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-mono text-[10px] font-bold text-[#671eb8]">
                              {cand.applicationId}
                            </p>
                            <button
                              type="button"
                              onClick={() => setDrawerCandidateId(cand.id)}
                              className="text-xs font-bold text-[#17131f] hover:text-[#7c3aed] text-left truncate block max-w-full"
                            >
                              {stu.fullName}
                            </button>
                          </div>
                        </div>
                        <p className="text-[11px] text-[#6f6878] truncate">{cand.domain}</p>
                        <div className="flex flex-wrap items-center justify-between gap-1.5 pt-1">
                          <StatusBadge label={cand.selectionStatus} className="text-[10px] px-2 py-0" />
                          {col.nextAction && cand.selectionStatus !== col.nextAction.status && (
                            <button
                              type="button"
                              onClick={() =>
                                updateCandidateStatus(cand.id, col.nextAction!.status)
                              }
                              className="inline-flex items-center gap-1 rounded-md bg-[#faf7ff] border border-[#c4b5fd] px-2 py-0.5 text-[10px] font-bold text-[#671eb8] hover:bg-[#7c3aed] hover:text-white transition-colors"
                            >
                              {col.nextAction.label}
                              <ArrowRight className="h-2.5 w-2.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Data Table (Desktop) + Cards (Mobile) */
        <div className="overflow-hidden rounded-xl border border-[#eae6f0] bg-white">
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="border-b border-[#eae6f0] bg-[#faf9fc] text-[10px] font-bold uppercase tracking-wider text-[#6f6878]">
                <tr>
                  <th className="px-1.5 py-2.5 w-7">
                    <input
                      type="checkbox"
                      aria-label="Select all on current page"
                      checked={
                        paged.length > 0 &&
                        paged.every((r) => selectedIds.includes(r.cand.id))
                      }
                      onChange={toggleSelectAllPage}
                      className="rounded border-[#ded5e9]"
                    />
                  </th>
                  <th className="px-1.5 py-2.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort('applicationId')}
                      className="inline-flex items-center gap-1 hover:text-[#17131f]"
                    >
                      App ID <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-1.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSort('fullName')}
                      className="inline-flex items-center gap-1 hover:text-[#17131f]"
                    >
                      Student <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-1.5 py-2.5">Education</th>
                  <th className="px-1.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSort('domain')}
                      className="inline-flex items-center gap-1 hover:text-[#17131f]"
                    >
                      Domain <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-1.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSort('registrationDate')}
                      className="inline-flex items-center gap-1 hover:text-[#17131f]"
                    >
                      Round &amp; Date <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-1.5 py-2.5">Assessment</th>
                  <th className="px-1.5 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggleSort('selectionStatus')}
                      className="inline-flex items-center gap-1 hover:text-[#17131f]"
                    >
                      Status <ArrowUpDown className="h-3 w-3" />
                    </button>
                  </th>
                  <th className="px-2 py-2.5 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eae6f0]">
                {paged.map(({ cand, stu }) => (
                  <tr
                    key={cand.id}
                    className="hover:bg-[#faf7ff]/60 transition-colors"
                  >
                    <td className="px-1.5 py-2.5">
                      <input
                        type="checkbox"
                        aria-label={`Select ${stu.fullName}`}
                        checked={selectedIds.includes(cand.id)}
                        onChange={() =>
                          setSelectedIds((prev) =>
                            prev.includes(cand.id)
                              ? prev.filter((id) => id !== cand.id)
                              : [...prev, cand.id]
                          )
                        }
                      />
                    </td>
                    <td className="px-1.5 py-2.5 font-mono text-[10px] font-semibold text-[#671eb8] whitespace-nowrap">
                      {cand.applicationId}
                    </td>
                    <td className="px-1.5 py-2.5 max-w-[126px]">
                      <button
                        type="button"
                        onClick={() => setDrawerCandidateId(cand.id)}
                        className="font-bold text-xs text-[#17131f] hover:text-[#7c3aed] text-left truncate block max-w-full"
                      >
                        {stu.fullName}
                      </button>
                      <div className="text-[10px] text-[#6f6878] truncate">{stu.email}</div>
                      <div className="text-[10px] text-[#81798a] truncate">{stu.phone}</div>
                    </td>
                    <td className="px-1.5 py-2.5 max-w-[116px]">
                      <div className="font-semibold text-[#17131f] truncate">{stu.college}</div>
                      <div className="text-[10px] text-[#6f6878] truncate">
                        {stu.degree} · {stu.academicYear}
                      </div>
                    </td>
                    <td className="px-1.5 py-2.5 max-w-[96px] font-semibold text-[#514a59]">
                      <span className="line-clamp-2 leading-tight">{cand.domain}</span>
                    </td>
                    <td className="px-1.5 py-2.5 max-w-[106px]">
                      <div className="font-semibold text-[#514a59] leading-tight">
                        {cand.currentRound}
                      </div>
                      <div className="text-[10px] text-[#81798a]">
                        {formatDate(cand.registrationDate)}
                      </div>
                    </td>
                    <td className="px-1.5 py-2.5">
                      <StatusBadge label={cand.assessmentStatus} className="px-1.5 py-0.5 text-[10px]" />
                    </td>
                    <td className="px-1.5 py-2.5">
                      <StatusBadge label={cand.selectionStatus} dot className="px-1.5 py-0.5 text-[10px]" />
                    </td>
                    <td className="px-2 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setDrawerCandidateId(cand.id)}
                          className="rounded-md border border-[#ded5e9] bg-white px-2 py-1 text-[10px] font-bold text-[#514a59] hover:bg-[#f1edf7]"
                        >
                          Inspect
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({
                              id: cand.id,
                              name: stu.fullName,
                              applicationId: cand.applicationId,
                            })
                          }
                          aria-label={`Delete ${stu.fullName}`}
                          title={`Delete ${stu.fullName}`}
                          className="rounded-md border border-rose-200 bg-rose-50 p-1.5 text-rose-600 hover:bg-rose-100 hover:text-rose-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate(`${baseRoute}/candidates/${cand.id}`)}
                          aria-label={`Open full profile for ${stu.fullName}`}
                          className="rounded-md bg-[#faf7ff] p-1.5 text-[#7c3aed] hover:bg-[#f1edf7]"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Responsive Cards */}
          <div className="divide-y divide-[#eae6f0] lg:hidden">
            {paged.map(({ cand, stu }) => (
              <div key={cand.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[11px] font-bold text-[#671eb8]">
                      {cand.applicationId}
                    </span>
                    <h3 className="text-sm font-bold text-[#17131f]">{stu.fullName}</h3>
                    <p className="text-xs text-[#6f6878]">{stu.email}</p>
                  </div>
                  <StatusBadge label={cand.selectionStatus} dot />
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-[#514a59]">
                  <div>Domain: {cand.domain}</div>
                  <div>Round: {cand.currentRound}</div>
                  <div className="truncate col-span-2">{stu.college}</div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setDrawerCandidateId(cand.id)}
                    className="rounded-lg border border-[#ded5e9] px-3 py-1.5 text-xs font-bold text-[#17131f]"
                  >
                    Inspect &amp; Decide
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setDeleteTarget({
                        id: cand.id,
                        name: stu.fullName,
                        applicationId: cand.applicationId,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(`${baseRoute}/candidates/${cand.id}`)}
                    className="rounded-lg bg-[#7c3aed] px-3 py-1.5 text-xs font-bold text-white"
                  >
                    Full Profile
                  </button>
                </div>
              </div>
            ))}
          </div>

          <Pagination
            currentPage={page}
            totalItems={filtered.length}
            pageSize={pageSize}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Slide-Over Quick Profile & Decision Drawer */}
      <SlideOverDrawer
        open={Boolean(drawerData)}
        onClose={() => setDrawerCandidateId(null)}
        title={drawerData ? drawerData.stu.fullName : 'Candidate'}
        subtitle={
          drawerData
            ? `${drawerData.cand.applicationId} · ${drawerData.cand.domain} · ${drawerData.stu.college}`
            : undefined
        }
      >
        {drawerData && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eae6f0] bg-[#faf7ff] p-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#6f6878]">
                  Current Selection Status
                </p>
                <div className="mt-1">
                  <StatusBadge label={drawerData.cand.selectionStatus} dot />
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => shareAssessmentLink(drawerData.cand.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#c4b5fd] bg-white px-3 py-2 text-xs font-bold text-[#671eb8] hover:bg-[#f1edf7]"
                >
                  <Link2 className="h-3.5 w-3.5" />
                  Share Test Link
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateCandidateStatus(
                      drawerData.cand.id,
                      'Selected for Round 2',
                      'Promoted to Round 2 from Candidate Drawer'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-3 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
                >
                  <UserCheck className="h-3.5 w-3.5" />
                  Select for Round 2
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setRound2Lock(drawerData.cand.id, !drawerData.cand.round2Unlocked)
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold ${
                    drawerData.cand.round2Unlocked
                      ? 'border-amber-300 bg-amber-50 text-amber-900'
                      : 'border-emerald-300 bg-emerald-50 text-emerald-900'
                  }`}
                >
                  {drawerData.cand.round2Unlocked ? (
                    <>
                      <Lock className="h-3.5 w-3.5" />
                      Lock Round 2
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3.5 w-3.5" />
                      Unlock Round 2
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => shareInterviewLink(drawerData.cand.id)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#130a24] px-3 py-2 text-xs font-bold text-white hover:bg-[#271845]"
                >
                  <Video className="h-3.5 w-3.5 text-[#c4b5fd]" />
                  Share Video Call Link
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDeleteTarget({
                      id: drawerData.cand.id,
                      name: drawerData.stu.fullName,
                      applicationId: drawerData.cand.applicationId,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete Student
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const id = drawerData.cand.id;
                    setDrawerCandidateId(null);
                    navigate(`${baseRoute}/candidates/${id}`);
                  }}
                  className="rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-bold text-[#17131f] hover:bg-[#f1edf7]"
                >
                  Open Full Profile
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="drawer-status-select"
                className="block text-xs font-bold text-[#514a59] mb-1.5"
              >
                Change Candidate Decision (Updates Profile, Timeline, Automation &amp; Student Portal)
              </label>
              <select
                id="drawer-status-select"
                value={drawerData.cand.selectionStatus}
                onChange={(e) =>
                  updateCandidateStatus(drawerData.cand.id, e.target.value as SelectionStatus)
                }
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-sm font-semibold text-[#17131f]"
              >
                {ALL_SELECTION_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-[#eae6f0] p-4 text-xs">
              <div>
                <span className="text-[#6f6878]">Email:</span>{' '}
                <strong className="text-[#17131f]">{drawerData.stu.email}</strong>
              </div>
              <div>
                <span className="text-[#6f6878]">Phone:</span>{' '}
                <strong className="text-[#17131f]">{drawerData.stu.phone}</strong>
              </div>
              <div>
                <span className="text-[#6f6878]">Degree:</span>{' '}
                <strong className="text-[#17131f]">
                  {drawerData.stu.degree} · {drawerData.stu.department}
                </strong>
              </div>
              <div>
                <span className="text-[#6f6878]">Round 1 Score:</span>{' '}
                <strong className="text-[#17131f]">
                  {drawerData.cand.round1Score !== undefined
                    ? `${drawerData.cand.round1Score}/${drawerData.cand.round1MaxScore}`
                    : 'Not evaluated'}
                </strong>
              </div>
              <div>
                <span className="text-[#6f6878]">Round 2 Status:</span>{' '}
                <strong className="text-[#17131f]">{drawerData.cand.round2Status}</strong>
              </div>
              <div>
                <span className="text-[#6f6878]">Final Decision:</span>{' '}
                <strong className="text-[#671eb8]">{drawerData.cand.finalDecision}</strong>
              </div>
            </div>

            {/* Interview & Scorecard Details inside Inspect Drawer */}
            {(() => {
              const candIvs = state.interviews.filter((i) => i.candidateId === drawerData.cand.id);
              const candEvals = state.evaluations.filter((e) => e.candidateId === drawerData.cand.id);
              if (candIvs.length === 0 && candEvals.length === 0) return null;
              return (
                <div className="rounded-xl border border-[#ded5e9] bg-[#faf7ff] p-4 space-y-2.5 text-xs">
                  <p className="font-bold text-[#17131f]">
                    Round 2 Interviews &amp; Scorecards
                  </p>
                  {candIvs.map((iv) => (
                    <div
                      key={iv.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#eae6f0] bg-white px-3 py-2"
                    >
                      <div>
                        <span className="font-bold text-[#17131f]">{iv.round}</span>
                        <span className="ml-2 text-[#514a59]">
                          {iv.date} · {formatTime12(iv.time)} IST
                        </span>
                      </div>
                      <StatusBadge label={iv.status} dot />
                    </div>
                  ))}
                  {candEvals.map((ev) => (
                    <div
                      key={ev.id}
                      className="rounded-lg border border-emerald-200 bg-emerald-50/60 px-3 py-2 space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <strong className="text-emerald-950">
                          Scorecard: {ev.averageScore}/10
                        </strong>
                        <StatusBadge label={ev.recommendation} />
                      </div>
                      <p className="text-[#514a59] italic">&ldquo;{ev.remarks}&rdquo;</p>
                    </div>
                  ))}
                </div>
              );
            })()}

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#514a59]">Add Internal Note</label>
              <div className="flex gap-2">
                <input
                  value={quickNote}
                  onChange={(e) => setQuickNote(e.target.value)}
                  placeholder="Enter HR or evaluation observation..."
                  className="flex-1 rounded-lg border border-[#ded5e9] px-3 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!quickNote.trim()) return;
                    addCandidateNote(drawerData.cand.id, quickNote);
                    setQuickNote('');
                  }}
                  className="rounded-lg bg-[#130a24] px-3 py-2 text-xs font-bold text-white"
                >
                  Save Note
                </button>
              </div>
              {drawerData.cand.notes.length > 0 && (
                <ul className="space-y-1.5 pt-1">
                  {drawerData.cand.notes.map((n, i) => (
                    <li
                      key={i}
                      className="rounded-lg bg-[#faf9fc] border border-[#eae6f0] px-3 py-2 text-xs text-[#514a59]"
                    >
                      {n}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#6f6878] mb-3">
                Candidate Activity Timeline
              </h3>
              <div className="space-y-3">
                {state.activities
                  .filter((a) => a.candidateId === drawerData.cand.id)
                  .map((act) => (
                    <div key={act.id} className="border-l-2 border-[#c4b5fd] pl-3 text-xs">
                      <p className="font-bold text-[#17131f]">{act.title}</p>
                      <p className="text-[#514a59] mt-0.5">{act.description}</p>
                      <p className="text-[11px] text-[#81798a] mt-0.5">
                        {act.actor} · {formatDateTime(act.timestamp)}
                      </p>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <ConfirmDialog
        open={confirmBulkOpen}
        onCancel={() => setConfirmBulkOpen(false)}
        onConfirm={() => {
          bulkUpdateCandidateStatus(selectedIds, bulkStatus);
          setSelectedIds([]);
          setConfirmBulkOpen(false);
        }}
        title="Confirm Bulk Status Update"
        message={`Apply "${bulkStatus}" to ${selectedIds.length} selected candidate(s)? Active automation rules will generate demonstration email previews accordingly.`}
        confirmLabel="Update All Selected"
      />

      <ConfirmDialog
        open={confirmBulkDeleteOpen}
        onCancel={() => {
          if (!deletingBusy) setConfirmBulkDeleteOpen(false);
        }}
        onConfirm={async () => {
          if (deletingBusy || selectedIds.length === 0) return;
          setDeletingBusy(true);
          try {
            const deletedIds = [...selectedIds];
            await bulkDeleteCandidates(deletedIds);
            if (drawerCandidateId && deletedIds.includes(drawerCandidateId)) {
              setDrawerCandidateId(null);
            }
            setSelectedIds([]);
            setConfirmBulkDeleteOpen(false);
          } finally {
            setDeletingBusy(false);
          }
        }}
        title="Delete Selected Students"
        message={`Permanently delete ${selectedIds.length} selected student record(s)? This removes their application, test attempts, results, interview rooms, and logs from the database and cannot be undone.`}
        confirmLabel={deletingBusy ? 'Deleting...' : `Delete ${selectedIds.length} Student(s)`}
        destructive
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onCancel={() => {
          if (!deletingBusy) setDeleteTarget(null);
        }}
        onConfirm={async () => {
          if (!deleteTarget || deletingBusy) return;
          setDeletingBusy(true);
          try {
            const targetId = deleteTarget.id;
            await deleteCandidate(targetId, deleteTarget.name);
            setSelectedIds((prev) => prev.filter((id) => id !== targetId));
            if (drawerCandidateId === targetId) {
              setDrawerCandidateId(null);
            }
            setDeleteTarget(null);
          } finally {
            setDeletingBusy(false);
          }
        }}
        title="Delete Student Record"
        message={
          deleteTarget
            ? `Permanently delete ${deleteTarget.name} (${deleteTarget.applicationId})? All test attempts, scores, interviews, and email logs for this student will be removed.`
            : ''
        }
        confirmLabel={deletingBusy ? 'Deleting...' : 'Delete Permanently'}
        destructive
      />
    </div>
  );
};
