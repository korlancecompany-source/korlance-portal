import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, ClipboardCheck, ExternalLink, Link2, Plus, Video } from 'lucide-react';
import { Modal } from '@/components/shared/Modal';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { EvaluationRecommendation, Interview, InterviewStatus } from '@/types/portal';
import { formatTime12, TIME_SLOTS_12H } from '@/utils/format';

export const InterviewsPage: React.FC<{ roleScope?: 'admin' | 'hr' }> = ({
  roleScope = 'admin',
}) => {
  const navigate = useNavigate();
  const {
    state,
    session,
    scheduleInterview,
    updateInterviewStatus,
    updateCandidateStatus,
    submitEvaluation,
    shareInterviewLink,
  } = usePortal();

  const baseScope = roleScope === 'hr' ? 'hr' : 'admin';

  const [roundTab, setRoundTab] = useState<'All' | 'Technical Interview' | 'HR Interview'>('All');
  const [statusFilter, setStatusFilter] = useState('All');

  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [candId, setCandId] = useState(state.candidates[0]?.id ?? '');
  const [round, setRound] = useState<'Technical Interview' | 'HR Interview'>('Technical Interview');
  const [interviewerId, setInterviewerId] = useState(
    state.staffUsers.find((u) => u.role === 'evaluator')?.id ?? state.staffUsers[0]?.id ?? ''
  );
  const [date, setDate] = useState('2026-12-16');
  const [time, setTime] = useState('11:00');
  const [notes, setNotes] = useState('');

  // Scorecard Modal
  const [evalInterview, setEvalInterview] = useState<Interview | null>(null);
  const [scores, setScores] = useState({
    technicalKnowledge: 8,
    problemSolving: 8,
    communication: 8,
    projectUnderstanding: 8,
    domainKnowledge: 8,
    confidenceClarity: 8,
  });
  const [remarks, setRemarks] = useState('');
  const [recommendation, setRecommendation] =
    useState<EvaluationRecommendation>('Recommended');

  const openScorecardModal = (iv: Interview) => {
    const existing = state.evaluations.find(
      (e) => e.interviewId === iv.id || e.candidateId === iv.candidateId
    );
    if (existing) {
      setScores({
        technicalKnowledge: existing.scores.technicalKnowledge ?? 8,
        problemSolving: existing.scores.problemSolving ?? 8,
        communication: existing.scores.communication ?? 8,
        projectUnderstanding: existing.scores.projectUnderstanding ?? 8,
        domainKnowledge: existing.scores.domainKnowledge ?? 8,
        confidenceClarity: existing.scores.confidenceClarity ?? 8,
      });
      setRemarks(existing.remarks);
      setRecommendation(existing.recommendation);
    } else {
      setScores({
        technicalKnowledge: 8,
        problemSolving: 8,
        communication: 8,
        projectUnderstanding: 8,
        domainKnowledge: 8,
        confidenceClarity: 8,
      });
      setRemarks('');
      setRecommendation('Recommended');
    }
    setEvalInterview(iv);
  };

  const filtered = useMemo(() => {
    return state.interviews.filter((iv) => {
      if (roundTab !== 'All' && iv.round !== roundTab) return false;
      if (statusFilter !== 'All' && iv.status !== statusFilter) return false;
      return true;
    });
  }, [roundTab, state.interviews, statusFilter]);

  const handleSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedCandId = candId || state.candidates[0]?.id || '';
    const candidate = state.candidates.find((c) => c.id === resolvedCandId);
    const student = candidate
      ? state.students.find((s) => s.id === candidate.studentId)
      : undefined;
    const resolvedInterviewerId = interviewerId || state.staffUsers[0]?.id || '';
    const interviewer = state.staffUsers.find((u) => u.id === resolvedInterviewerId);
    if (!candidate || !student || !interviewer) return;

    scheduleInterview({
      candidateId: candidate.id,
      candidateName: student.fullName,
      applicationId: candidate.applicationId,
      domain: candidate.domain,
      round,
      interviewerId: interviewer.id,
      interviewerName: interviewer.name,
      date,
      time,
      meetingLink: `https://meet.example.com/korlance-${candidate.applicationId.toLowerCase()}`,
      status: 'Scheduled',
      notes,
    });
    setNotes('');
    setScheduleOpen(false);
  };

  const handleSubmitScorecard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!evalInterview) return;
    submitEvaluation({
      interviewId: evalInterview.id,
      candidateId: evalInterview.candidateId,
      evaluatorId: session.userId,
      evaluatorName: session.userName,
      round: evalInterview.round,
      scores,
      remarks: remarks.trim() || 'Completed structured evaluation in demo mode.',
      recommendation,
    });
    setRemarks('');
    setEvalInterview(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Interview & Evaluation Management"
        subtitle="Schedule Technical and HR interviews in demonstration mode and record structured evaluation scorecards."
        breadcrumbs={[{ label: roleScope === 'hr' ? 'HR' : 'Admin' }, { label: 'Interviews' }]}
        actions={
          <button
            type="button"
            onClick={() => {
              if (!candId && state.candidates[0]) setCandId(state.candidates[0].id);
              if (!interviewerId && state.staffUsers[0]) setInterviewerId(state.staffUsers[0].id);
              setScheduleOpen(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
          >
            <Plus className="h-4 w-4" />
            Schedule Interview (Demo)
          </button>
        }
      />

      {/* Separate Technical & HR Interview Views */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eae6f0] bg-white p-4">
        <div className="flex flex-wrap gap-1.5">
          {(['All', 'Technical Interview', 'HR Interview'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setRoundTab(tab)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-bold ${
                roundTab === tab
                  ? 'bg-[#7c3aed] text-white'
                  : 'bg-[#faf9fc] text-[#514a59] hover:bg-[#f1edf7]'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter interview status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-semibold"
        >
          <option value="All">All Statuses</option>
          {(['Pending', 'Scheduled', 'Completed', 'Rescheduled', 'Cancelled'] as InterviewStatus[]).map(
            (st) => (
              <option key={st} value={st}>
                {st}
              </option>
            )
          )}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-hidden rounded-xl border border-[#eae6f0] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#eae6f0] bg-[#faf9fc] text-[11px] font-bold uppercase tracking-wider text-[#6f6878]">
              <tr>
                <th className="px-4 py-3">Candidate</th>
                <th className="px-3 py-3">Round &amp; Domain</th>
                <th className="px-3 py-3">Interviewer</th>
                <th className="px-3 py-3">Date &amp; Time</th>
                <th className="px-3 py-3">In-Portal Video Room</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eae6f0]">
              {filtered.map((iv) => {
                const existingEval = state.evaluations.find(
                  (e) => e.interviewId === iv.id || e.candidateId === iv.candidateId
                );
                const cand = state.candidates.find((c) => c.id === iv.candidateId);
                const stu = cand
                  ? state.students.find((s) => s.id === cand.studentId)
                  : undefined;
                return (
                  <tr key={iv.id} className="hover:bg-[#faf7ff]/60">
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/${baseScope}/candidates/${iv.candidateId}`)}
                        className="font-bold text-[#17131f] hover:text-[#7c3aed] text-left inline-flex items-center gap-1"
                      >
                        {stu?.fullName ?? iv.candidateName}
                        <ExternalLink className="h-3 w-3 text-[#7c3aed]" />
                      </button>
                      <p className="font-mono text-[11px] text-[#671eb8]">{iv.applicationId}</p>
                      {stu && (
                        <p className="text-[11px] text-[#6f6878]">
                          {stu.email} · {stu.phone}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <StatusBadge label={iv.round} tone="violet" />
                      <p className="mt-1 text-[11px] text-[#6f6878]">{iv.domain}</p>
                    </td>
                    <td className="px-3 py-3 font-semibold text-[#17131f]">{iv.interviewerName}</td>
                    <td className="px-3 py-3 text-[#514a59] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                        <Calendar className="h-3.5 w-3.5 text-[#7c3aed]" />
                        {iv.date} · {formatTime12(iv.time)} IST
                      </span>
                    </td>
                    <td className="px-3 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            navigate(
                              `/${roleScope === 'hr' ? 'hr' : 'admin'}/interview-room/${iv.id}`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md bg-[#7c3aed] px-2.5 py-1 text-[11px] font-bold text-white hover:bg-[#671eb8]"
                        >
                          <Video className="h-3 w-3" />
                          Join Video Room
                        </button>
                        <button
                          type="button"
                          onClick={() => shareInterviewLink(iv.candidateId, iv.id)}
                          className="inline-flex items-center gap-1 rounded-md border border-[#ded5e9] bg-white px-2 py-1 text-[11px] font-bold text-[#514a59] hover:bg-[#f1edf7]"
                        >
                          <Link2 className="h-3 w-3 text-[#7c3aed]" />
                          Share Link
                        </button>
                      </div>
                    </td>
                    <td className="px-3 py-3">
                      <select
                        aria-label={`Status for ${iv.candidateName}`}
                        value={iv.status}
                        onChange={(e) =>
                          updateInterviewStatus(iv.id, e.target.value as InterviewStatus)
                        }
                        className="rounded-md border border-[#ded5e9] bg-[#faf9fc] px-2 py-1 text-[11px] font-bold"
                      >
                        {(
                          [
                            'Pending',
                            'Scheduled',
                            'Completed',
                            'Rescheduled',
                            'Cancelled',
                          ] as InterviewStatus[]
                        ).map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                        {existingEval ? (
                          <>
                            <StatusBadge
                              label={`${existingEval.averageScore}/10 · ${existingEval.recommendation}`}
                            />
                            <button
                              type="button"
                              onClick={() => openScorecardModal(iv)}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#17131f] hover:bg-[#f1edf7]"
                            >
                              <ClipboardCheck className="h-3.5 w-3.5 text-[#7c3aed]" />
                              Details / Edit
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openScorecardModal(iv)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#130a24] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#2a184d]"
                          >
                            <ClipboardCheck className="h-3.5 w-3.5" />
                            Scorecard
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Schedule Interview Modal */}
      <Modal
        open={scheduleOpen}
        onClose={() => setScheduleOpen(false)}
        title="Schedule Interview (Demo Mode)"
        description="Updates candidate pipeline, timeline, and triggers an interview preview email."
        size="md"
      >
        <form onSubmit={handleSchedule} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Candidate</label>
            <select
              value={candId}
              onChange={(e) => setCandId(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
            >
              {state.candidates.map((c) => {
                const stu = state.students.find((s) => s.id === c.studentId);
                return (
                  <option key={c.id} value={c.id}>
                    {stu?.fullName ?? c.applicationId} ({c.domain})
                  </option>
                );
              })}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Interview Round</label>
              <select
                value={round}
                onChange={(e) => setRound(e.target.value as 'Technical Interview' | 'HR Interview')}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
              >
                <option value="Technical Interview">Technical Interview</option>
                <option value="HR Interview">HR Interview</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Interviewer</label>
              <select
                value={interviewerId}
                onChange={(e) => setInterviewerId(e.target.value)}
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
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
              />
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">
                Time (12-Hour AM / PM)
              </label>
              <select
                aria-label="Interview time 12-hour AM/PM"
                value={time}
                onChange={(e) => setTime(e.target.value)}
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
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Notes / Focus Areas</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Portfolio project walkthrough, system fundamentals..."
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setScheduleOpen(false)}
              className="rounded-lg border border-[#ded5e9] px-4 py-2 font-bold text-[#514a59]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white"
            >
              Schedule Interview
            </button>
          </div>
        </form>
      </Modal>

      {/* Evaluation Scorecard Modal */}
      <Modal
        open={Boolean(evalInterview)}
        onClose={() => setEvalInterview(null)}
        title={evalInterview ? `Evaluation Scorecard: ${evalInterview.candidateName}` : 'Scorecard'}
        description={
          evalInterview ? `${evalInterview.round} · ${evalInterview.domain}` : undefined
        }
        size="lg"
      >
        <form onSubmit={handleSubmitScorecard} className="space-y-4 text-xs">
          {evalInterview && (() => {
            const modalCand = state.candidates.find((c) => c.id === evalInterview.candidateId);
            const modalStu = modalCand
              ? state.students.find((s) => s.id === modalCand.studentId)
              : undefined;
            return (
              <div className="rounded-xl border border-[#eae6f0] bg-[#faf7ff] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <p className="font-bold text-[#17131f]">
                    {modalStu?.fullName ?? evalInterview.candidateName} ({evalInterview.applicationId})
                  </p>
                  <p className="text-[#514a59]">
                    {modalStu?.email ?? '—'} · {modalStu?.phone ?? 'Not provided'} ·{' '}
                    {modalStu?.college ?? evalInterview.domain}
                  </p>
                  <p className="text-[#671eb8] font-semibold">
                    Round 1 Score:{' '}
                    {modalCand?.round1Score !== undefined
                      ? `${modalCand.round1Score}/${modalCand.round1MaxScore}`
                      : 'Pending'}{' '}
                    · Status: {modalCand?.selectionStatus ?? evalInterview.status}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {modalCand && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setEvalInterview(null);
                          navigate(`/${baseScope}/candidates/${modalCand.id}`);
                        }}
                        className="rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 font-bold text-[#17131f] hover:bg-[#f1edf7]"
                      >
                        Open Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          updateCandidateStatus(modalCand.id, 'Final Selected');
                          updateInterviewStatus(evalInterview.id, 'Completed');
                        }}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1.5 font-bold text-white hover:bg-emerald-700"
                      >
                        Final Select
                      </button>
                    </>
                  )}
                </div>
              </div>
            );
          })()}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {(
              [
                ['technicalKnowledge', 'Technical Knowledge'],
                ['problemSolving', 'Problem-Solving Ability'],
                ['communication', 'Communication'],
                ['projectUnderstanding', 'Project Understanding'],
                ['domainKnowledge', 'Domain Knowledge'],
                ['confidenceClarity', 'Confidence & Clarity'],
              ] as const
            ).map(([key, label]) => (
              <div key={key} className="rounded-lg border border-[#eae6f0] p-3">
                <div className="flex justify-between font-bold text-[#17131f] mb-1">
                  <span>{label}</span>
                  <span className="text-[#7c3aed]">{scores[key]} / 10</span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={10}
                  value={scores[key]}
                  onChange={(e) =>
                    setScores((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                  }
                  className="w-full accent-[#7c3aed]"
                />
              </div>
            ))}
          </div>

          <div>
            <label className="block font-bold text-[#514a59] mb-1">Recommendation</label>
            <select
              value={recommendation}
              onChange={(e) => setRecommendation(e.target.value as EvaluationRecommendation)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-semibold"
            >
              <option value="Strongly Recommended">Strongly Recommended</option>
              <option value="Recommended">Recommended</option>
              <option value="On Hold">On Hold</option>
              <option value="Not Recommended">Not Recommended</option>
            </select>
          </div>

          <div>
            <label className="block font-bold text-[#514a59] mb-1">Overall Remarks</label>
            <textarea
              rows={3}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Summarize strengths, portfolio evidence quality, and areas for improvement..."
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEvalInterview(null)}
              className="rounded-lg border border-[#ded5e9] px-4 py-2 font-bold text-[#514a59]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white"
            >
              Submit Evaluation Scorecard
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
