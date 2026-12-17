import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  FileSpreadsheet,
  Link2,
  Lock,
  Mail,
  RotateCcw,
  Unlock,
  UserCheck,
  Users,
  Video,
} from 'lucide-react';
import { MetricCard } from '@/components/shared/MetricCard';
import { Modal } from '@/components/shared/Modal';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { Candidate } from '@/types/portal';
import { formatDateTime, formatTime12, TIME_SLOTS_12H } from '@/utils/format';

export const HrDashboardPage: React.FC = () => {
  const {
    state,
    session,
    updateCandidateStatus,
    unlockRound2AndSchedule,
    reviewRetestRequest,
    shareAssessmentLink,
    shareInterviewLink,
  } = usePortal();
  const navigate = useNavigate();

  const pendingRetestRequests = state.retestRequests.filter(
    (r) => r.status === 'Pending HR Review'
  );

  const [unlockModalCandidate, setUnlockModalCandidate] = useState<Candidate | null>(null);
  const [schedDate, setSchedDate] = useState('2026-12-14');
  const [schedTime, setSchedTime] = useState('15:00');
  const [schedRound, setSchedRound] = useState<'HR Interview' | 'Technical Interview'>(
    'HR Interview'
  );
  const [schedInterviewerId, setSchedInterviewerId] = useState(
    state.staffUsers.find((u) => u.role === 'hr')?.id ?? state.staffUsers[0]?.id ?? ''
  );

  const assignedCandidates = useMemo(() => {
    const mine = state.candidates.filter((c) => c.assignedHrId === session.userId);
    return mine.length > 0 ? mine : state.candidates;
  }, [session.userId, state.candidates]);

  const requiringReview = assignedCandidates.filter((c) =>
    ['Registered', 'Round 1 Completed', 'Assessment Scheduled', 'Assessment Submitted'].includes(
      c.selectionStatus
    )
  );
  const shortlisted = assignedCandidates.filter((c) => c.round2Unlocked);
  const upcomingInterviews = state.interviews.filter((i) =>
    ['Scheduled', 'Pending', 'Rescheduled'].includes(i.status)
  );
  const completedInterviews = state.interviews.filter((i) => i.status === 'Completed');
  const pendingFeedback = state.interviews.filter(
    (i) => i.status !== 'Completed' && i.status !== 'Cancelled'
  );

  const handleConfirmUnlockAndSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockModalCandidate) return;

    unlockRound2AndSchedule({
      candidateId: unlockModalCandidate.id,
      round: schedRound,
      interviewerId: schedInterviewerId,
      date: schedDate,
      time: schedTime,
    });
    setUnlockModalCandidate(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="HR & Recruitment Workspace"
        subtitle="Review Round 1 marks, unlock Round 2 for eligible students, schedule 12-hour AM/PM interview slots, and conduct live video interviews."
        breadcrumbs={[{ label: 'HR' }, { label: 'Dashboard' }]}
        actions={
          <>
            <button
              type="button"
              onClick={() => navigate('/hr/bulk-import')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#c4b5fd] bg-[#faf7ff] px-3.5 py-2 text-xs font-bold text-[#671eb8] hover:bg-[#f1edf7]"
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              Excel Bulk Import
            </button>
            <button
              type="button"
              onClick={() => navigate('/hr/shortlisting')}
              className="rounded-lg border border-[#ded5e9] bg-white px-3.5 py-2 text-xs font-bold text-[#17131f] hover:bg-[#f1edf7]"
            >
              Marks &amp; Round 2 Unlock ({requiringReview.length})
            </button>
            <button
              type="button"
              onClick={() => navigate('/hr/interviews')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              <Video className="h-3.5 w-3.5" />
              Video Interviews ({upcomingInterviews.length})
            </button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <MetricCard
          label="Assigned Candidates"
          value={assignedCandidates.length}
          icon={Users}
          accent="violet"
          onClick={() => navigate('/hr/candidates')}
        />
        <MetricCard
          label="Requiring Review"
          value={requiringReview.length}
          icon={ClipboardList}
          accent="amber"
          onClick={() => navigate('/hr/shortlisting')}
        />
        <MetricCard
          label="Round 2 Unlocked"
          value={shortlisted.length}
          icon={UserCheck}
          accent="emerald"
        />
        <MetricCard
          label="Interview Schedules"
          value={upcomingInterviews.length}
          icon={Calendar}
          accent="sky"
          onClick={() => navigate('/hr/interviews')}
        />
        <MetricCard
          label="Pending Interview Feedback"
          value={pendingFeedback.length}
          icon={Clock}
          accent="slate"
        />
      </div>

      {/* Retest Requests & Attendance Monitoring Queue */}
      <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#17131f] flex items-center gap-2">
              <RotateCcw className="h-4 w-4 text-[#7c3aed]" />
              Retest Requests &amp; Attended Test Inspection
            </h2>
            <p className="text-xs text-[#6f6878]">
              Review student in-time, questions attended, QnA/Coding/Behaviour marks, and approve
              retest invitations.
            </p>
          </div>
          <StatusBadge
            label={`${pendingRetestRequests.length} Pending`}
            tone={pendingRetestRequests.length > 0 ? 'warning' : 'success'}
          />
        </div>

        {state.retestRequests.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#ded5e9] bg-[#faf9fc] p-4 text-xs text-[#6f6878]">
            No accidental exit or network retest requests submitted yet. When a student submits a
            retest request during or after Round 1, their in-time, attendance count, and full marks
            breakdown appear here for 1-click retest mail approval.
          </p>
        ) : (
          <div className="space-y-3">
            {state.retestRequests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col gap-3 rounded-xl border border-[#eae6f0] bg-[#faf9fc] p-4 lg:flex-row lg:items-center lg:justify-between text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-[#671eb8]">{req.applicationId}</span>
                    <strong className="text-[#17131f]">{req.studentName}</strong>
                    <StatusBadge label={req.reasonCategory} tone="warning" />
                    <StatusBadge
                      label={req.status}
                      tone={
                        req.status === 'Approved & Mail Sent'
                          ? 'success'
                          : req.status === 'Declined'
                          ? 'danger'
                          : 'warning'
                      }
                    />
                  </div>
                  <p className="text-[#514a59]">
                    Course: <strong>{req.course}</strong> · In-Time:{' '}
                    <span className="font-mono">{formatDateTime(req.joinedAt)}</span> · Attended:{' '}
                    <strong>
                      {req.questionsAttempted}/{req.totalQuestions}
                    </strong>{' '}
                    · Warnings: <strong>{req.warningsCount}</strong>
                  </p>
                  <p className="text-[#671eb8] font-semibold">
                    Marks — QnA: {req.qnaScore}/{req.qnaMaxScore} · Coding: {req.codingScore}/
                    {req.codingMaxScore} · Behaviour: {req.behaviourScore}/10 · Total:{' '}
                    {req.totalScore}/{req.maxScore}
                  </p>
                  <p className="text-[#514a59] italic">&ldquo;{req.studentNote}&rdquo;</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {req.status === 'Pending HR Review' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => reviewRetestRequest({ requestId: req.id, approve: true })}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Approve Retest &amp; Send Mail
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          reviewRetestRequest({
                            requestId: req.id,
                            approve: false,
                            hrNote: 'Declined after HR review.',
                          })
                        }
                        className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700"
                      >
                        Decline
                      </button>
                    </>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                      <CheckCircle2 className="h-4 w-4" />
                      {req.status}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#17131f]">
              Review Marks &amp; Unlock Round 2
            </h2>
            <button
              type="button"
              onClick={() => navigate('/hr/shortlisting')}
              className="text-xs font-bold text-[#7c3aed] hover:underline"
            >
              Open Full Queue
            </button>
          </div>
          <div className="space-y-2.5">
            {requiringReview.slice(0, 6).map((cand) => {
              const stu = state.students.find((s) => s.id === cand.studentId);
              const pct =
                cand.round1Score !== undefined && cand.round1MaxScore
                  ? Math.round((cand.round1Score / cand.round1MaxScore) * 100)
                  : null;

              return (
                <div
                  key={cand.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#eae6f0] p-3 text-xs"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <p className="font-bold text-[#17131f]">
                        {stu?.fullName}{' '}
                        <span className="font-mono text-[#671eb8]">({cand.applicationId})</span>
                      </p>
                      <StatusBadge
                        label={cand.round2Unlocked ? 'R2 Unlocked' : 'R2 Locked'}
                        tone={cand.round2Unlocked ? 'success' : 'warning'}
                      />
                    </div>
                    <p className="text-[#6f6878] mt-0.5">
                      {cand.domain} ·{' '}
                      {pct !== null ? (
                        <strong className="text-[#671eb8]">
                          Marks: {cand.round1Score}/{cand.round1MaxScore} ({pct}%)
                        </strong>
                      ) : (
                        'Round 1 not submitted yet'
                      )}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => shareAssessmentLink(cand.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-[#c4b5fd] bg-[#faf7ff] px-2.5 py-1 text-[11px] font-bold text-[#671eb8]"
                    >
                      <Link2 className="h-3 w-3" />
                      Send Test Link
                    </button>
                    {!cand.round2Unlocked && (
                      <button
                        type="button"
                        onClick={() => setUnlockModalCandidate(cand)}
                        className="inline-flex items-center gap-1 rounded-md bg-[#7c3aed] px-2.5 py-1 text-[11px] font-bold text-white"
                      >
                        <Unlock className="h-3 w-3" />
                        Unlock R2 &amp; Schedule
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
            {requiringReview.length === 0 && (
              <p className="text-xs text-[#6f6878]">All assigned applications are reviewed.</p>
            )}
          </div>
        </section>

        <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#17131f]">
              Upcoming Round 2 Video Interviews (12h AM/PM)
            </h2>
            <Mail className="h-4 w-4 text-[#7c3aed]" />
          </div>
          <div className="space-y-2.5">
              {upcomingInterviews.length === 0 && completedInterviews.length === 0 && (
                <p className="rounded-lg border border-dashed border-[#ded5e9] bg-[#faf9fc] p-4 text-xs text-[#6f6878]">
                  No Round 2 video interviews scheduled yet. Unlock Round 2 from a candidate card to
                  schedule and generate a call link.
                </p>
              )}
              {upcomingInterviews.map((iv) => (
                <div
                  key={iv.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3 text-xs"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => navigate(`/hr/candidates/${iv.candidateId}`)}
                      className="font-bold text-[#17131f] hover:text-[#7c3aed] text-left"
                    >
                      {iv.candidateName} ({iv.domain})
                    </button>
                    <p className="text-[#6f6878] font-mono text-[11px]">
                      {iv.round} · {iv.date} · {formatTime12(iv.time)} IST
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => shareInterviewLink(iv.candidateId, iv.id)}
                      className="rounded-md border border-[#ded5e9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#514a59] hover:bg-[#f1edf7]"
                    >
                      Share Link
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate(`/hr/interview-room/${iv.id}`)}
                      className="inline-flex items-center gap-1 rounded-md bg-[#7c3aed] px-3 py-1 text-[11px] font-bold text-white hover:bg-[#671eb8]"
                    >
                      <Video className="h-3 w-3" />
                      Join Room
                    </button>
                  </div>
                </div>
              ))}
          </div>

          {completedInterviews.length > 0 && (
            <div className="border-t border-[#eae6f0] pt-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Completed Interviews &amp; Student Details ({completedInterviews.length})
                </h3>
                <button
                  type="button"
                  onClick={() => navigate('/hr/interviews')}
                  className="text-[11px] font-bold text-[#7c3aed] hover:underline"
                >
                  Open All Scorecards
                </button>
              </div>
              <div className="space-y-2.5">
                {completedInterviews.map((iv) => {
                  const cand = state.candidates.find((c) => c.id === iv.candidateId);
                  const stu = cand
                    ? state.students.find((s) => s.id === cand.studentId)
                    : undefined;
                  const ev = state.evaluations.find(
                    (e) => e.interviewId === iv.id || e.candidateId === iv.candidateId
                  );
                  return (
                    <div
                      key={iv.id}
                      className="rounded-lg border border-emerald-200 bg-emerald-50/40 p-3 text-xs space-y-2"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => navigate(`/hr/candidates/${iv.candidateId}`)}
                              className="font-bold text-[#17131f] hover:text-[#7c3aed]"
                            >
                              {stu?.fullName ?? iv.candidateName}
                            </button>
                            <span className="font-mono text-[11px] text-[#671eb8]">
                              ({iv.applicationId})
                            </span>
                            {cand && <StatusBadge label={cand.selectionStatus} dot />}
                          </div>
                          <p className="text-[#514a59] mt-0.5">
                            {iv.domain} · {stu?.email ?? '—'} · {stu?.phone ?? 'Not provided'}
                          </p>
                          <p className="text-[#6f6878] text-[11px] mt-0.5">
                            {iv.round} completed · {iv.date} {formatTime12(iv.time)} IST · R1:{' '}
                            <strong>
                              {cand?.round1Score !== undefined
                                ? `${cand.round1Score}/${cand.round1MaxScore}`
                                : 'Pending'}
                            </strong>
                            {ev && (
                              <>
                                {' '}
                                · Scorecard:{' '}
                                <strong className="text-emerald-800">
                                  {ev.averageScore}/10 ({ev.recommendation})
                                </strong>
                              </>
                            )}
                          </p>
                          {ev?.remarks && (
                            <p className="text-[#514a59] italic text-[11px] mt-0.5">
                              &ldquo;{ev.remarks}&rdquo;
                            </p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate(`/hr/candidates/${iv.candidateId}`)}
                            className="rounded-md border border-[#ded5e9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#17131f] hover:bg-[#f1edf7]"
                          >
                            View Profile
                          </button>
                          {cand && cand.selectionStatus !== 'Final Selected' && (
                            <button
                              type="button"
                              onClick={() => updateCandidateStatus(cand.id, 'Final Selected')}
                              className="rounded-md bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-700"
                            >
                              Final Select
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="border-t border-[#eae6f0] pt-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-[#6f6878]">
              Recent Candidate Activity
            </h3>
            <div className="space-y-2.5 max-h-48 overflow-y-auto pr-1">
              {state.activities.slice(0, 5).map((act) => (
                <div key={act.id} className="border-l-2 border-[#c4b5fd] pl-3 text-xs">
                  <p className="font-bold text-[#17131f]">{act.title}</p>
                  <p className="text-[#514a59]">{act.description}</p>
                  <p className="text-[11px] text-[#81798a]">{formatDateTime(act.timestamp)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {/* Unlock Round 2 & Schedule Modal (12-Hour Time) */}
      <Modal
        open={Boolean(unlockModalCandidate)}
        onClose={() => setUnlockModalCandidate(null)}
        title="Unlock Round 2 & Schedule Video Interview"
        description="Unlocks Round 2 in the Student Portal, displays the 12-hour AM/PM schedule, and creates the direct interview link."
        size="md"
      >
        <form onSubmit={handleConfirmUnlockAndSchedule} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Interview Round</label>
              <select
                value={schedRound}
                onChange={(e) =>
                  setSchedRound(e.target.value as 'HR Interview' | 'Technical Interview')
                }
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
              >
                <option value="HR Interview">HR Interview</option>
                <option value="Technical Interview">Technical Interview</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Interviewer</label>
              <select
                value={schedInterviewerId}
                onChange={(e) => setSchedInterviewerId(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
              >
                {state.staffUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Date</label>
              <input
                type="date"
                value={schedDate}
                onChange={(e) => setSchedDate(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">
                Time (12-Hour AM / PM)
              </label>
              <select
                value={schedTime}
                onChange={(e) => setSchedTime(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-mono"
              >
                {TIME_SLOTS_12H.map((slot) => (
                  <option key={slot.value} value={slot.value}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUnlockModalCandidate(null)}
              className="rounded-lg border border-[#ded5e9] px-4 py-2 font-bold text-[#514a59]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white hover:bg-[#671eb8]"
            >
              <Unlock className="h-3.5 w-3.5" />
              Unlock Round 2 &amp; Share Link
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};

export const HrShortlistingPage: React.FC = () => {
  const {
    state,
    updateCandidateStatus,
    setRound2Lock,
    unlockRound2AndSchedule,
    addCandidateNote,
    shareAssessmentLink,
    shareInterviewLink,
  } = usePortal();
  const navigate = useNavigate();
  const [filterStatus, setFilterStatus] = useState<string>('All');
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});

  const [unlockModalCandidate, setUnlockModalCandidate] = useState<Candidate | null>(null);
  const [schedDate, setSchedDate] = useState('2026-12-14');
  const [schedTime, setSchedTime] = useState('15:00');
  const [schedRound, setSchedRound] = useState<'HR Interview' | 'Technical Interview'>(
    'HR Interview'
  );
  const [schedInterviewerId, setSchedInterviewerId] = useState(
    state.staffUsers.find((u) => u.role === 'hr')?.id ?? state.staffUsers[0]?.id ?? ''
  );

  const rows = useMemo(() => {
    return state.candidates.filter((c) => {
      if (filterStatus === 'All') return true;
      if (filterStatus === 'Interview Scheduled') {
        return [
          'Interview Scheduled',
          'HR Interview Scheduled',
          'Technical Interview Scheduled',
        ].includes(c.selectionStatus);
      }
      if (filterStatus === 'Round 1 Completed') {
        return c.selectionStatus === 'Round 1 Completed' || (c.selectionStatus as string) === 'Assessment Submitted';
      }
      return c.selectionStatus === filterStatus;
    });
  }, [filterStatus, state.candidates]);

  const handleConfirmUnlockAndSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!unlockModalCandidate) return;

    unlockRound2AndSchedule({
      candidateId: unlockModalCandidate.id,
      round: schedRound,
      interviewerId: schedInterviewerId,
      date: schedDate,
      time: schedTime,
    });
    setUnlockModalCandidate(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Marks Review, Round 2 Unlock & Scheduling"
        subtitle="Inspect confidential student Round 1 marks, unlock Round 2 in the Student Portal, and schedule 12-hour AM/PM video interviews."
        breadcrumbs={[{ label: 'HR', to: '/hr/dashboard' }, { label: 'Shortlisting' }]}
      />

      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#eae6f0] bg-white p-3">
        {(
          [
            'All',
            'Registered',
            'Round 1 Completed',
            'Shortlisted',
            'Selected for Round 2',
            'Interview Scheduled',
            'Final Selected',
            'On Hold',
            'Rejected',
          ] as const
        ).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilterStatus(tab)}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              filterStatus === tab
                ? 'bg-[#7c3aed] text-white'
                : 'bg-[#faf9fc] text-[#514a59] hover:bg-[#f1edf7]'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {rows.map((cand) => {
          const stu = state.students.find((s) => s.id === cand.studentId);
          if (!stu) return null;
          const latestRes = state.results.find((r) => r.candidateId === cand.id);
          const pct =
            cand.round1Score !== undefined && cand.round1MaxScore
              ? Math.round((cand.round1Score / cand.round1MaxScore) * 100)
              : null;
          const interview = state.interviews.find(
            (i) => i.candidateId === cand.id && i.status !== 'Cancelled'
          );
          const latestEval = state.evaluations.find((e) => e.candidateId === cand.id);

          return (
            <div
              key={cand.id}
              className="rounded-xl border border-[#eae6f0] bg-white p-4 space-y-3"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#671eb8]">
                      {cand.applicationId}
                    </span>
                    <button
                      type="button"
                      onClick={() => navigate(`/hr/candidates/${cand.id}`)}
                      className="text-sm font-bold text-[#17131f] hover:text-[#7c3aed]"
                    >
                      {stu.fullName}
                    </button>
                    <StatusBadge label={cand.selectionStatus} dot />
                    <StatusBadge
                      label={cand.round2Unlocked ? 'Round 2 Unlocked' : 'Round 2 Locked'}
                      tone={cand.round2Unlocked ? 'success' : 'warning'}
                    />
                  </div>
                  <p className="mt-1 text-xs text-[#514a59]">
                    {cand.domain} · {stu.college} · {stu.email} · {stu.phone} · Confidential Round 1 Marks:{' '}
                    <strong className="text-[#671eb8]">
                      {pct !== null
                        ? `${cand.round1Score}/${cand.round1MaxScore} (${pct}%)`
                        : 'Pending'}
                    </strong>
                    {latestRes && latestRes.qnaScore !== undefined && (
                      <span className="ml-2 text-[11px] font-semibold text-[#514a59]">
                        [QnA {latestRes.qnaScore}/{latestRes.qnaMaxScore} · Coding{' '}
                        {latestRes.codingScore ?? 0}/{latestRes.codingMaxScore ?? 0} · Behaviour{' '}
                        {latestRes.behaviourScore ?? 10}/10 · Warnings:{' '}
                        {latestRes.warningsCount ?? 0}]
                      </span>
                    )}
                    {(cand.lastJoinedAt || latestRes?.joinedAt) && (
                      <span className="ml-2 font-mono text-[11px] text-[#6f6878]">
                        · In-Time: {formatDateTime(cand.lastJoinedAt ?? latestRes?.joinedAt ?? '')}
                      </span>
                    )}
                    {interview && (
                      <span className="ml-2 font-mono text-[11px] text-[#514a59]">
                        · {interview.round} ({interview.status}): {interview.date}{' '}
                        {formatTime12(interview.time)} IST
                      </span>
                    )}
                    {latestEval && (
                      <span className="ml-2 text-[11px] font-bold text-emerald-700">
                        · Interview Scorecard: {latestEval.averageScore}/10 ({latestEval.recommendation})
                      </span>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => shareAssessmentLink(cand.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-bold text-[#17131f] hover:bg-[#f1edf7]"
                  >
                    <Link2 className="h-3.5 w-3.5 text-[#7c3aed]" />
                    Send Test Link
                  </button>
                  {cand.round2Unlocked ? (
                    <button
                      type="button"
                      onClick={() => setRound2Lock(cand.id, false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      Lock Round 2
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setUnlockModalCandidate(cand)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#7c3aed] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#671eb8]"
                    >
                      <Unlock className="h-3.5 w-3.5" />
                      Unlock Round 2 &amp; Schedule
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => shareInterviewLink(cand.id, interview?.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#c4b5fd] bg-[#faf7ff] px-3 py-1.5 text-xs font-bold text-[#671eb8] hover:bg-[#f1edf7]"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Share Video Link
                  </button>
                  {interview && (
                    <button
                      type="button"
                      onClick={() => navigate(`/hr/interview-room/${interview.id}`)}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#130a24] px-3 py-1.5 text-xs font-bold text-white"
                    >
                      {interview.status === 'Completed' ? 'View Room' : 'Join Room'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => navigate(`/hr/candidates/${cand.id}`)}
                    className="rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-bold text-[#17131f] hover:bg-[#f1edf7]"
                  >
                    Full Profile
                  </button>
                  {cand.selectionStatus !== 'Final Selected' && (
                    <button
                      type="button"
                      onClick={() => updateCandidateStatus(cand.id, 'Final Selected')}
                      className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                    >
                      Final Select
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => updateCandidateStatus(cand.id, 'On Hold')}
                    className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-800"
                  >
                    Hold
                  </button>
                  <button
                    type="button"
                    onClick={() => updateCandidateStatus(cand.id, 'Rejected')}
                    className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700"
                  >
                    Reject
                  </button>
                </div>
              </div>

              <div className="flex gap-2 border-t border-[#eae6f0] pt-3">
                <input
                  value={noteMap[cand.id] ?? ''}
                  onChange={(e) =>
                    setNoteMap((prev) => ({ ...prev, [cand.id]: e.target.value }))
                  }
                  placeholder="Add HR coordination note..."
                  className="flex-1 rounded-lg border border-[#ded5e9] px-3 py-1.5 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    const txt = noteMap[cand.id];
                    if (!txt?.trim()) return;
                    addCandidateNote(cand.id, txt);
                    setNoteMap((prev) => ({ ...prev, [cand.id]: '' }));
                  }}
                  className="rounded-lg bg-[#130a24] px-3 py-1.5 text-xs font-bold text-white"
                >
                  Save Note
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Unlock Round 2 & Schedule Modal (12-Hour Time) */}
      <Modal
        open={Boolean(unlockModalCandidate)}
        onClose={() => setUnlockModalCandidate(null)}
        title="Unlock Round 2 & Schedule Video Interview"
        description="Unlocks Round 2 in the Student Portal, displays the 12-hour AM/PM schedule, and creates the direct interview link."
        size="md"
      >
        <form onSubmit={handleConfirmUnlockAndSchedule} className="space-y-4 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Interview Round</label>
              <select
                value={schedRound}
                onChange={(e) =>
                  setSchedRound(e.target.value as 'HR Interview' | 'Technical Interview')
                }
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
              >
                <option value="HR Interview">HR Interview</option>
                <option value="Technical Interview">Technical Interview</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Interviewer</label>
              <select
                value={schedInterviewerId}
                onChange={(e) => setSchedInterviewerId(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
              >
                {state.staffUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name} ({u.role.toUpperCase()})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Date</label>
              <input
                type="date"
                value={schedDate}
                onChange={(e) => setSchedDate(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">
                Time (12-Hour AM / PM)
              </label>
              <select
                value={schedTime}
                onChange={(e) => setSchedTime(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-mono"
              >
                {TIME_SLOTS_12H.map((slot) => (
                  <option key={slot.value} value={slot.value}>
                    {slot.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setUnlockModalCandidate(null)}
              className="rounded-lg border border-[#ded5e9] px-4 py-2 font-bold text-[#514a59]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white hover:bg-[#671eb8]"
            >
              <Unlock className="h-3.5 w-3.5" />
              Unlock Round 2 &amp; Share Link
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
