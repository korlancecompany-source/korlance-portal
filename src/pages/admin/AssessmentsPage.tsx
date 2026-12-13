import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Camera, Clock, ClipboardList, Maximize2, Plus, Search } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { Assessment } from '@/types/portal';

export const AssessmentsPage: React.FC = () => {
  const { state, updateAssessment } = usePortal();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('All');

  const domains = useMemo(
    () => Array.from(new Set(state.assessments.map((a) => a.domain))),
    [state.assessments]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.assessments.filter((a) => {
      if (domainFilter !== 'All' && a.domain !== domainFilter) return false;
      if (q && !a.title.toLowerCase().includes(q) && !a.domain.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [domainFilter, search, state.assessments]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessments & Examinations"
        subtitle="Configure examination blueprints, proctoring rules, timers, and question allocations."
        breadcrumbs={[{ label: 'Admin', to: '/admin/dashboard' }, { label: 'Assessments' }]}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/admin/question-bank')}
              className="rounded-lg border border-[#ded5e9] bg-white px-3.5 py-2 text-xs font-bold text-[#17131f] hover:bg-[#f1edf7]"
            >
              Manage Question Bank ({state.questions.length})
            </button>
            <button
              type="button"
              onClick={() => navigate('/admin/assessments/new')}
              className="inline-flex items-center gap-2 rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              <Plus className="h-4 w-4" />
              Create Assessment
            </button>
          </>
        }
      />

      <div className="flex flex-col gap-3 rounded-xl border border-[#eae6f0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#81798a]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search assessments..."
            className="w-full rounded-lg border border-[#ded5e9] bg-[#faf9fc] py-1.5 pl-9 pr-3 text-xs focus:border-[#7c3aed] focus:bg-white focus:outline-none"
          />
        </div>
        <select
          aria-label="Filter by domain"
          value={domainFilter}
          onChange={(e) => setDomainFilter(e.target.value)}
          className="rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-semibold"
        >
          <option value="All">All Domains</option>
          {domains.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No assessments found"
          description="Create a new assessment blueprint or adjust your domain filter."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((asm) => {
            const campaign = state.campaigns.find((c) => c.id === asm.campaignId);
            return (
              <div
                key={asm.id}
                className="flex flex-col justify-between rounded-xl border border-[#eae6f0] bg-white p-5 hover:border-[#c4b5fd] transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#671eb8]">
                        {asm.domain} · {asm.round}
                      </span>
                      <h3 className="mt-1 text-base font-bold text-[#17131f]">{asm.title}</h3>
                    </div>
                    <StatusBadge label={asm.status} dot />
                  </div>
                  <p className="mt-2 text-xs text-[#514a59] leading-relaxed">{asm.description}</p>
                  {campaign && (
                    <p className="mt-2 text-[11px] font-semibold text-[#6f6878]">
                      Campaign: {campaign.name}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap gap-2 text-[11px] font-semibold text-[#514a59]">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#faf9fc] border border-[#eae6f0] px-2.5 py-1">
                      <Clock className="h-3.5 w-3.5 text-[#7c3aed]" />
                      {asm.durationMinutes} mins
                    </span>
                    <span className="rounded-md bg-[#faf9fc] border border-[#eae6f0] px-2.5 py-1">
                      {asm.questionIds.length} Questions · {asm.totalMarks} Marks (Pass {asm.passPercentage}%)
                    </span>
                    {asm.requireCamera && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#faf7ff] border border-[#e2dce9] px-2.5 py-1 text-[#671eb8]">
                        <Camera className="h-3.5 w-3.5" />
                        Camera Check
                      </span>
                    )}
                    {asm.requireFullscreen && (
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#faf7ff] border border-[#e2dce9] px-2.5 py-1 text-[#671eb8]">
                        <Maximize2 className="h-3.5 w-3.5" />
                        Full-Screen
                      </span>
                    )}
                  </div>
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#eae6f0] pt-4 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[#6f6878]">
                    <Calendar className="h-3.5 w-3.5" />
                    {asm.startDate} to {asm.endDate}
                  </span>
                  <select
                    aria-label={`Change status for ${asm.title}`}
                    value={asm.status}
                    onChange={(e) =>
                      updateAssessment({
                        ...asm,
                        status: e.target.value as Assessment['status'],
                      })
                    }
                    className="rounded-lg border border-[#ded5e9] bg-[#faf9fc] px-2.5 py-1 text-xs font-bold text-[#17131f]"
                  >
                    {(['Draft', 'Scheduled', 'Active', 'Completed'] as Assessment['status'][]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      )
                    )}
                  </select>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
