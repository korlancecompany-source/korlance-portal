import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, FolderKanban, Plus, Search, Users } from 'lucide-react';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { CampaignStatus } from '@/types/portal';
import { formatDate } from '@/utils/format';

const STATUS_TABS: ('All' | CampaignStatus)[] = [
  'All',
  'Active',
  'Upcoming',
  'Draft',
  'Completed',
  'Archived',
];

export const CampaignsPage: React.FC = () => {
  const { state, updateCampaignStatus } = usePortal();
  const navigate = useNavigate();

  const [statusFilter, setStatusFilter] = useState<'All' | CampaignStatus>('All');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.campaigns.filter((c) => {
      if (statusFilter !== 'All' && c.status !== statusFilter) return false;
      if (q) {
        return (
          c.name.toLowerCase().includes(q) ||
          c.referenceId.toLowerCase().includes(q) ||
          c.domain.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [search, state.campaigns, statusFilter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessment Campaigns"
        subtitle="Manage multi-round internship sprint campaigns, registration windows, and eligibility cohorts."
        breadcrumbs={[{ label: 'Admin', to: '/admin/dashboard' }, { label: 'Campaigns' }]}
        actions={
          <button
            type="button"
            onClick={() => navigate('/admin/campaigns/new')}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
          >
            <Plus className="h-4 w-4" />
            Create Campaign
          </button>
        }
      />

      {/* Tabs & Search */}
      <div className="flex flex-col gap-3 rounded-xl border border-[#eae6f0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors ${
                statusFilter === tab
                  ? 'bg-[#7c3aed] text-white'
                  : 'bg-[#faf9fc] text-[#514a59] hover:bg-[#f1edf7]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#81798a]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search campaign name or ID..."
            className="w-full rounded-lg border border-[#ded5e9] bg-[#faf9fc] py-1.5 pl-9 pr-3 text-xs focus:border-[#7c3aed] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Campaign Cards */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderKanban}
          title="No campaigns found"
          description="Create a new campaign using the multi-step wizard or clear your status filter."
          action={
            <button
              type="button"
              onClick={() => navigate('/admin/campaigns/new')}
              className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white"
            >
              Launch Campaign Wizard
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          {filtered.map((cmp) => {
            const candidateCount = state.candidates.filter(
              (c) => c.campaignId === cmp.id
            ).length;
            const assessmentCount = state.assessments.filter(
              (a) => a.campaignId === cmp.id
            ).length;

            return (
              <div
                key={cmp.id}
                className="flex flex-col justify-between rounded-xl border border-[#eae6f0] bg-white p-5 hover:border-[#c4b5fd] transition-colors"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <span className="font-mono text-[11px] font-bold text-[#671eb8]">
                        {cmp.referenceId}
                      </span>
                      <h3 className="mt-1 text-base font-bold text-[#17131f]">{cmp.name}</h3>
                    </div>
                    <StatusBadge label={cmp.status} dot />
                  </div>

                  <p className="mt-2 text-xs text-[#514a59] leading-relaxed">{cmp.description}</p>

                  <div className="mt-4 flex flex-wrap gap-2 text-[11px]">
                    <span className="rounded-md bg-[#faf7ff] border border-[#e2dce9] px-2.5 py-1 font-semibold text-[#671eb8]">
                      Domain: {cmp.domain}
                    </span>
                    <span className="rounded-md bg-[#faf9fc] border border-[#eae6f0] px-2.5 py-1 font-semibold text-[#514a59]">
                      Dept: {cmp.department}
                    </span>
                  </div>
                </div>

                <div className="mt-5 border-t border-[#eae6f0] pt-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex flex-wrap items-center gap-4 text-[#514a59]">
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-[#7c3aed]" />
                      {formatDate(cmp.registrationStart)} – {formatDate(cmp.registrationEnd)}
                    </span>
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      <Users className="h-3.5 w-3.5 text-[#7c3aed]" />
                      {candidateCount} candidates
                    </span>
                    <span className="font-semibold">
                      {assessmentCount} assessments · {cmp.rounds.length} round(s)
                    </span>
                  </div>

                  <select
                    aria-label={`Change status for ${cmp.name}`}
                    value={cmp.status}
                    onChange={(e) =>
                      updateCampaignStatus(cmp.id, e.target.value as CampaignStatus)
                    }
                    className="rounded-lg border border-[#ded5e9] bg-[#faf9fc] px-2.5 py-1 text-xs font-bold text-[#17131f]"
                  >
                    {(['Draft', 'Upcoming', 'Active', 'Completed', 'Archived'] as CampaignStatus[]).map(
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
