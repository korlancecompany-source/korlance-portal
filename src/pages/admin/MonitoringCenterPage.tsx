import React, { useMemo, useState } from 'react';
import { Eye, Filter, Info, ShieldAlert } from 'lucide-react';
import { SlideOverDrawer } from '@/components/shared/Modal';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { ActivityEvent, EventReviewStatus } from '@/types/portal';
import { formatDateTime } from '@/utils/format';

export const MonitoringCenterPage: React.FC = () => {
  const { state, updateEventReviewStatus, updateProctoringRecordReview } = usePortal();

  const [tab, setTab] = useState<'sessions' | 'events'>('sessions');
  const [statusFilter, setStatusFilter] = useState('All');
  const [eventTypeFilter, setEventTypeFilter] = useState('All');
  const [candidateFilter, setCandidateFilter] = useState('All');
  const [campaignFilter, setCampaignFilter] = useState('All');
  const [dateFilter, setDateFilter] = useState('');
  const [reviewFilter, setReviewFilter] = useState('All');

  const [selectedEvent, setSelectedEvent] = useState<ActivityEvent | null>(null);
  const [adminRemarks, setAdminRemarks] = useState('');

  const filteredSessions = useMemo(() => {
    return state.proctoringRecords.filter((rec) => {
      if (statusFilter !== 'All' && rec.monitoringStatus !== statusFilter) return false;
      return true;
    });
  }, [state.proctoringRecords, statusFilter]);

  const eventTypes = useMemo(
    () => Array.from(new Set(state.activities.map((a) => a.type))),
    [state.activities]
  );

  const filteredEvents = useMemo(() => {
    return state.activities.filter((ev) => {
      if (eventTypeFilter !== 'All' && ev.type !== eventTypeFilter) return false;
      if (candidateFilter !== 'All' && ev.candidateId !== candidateFilter) return false;
      if (campaignFilter !== 'All' && ev.campaignId !== campaignFilter) return false;
      if (dateFilter && !ev.timestamp.startsWith(dateFilter)) return false;
      if (reviewFilter !== 'All' && ev.reviewStatus !== reviewFilter) return false;
      return true;
    });
  }, [
    campaignFilter,
    candidateFilter,
    dateFilter,
    eventTypeFilter,
    reviewFilter,
    state.activities,
  ]);

  const openEventDrawer = (ev: ActivityEvent) => {
    setSelectedEvent(ev);
    setAdminRemarks(ev.adminRemarks ?? '');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Monitoring & Activity Center"
        subtitle="Inspect browser visibility/full-screen events, camera permission checks, and candidate activity timelines."
        breadcrumbs={[{ label: 'Admin', to: '/admin/dashboard' }, { label: 'Monitoring' }]}
      />

      {/* Transparent Proctoring Scope & Limitations Banner */}
      <div className="rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-4 space-y-2">
        <div className="flex items-center gap-2 text-xs font-extrabold text-[#671eb8]">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          PROCTORING PROTOTYPE TRANSPARENCY &amp; LIMITATIONS
        </div>
        <div className="grid grid-cols-1 gap-3 text-xs text-[#514a59] md:grid-cols-3">
          <div className="rounded-lg bg-white border border-[#eae6f0] p-3">
            <p className="font-bold text-[#17131f]">1. Actual Browser Events</p>
            <p className="mt-1">
              Tab visibility changes, full-screen exits/entries, and camera permission states
              captured during local exam attempts.
            </p>
          </div>
          <div className="rounded-lg bg-white border border-[#eae6f0] p-3">
            <p className="font-bold text-[#17131f]">2. Local Webcam Check Only</p>
            <p className="mt-1">
              Webcam preview runs strictly in the student&apos;s browser. No video is recorded,
              uploaded, or analyzed by AI face detection.
            </p>
          </div>
          <div className="rounded-lg bg-white border border-[#eae6f0] p-3">
            <p className="font-bold text-[#17131f]">3. Human Review Policy</p>
            <p className="mt-1">
              Candidates are never auto-rejected from a browser event. Reviewers inspect context and
              record remarks manually.
            </p>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-[#eae6f0] bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('sessions')}
            className={`rounded-lg px-4 py-2 text-xs font-bold ${
              tab === 'sessions'
                ? 'bg-[#7c3aed] text-white'
                : 'text-[#514a59] hover:bg-[#faf9fc]'
            }`}
          >
            Exam Monitoring Sessions ({state.proctoringRecords.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('events')}
            className={`rounded-lg px-4 py-2 text-xs font-bold ${
              tab === 'events' ? 'bg-[#7c3aed] text-white' : 'text-[#514a59] hover:bg-[#faf9fc]'
            }`}
          >
            Activity Event Log ({state.activities.length})
          </button>
        </div>

        {tab === 'sessions' && (
          <select
            aria-label="Filter monitoring status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-semibold"
          >
            <option value="All">All Monitoring Statuses</option>
            {[
              'Not Started',
              'Camera Permission Pending',
              'Active',
              'Submitted',
              'Interrupted',
              'Requires Review',
            ].map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        )}
      </div>

      {tab === 'sessions' ? (
        <div className="overflow-hidden rounded-xl border border-[#eae6f0] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#eae6f0] bg-[#faf9fc] text-[11px] font-bold uppercase tracking-wider text-[#6f6878]">
                <tr>
                  <th className="px-4 py-3">Candidate</th>
                  <th className="px-3 py-3">Assessment</th>
                  <th className="px-3 py-3">Start Time / Duration</th>
                  <th className="px-3 py-3">Camera</th>
                  <th className="px-3 py-3">Monitoring Status</th>
                  <th className="px-3 py-3">Alerts</th>
                  <th className="px-3 py-3">Review Status</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#eae6f0]">
                {filteredSessions.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#faf7ff]/60">
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#17131f]">{rec.candidateName}</p>
                      <p className="font-mono text-[11px] text-[#671eb8]">{rec.applicationId}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-[#17131f]">{rec.assessmentTitle}</p>
                      <p className="text-[11px] text-[#6f6878]">{rec.latestEventSummary}</p>
                    </td>
                    <td className="px-3 py-3 whitespace-nowrap text-[#514a59]">
                      <div>
                        {rec.testStartTime === '—' ? 'Not Started' : formatDateTime(rec.testStartTime)}
                      </div>
                      <div className="text-[11px] text-[#81798a]">{rec.durationMinutes} min</div>
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge label={rec.cameraPermission} />
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge label={rec.monitoringStatus} dot />
                    </td>
                    <td className="px-3 py-3 font-bold text-[#17131f]">{rec.alertCount}</td>
                    <td className="px-3 py-3">
                      <StatusBadge label={rec.reviewStatus} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <select
                        aria-label={`Review status for ${rec.candidateName}`}
                        value={rec.reviewStatus}
                        onChange={(e) =>
                          updateProctoringRecordReview(rec.id, e.target.value as EventReviewStatus)
                        }
                        className="rounded-lg border border-[#ded5e9] bg-[#faf9fc] px-2.5 py-1 text-xs font-bold"
                      >
                        <option value="Pending">Pending</option>
                        <option value="Reviewed">Reviewed</option>
                        <option value="Cleared">Cleared</option>
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Event Filters */}
          <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#eae6f0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-5">
            <select
              aria-label="Filter by event type"
              value={eventTypeFilter}
              onChange={(e) => setEventTypeFilter(e.target.value)}
              className="rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="All">All Event Types</option>
              {eventTypes.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter by candidate"
              value={candidateFilter}
              onChange={(e) => setCandidateFilter(e.target.value)}
              className="rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="All">All Candidates</option>
              {state.candidates.map((c) => {
                const stu = state.students.find((s) => s.id === c.studentId);
                return (
                  <option key={c.id} value={c.id}>
                    {stu?.fullName ?? c.applicationId}
                  </option>
                );
              })}
            </select>
            <select
              aria-label="Filter by campaign"
              value={campaignFilter}
              onChange={(e) => setCampaignFilter(e.target.value)}
              className="rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="All">All Campaigns</option>
              {state.campaigns.map((cmp) => (
                <option key={cmp.id} value={cmp.id}>
                  {cmp.name}
                </option>
              ))}
            </select>
            <input
              type="date"
              aria-label="Filter by date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
            />
            <select
              aria-label="Filter by review status"
              value={reviewFilter}
              onChange={(e) => setReviewFilter(e.target.value)}
              className="rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs"
            >
              <option value="All">All Review Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Reviewed">Reviewed</option>
              <option value="Cleared">Cleared</option>
            </select>
          </div>

          <div className="space-y-2.5">
            {filteredEvents.map((ev) => {
              const stu = state.students.find((s) => s.id === ev.studentId);
              return (
                <div
                  key={ev.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#eae6f0] bg-white p-4 sm:flex-row sm:items-center sm:justify-between hover:border-[#c4b5fd]"
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-extrabold text-[#17131f]">{ev.title}</span>
                      <StatusBadge label={ev.category} />
                      <StatusBadge label={ev.reviewStatus} />
                      <span className="rounded bg-[#f1edf7] px-2 py-0.5 text-[10px] font-bold text-[#514a59]">
                        {ev.sourceType === 'browser_event'
                          ? 'Browser Event'
                          : ev.sourceType === 'demo_simulation'
                          ? 'Demo Data'
                          : 'User Action'}
                      </span>
                    </div>
                    <p className="text-xs text-[#514a59]">{ev.description}</p>
                    <p className="text-[11px] text-[#81798a]">
                      {stu?.fullName ?? 'Candidate'} · {ev.actor} · {formatDateTime(ev.timestamp)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => openEventDrawer(ev)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-bold text-[#17131f] hover:bg-[#f1edf7] shrink-0"
                  >
                    <Eye className="h-3.5 w-3.5 text-[#7c3aed]" />
                    Inspect &amp; Review
                  </button>
                </div>
              );
            })}
            {filteredEvents.length === 0 && (
              <div className="rounded-xl border border-dashed border-[#ded5e9] bg-white p-8 text-center text-xs text-[#6f6878]">
                <Filter className="mx-auto h-5 w-5 text-[#7c3aed] mb-2" />
                No activity events match the selected filters.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Detailed Event Drawer */}
      <SlideOverDrawer
        open={Boolean(selectedEvent)}
        onClose={() => setSelectedEvent(null)}
        title="Activity Event Details"
        subtitle={selectedEvent ? `${selectedEvent.type} · ${formatDateTime(selectedEvent.timestamp)}` : ''}
      >
        {selectedEvent && (
          <div className="space-y-5 text-xs">
            <div className="rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-sm text-[#17131f]">{selectedEvent.title}</span>
                <StatusBadge label={selectedEvent.category} />
              </div>
              <p className="text-[#514a59] leading-relaxed">{selectedEvent.description}</p>
              <div className="pt-2 border-t border-[#eae6f0] flex flex-wrap gap-4 text-[#6f6878]">
                <span>Actor: {selectedEvent.actor}</span>
                <span>Source: {selectedEvent.sourceType}</span>
                <span>Current Review: {selectedEvent.reviewStatus}</span>
              </div>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-sky-200 bg-sky-50 p-3 text-sky-900">
              <Info className="h-4 w-4 shrink-0 mt-0.5" />
              <span>
                Reminder: Browser events alone never trigger automatic rejection. Use remarks below
                for human review documentation.
              </span>
            </div>

            <div className="space-y-2">
              <label className="block font-bold text-[#514a59]">Admin Review Remarks</label>
              <textarea
                rows={4}
                value={adminRemarks}
                onChange={(e) => setAdminRemarks(e.target.value)}
                placeholder="Document context or follow-up check..."
                className="w-full rounded-lg border border-[#ded5e9] p-3 text-xs"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {(['Reviewed', 'Cleared', 'Pending'] as EventReviewStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => {
                    updateEventReviewStatus(selectedEvent.id, st, adminRemarks);
                    setSelectedEvent(null);
                  }}
                  className={`rounded-lg px-4 py-2 text-xs font-bold ${
                    st === 'Cleared'
                      ? 'bg-emerald-600 text-white'
                      : st === 'Reviewed'
                      ? 'bg-[#7c3aed] text-white'
                      : 'border border-[#ded5e9] bg-white text-[#514a59]'
                  }`}
                >
                  Mark as {st}
                </button>
              ))}
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
};
