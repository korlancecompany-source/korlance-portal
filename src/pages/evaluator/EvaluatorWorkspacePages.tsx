import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, CheckCircle2, ClipboardCheck, Clock, Users } from 'lucide-react';
import { MetricCard } from '@/components/shared/MetricCard';
import { SlideOverDrawer } from '@/components/shared/Modal';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { EvaluationRecommendation } from '@/types/portal';
import { formatDateTime } from '@/utils/format';

export const EvaluatorDashboardPage: React.FC = () => {
  const { state } = usePortal();
  const navigate = useNavigate();

  const assigned = state.candidates.filter(
    (c) => c.assignedEvaluatorId || c.round1Score !== undefined
  );
  const upcoming = state.interviews.filter(
    (i) => i.round === 'Technical Interview' && i.status === 'Scheduled'
  );
  const completedEvals = state.evaluations;
  const pendingScorecards = state.interviews.filter(
    (i) =>
      i.round === 'Technical Interview' &&
      !state.evaluations.some((e) => e.interviewId === i.id)
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Technical Evaluator Workspace"
        subtitle="Inspect assigned candidate profiles, Round 1 assessment scores, and submit structured technical scorecards."
        breadcrumbs={[{ label: 'Evaluator' }, { label: 'Dashboard' }]}
        actions={
          <button
            type="button"
            onClick={() => navigate('/evaluator/scorecards')}
            className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
          >
            Open Scorecards ({pendingScorecards.length})
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Assigned Candidates"
          value={assigned.length}
          icon={Users}
          accent="violet"
          onClick={() => navigate('/evaluator/assigned-candidates')}
        />
        <MetricCard
          label="Upcoming Tech Interviews"
          value={upcoming.length}
          icon={Calendar}
          accent="sky"
        />
        <MetricCard
          label="Pending Scorecards"
          value={pendingScorecards.length}
          icon={Clock}
          accent="amber"
          onClick={() => navigate('/evaluator/scorecards')}
        />
        <MetricCard
          label="Completed Evaluations"
          value={completedEvals.length}
          icon={CheckCircle2}
          accent="emerald"
          onClick={() => navigate('/evaluator/history')}
        />
      </div>

      <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
        <h2 className="text-sm font-bold text-[#17131f]">Upcoming Technical Interviews</h2>
        <div className="space-y-2.5">
          {upcoming.map((iv) => (
            <div
              key={iv.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#eae6f0] p-3.5 text-xs"
            >
              <div>
                <p className="font-bold text-[#17131f]">
                  {iv.candidateName}{' '}
                  <span className="font-mono text-[#671eb8]">({iv.applicationId})</span>
                </p>
                <p className="text-[#6f6878]">
                  {iv.domain} · {iv.date} at {iv.time}
                </p>
              </div>
              <button
                type="button"
                onClick={() => navigate('/evaluator/scorecards')}
                className="rounded-lg bg-[#130a24] px-3 py-1.5 text-xs font-bold text-white"
              >
                Enter Scorecard
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};

export const EvaluatorAssignedCandidatesPage: React.FC = () => {
  const { state } = usePortal();
  const navigate = useNavigate();
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const candidates = useMemo(
    () =>
      state.candidates.filter(
        (c) => c.assignedEvaluatorId || c.round1Score !== undefined
      ),
    [state.candidates]
  );

  const selectedCand = candidates.find((c) => c.id === selectedId);
  const selectedStu = selectedCand
    ? state.students.find((s) => s.id === selectedCand.studentId)
    : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assigned Candidates"
        subtitle="Review Round 1 results and technical skills before conducting evaluations."
        breadcrumbs={[{ label: 'Evaluator', to: '/evaluator/dashboard' }, { label: 'Assigned' }]}
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {candidates.map((cand) => {
          const stu = state.students.find((s) => s.id === cand.studentId);
          if (!stu) return null;
          return (
            <div
              key={cand.id}
              className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="font-mono text-[11px] font-bold text-[#671eb8]">
                    {cand.applicationId}
                  </span>
                  <h3 className="text-base font-bold text-[#17131f]">{stu.fullName}</h3>
                  <p className="text-xs text-[#6f6878]">
                    {cand.domain} · {stu.college}
                  </p>
                </div>
                <StatusBadge label={cand.selectionStatus} />
              </div>

              <div className="rounded-lg border border-[#eae6f0] bg-[#faf9fc] p-3 text-xs flex justify-between">
                <span className="text-[#6f6878]">Round 1 Result:</span>
                <strong className="text-[#17131f]">
                  {cand.round1Score !== undefined
                    ? `${cand.round1Score} / ${cand.round1MaxScore}`
                    : 'Not evaluated'}
                </strong>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedId(cand.id)}
                  className="rounded-lg border border-[#ded5e9] px-3 py-1.5 text-xs font-bold text-[#17131f]"
                >
                  Inspect Profile &amp; Skills
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/evaluator/scorecards')}
                  className="rounded-lg bg-[#7c3aed] px-3 py-1.5 text-xs font-bold text-white"
                >
                  Open Scorecards
                </button>
              </div>
            </div>
          );
        })}
      </div>

      <SlideOverDrawer
        open={Boolean(selectedCand && selectedStu)}
        onClose={() => setSelectedId(null)}
        title={selectedStu?.fullName ?? 'Candidate'}
        subtitle={selectedCand ? `${selectedCand.applicationId} · ${selectedCand.domain}` : ''}
      >
        {selectedCand && selectedStu && (
          <div className="space-y-4 text-xs">
            <div className="rounded-xl border border-[#eae6f0] p-4 space-y-2">
              <p>
                <strong>College:</strong> {selectedStu.college}
              </p>
              <p>
                <strong>Degree:</strong> {selectedStu.degree} · {selectedStu.department}
              </p>
              <p>
                <strong>Round 1 Score:</strong>{' '}
                {selectedCand.round1Score !== undefined
                  ? `${selectedCand.round1Score}/${selectedCand.round1MaxScore}`
                  : 'Pending'}
              </p>
              <div className="flex flex-wrap gap-1.5 pt-2">
                {selectedStu.skills.map((s) => (
                  <span
                    key={s}
                    className="rounded-md bg-[#faf7ff] border border-[#e2dce9] px-2 py-0.5 font-semibold text-[#671eb8]"
                  >
                    {s}
                  </span>
                ))}
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>
    </div>
  );
};

export const EvaluatorScorecardsPage: React.FC = () => {
  const { state, session, submitEvaluation } = usePortal();

  const interviewsToScore = state.interviews.filter(
    (i) => !state.evaluations.some((e) => e.interviewId === i.id)
  );
  const [selectedInterviewId, setSelectedInterviewId] = useState(
    interviewsToScore[0]?.id ?? ''
  );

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

  const activeInterview = interviewsToScore.find((i) => i.id === selectedInterviewId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInterview) return;
    submitEvaluation({
      interviewId: activeInterview.id,
      candidateId: activeInterview.candidateId,
      evaluatorId: session.userId,
      evaluatorName: session.userName,
      round: activeInterview.round,
      scores,
      remarks: remarks.trim() || 'Technical evaluation completed in demonstration mode.',
      recommendation,
    });
    setRemarks('');
    const remaining = interviewsToScore.filter((i) => i.id !== activeInterview.id);
    setSelectedInterviewId(remaining[0]?.id ?? '');
  };

  return (
    <div className="space-y-6 max-w-3xl">
      <PageHeader
        title="Technical Evaluation Scorecards"
        subtitle="Score core competencies and submit recommendations directly to the candidate timeline."
        breadcrumbs={[{ label: 'Evaluator', to: '/evaluator/dashboard' }, { label: 'Scorecards' }]}
      />

      {interviewsToScore.length === 0 ? (
        <div className="rounded-xl border border-[#eae6f0] bg-white p-8 text-center text-sm text-[#514a59]">
          <ClipboardCheck className="mx-auto h-8 w-8 text-emerald-600 mb-2" />
          All scheduled interviews currently have submitted scorecards.
        </div>
      ) : (
        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-[#eae6f0] bg-white p-6 space-y-5 text-xs"
        >
          <div>
            <label className="block font-bold text-[#514a59] mb-1">
              Select Pending Interview
            </label>
            <select
              value={selectedInterviewId}
              onChange={(e) => setSelectedInterviewId(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-sm font-semibold"
            >
              {interviewsToScore.map((iv) => (
                <option key={iv.id} value={iv.id}>
                  {iv.candidateName} ({iv.applicationId}) — {iv.round} ({iv.domain})
                </option>
              ))}
            </select>
          </div>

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
              rows={4}
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              placeholder="Document project reasoning, technical accuracy, and growth areas..."
              className="w-full rounded-lg border border-[#ded5e9] p-3"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-lg bg-[#7c3aed] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#671eb8]"
          >
            Submit Evaluation Scorecard
          </button>
        </form>
      )}
    </div>
  );
};

export const EvaluatorHistoryPage: React.FC = () => {
  const { state } = usePortal();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Evaluation History"
        subtitle="Completed technical and HR scorecards recorded in demonstration state."
        breadcrumbs={[{ label: 'Evaluator', to: '/evaluator/dashboard' }, { label: 'History' }]}
      />

      <div className="space-y-3">
        {state.evaluations.map((ev) => {
          const cand = state.candidates.find((c) => c.id === ev.candidateId);
          const stu = cand ? state.students.find((s) => s.id === cand.studentId) : undefined;
          return (
            <div
              key={ev.id}
              className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-2 text-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#17131f]">
                    {stu?.fullName ?? 'Candidate'}{' '}
                    <span className="font-mono text-[#671eb8]">
                      ({cand?.applicationId ?? 'APP'})
                    </span>
                  </h3>
                  <p className="text-[#6f6878]">
                    {ev.round} · Evaluated by {ev.evaluatorName} ·{' '}
                    {formatDateTime(ev.submittedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge label={`Avg ${ev.averageScore}/10`} tone="violet" />
                  <StatusBadge label={ev.recommendation} />
                </div>
              </div>
              <p className="text-[#514a59] leading-relaxed">{ev.remarks}</p>
            </div>
          );
        })}
      </div>
    </div>
  );
};
