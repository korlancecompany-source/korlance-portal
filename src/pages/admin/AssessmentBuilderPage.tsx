import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckSquare, Square } from 'lucide-react';
import { BRAND } from '@/assets/brand/brandConfig';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { RecruitmentRound } from '@/types/portal';

export const AssessmentBuilderPage: React.FC = () => {
  const { state, createAssessment, pushToast } = usePortal();
  const navigate = useNavigate();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [campaignId, setCampaignId] = useState(state.campaigns[0]?.id ?? '');
  const [domain, setDomain] = useState<string>(BRAND.domains[0]);
  const [round, setRound] = useState<RecruitmentRound>('Round 1 Assessment');
  const [durationMinutes, setDurationMinutes] = useState(state.settings.defaultExamDuration);
  const [startDate, setStartDate] = useState('2026-12-12');
  const [endDate, setEndDate] = useState('2026-12-30');
  const [passPercentage, setPassPercentage] = useState(60);
  const [negativeMarking, setNegativeMarking] = useState(false);
  const [negativeMarkValue, setNegativeMarkValue] = useState(0.5);
  const [randomizeQuestions, setRandomizeQuestions] = useState(false);
  const [randomizeOptions, setRandomizeOptions] = useState(false);
  const [allowQuestionNavigation, setAllowQuestionNavigation] = useState(true);
  const [reviewBeforeSubmit, setReviewBeforeSubmit] = useState(true);
  const [requireFullscreen, setRequireFullscreen] = useState(
    state.settings.defaultFullscreenRequired
  );
  const [requireCamera, setRequireCamera] = useState(state.settings.defaultCameraRequired);
  const [requireMicrophone, setRequireMicrophone] = useState(false);
  const [instructionsText, setInstructionsText] = useState(
    `${state.settings.defaultInstructions}\nKeep your webcam preview active where enabled; no feed is recorded in demonstration mode.\nClick Mark for Review on questions you wish to revisit before submitting.`
  );
  const [selectedQuestionIds, setSelectedQuestionIds] = useState<string[]>(
    state.questions.slice(0, 4).map((q) => q.id)
  );
  const [questionDomainFilter, setQuestionDomainFilter] = useState('All');

  const filteredQuestions = useMemo(() => {
    if (questionDomainFilter === 'All') return state.questions;
    return state.questions.filter((q) => q.domain === questionDomainFilter);
  }, [questionDomainFilter, state.questions]);

  const totalMarks = useMemo(() => {
    return selectedQuestionIds.reduce((sum, qId) => {
      const q = state.questions.find((item) => item.id === qId);
      return sum + (q?.marks ?? 0);
    }, 0);
  }, [selectedQuestionIds, state.questions]);

  const toggleQuestion = (qId: string) => {
    setSelectedQuestionIds((prev) =>
      prev.includes(qId) ? prev.filter((id) => id !== qId) : [...prev, qId]
    );
  };

  const handleCreate = (status: 'Draft' | 'Active') => {
    if (!title.trim()) {
      pushToast({ title: 'Assessment title is required', variant: 'warning' });
      return;
    }
    if (selectedQuestionIds.length === 0) {
      pushToast({ title: 'Select at least one question from the bank', variant: 'warning' });
      return;
    }

    createAssessment({
      title: title.trim(),
      description:
        description.trim() || 'Structured online assessment configured in demonstration mode.',
      campaignId,
      domain,
      round,
      durationMinutes,
      startDate,
      endDate,
      totalQuestions: selectedQuestionIds.length,
      totalMarks,
      passPercentage,
      negativeMarking,
      negativeMarkValue: negativeMarking ? negativeMarkValue : 0,
      randomizeQuestions,
      randomizeOptions,
      allowQuestionNavigation,
      reviewBeforeSubmit,
      requireFullscreen,
      requireCamera,
      requireMicrophone,
      instructions: instructionsText
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
      questionIds: selectedQuestionIds,
      status,
    });
    navigate('/admin/assessments');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Assessment Builder"
        subtitle="Configure test parameters, proctoring checks, negative marking, and select questions from the Question Bank."
        breadcrumbs={[
          { label: 'Admin', to: '/admin/dashboard' },
          { label: 'Assessments', to: '/admin/assessments' },
          { label: 'New Assessment' },
        ]}
        actions={
          <button
            type="button"
            onClick={() => navigate('/admin/assessments')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-bold text-[#514a59]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left 2 Columns: Configuration */}
        <div className="lg:col-span-2 space-y-6">
          <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#17131f]">1. Test Configuration</h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Test Title *
                </label>
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Cloud & DevOps – Round 1 Practical Screening"
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Scope of evaluation and target sprint skills..."
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Associated Campaign
                </label>
                <select
                  value={campaignId}
                  onChange={(e) => setCampaignId(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-semibold"
                >
                  {state.campaigns.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">Domain</label>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-semibold"
                >
                  {BRAND.domains.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Assessment Round
                </label>
                <select
                  value={round}
                  onChange={(e) => setRound(e.target.value as RecruitmentRound)}
                  className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-semibold"
                >
                  <option value="Round 1 Assessment">Round 1 Assessment</option>
                  <option value="Round 2 Selection">Round 2 Selection</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-[#514a59] mb-1">
                    Duration (min)
                  </label>
                  <input
                    type="number"
                    min={5}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-[#514a59] mb-1">
                    Pass %
                  </label>
                  <input
                    type="number"
                    min={10}
                    max={100}
                    value={passPercentage}
                    onChange={(e) => setPassPercentage(Number(e.target.value))}
                    className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">Start Date</label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => setStartDate(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">End Date</label>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs"
                />
              </div>
            </div>
          </section>

          {/* Exam Behaviour & Proctoring Requirements */}
          <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#17131f]">
              2. Examination Rules &amp; System Checks
            </h2>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 text-xs">
              <label className="flex items-center gap-2 rounded-lg border border-[#eae6f0] p-2.5">
                <input
                  type="checkbox"
                  checked={negativeMarking}
                  onChange={(e) => setNegativeMarking(e.target.checked)}
                />
                <span>Enable negative marking ({negativeMarkValue} marks)</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[#eae6f0] p-2.5">
                <input
                  type="checkbox"
                  checked={randomizeQuestions}
                  onChange={(e) => setRandomizeQuestions(e.target.checked)}
                />
                <span>Randomize question order</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[#eae6f0] p-2.5">
                <input
                  type="checkbox"
                  checked={randomizeOptions}
                  onChange={(e) => setRandomizeOptions(e.target.checked)}
                />
                <span>Randomize MCQ options</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[#eae6f0] p-2.5">
                <input
                  type="checkbox"
                  checked={allowQuestionNavigation}
                  onChange={(e) => setAllowQuestionNavigation(e.target.checked)}
                />
                <span>Allow free question navigation</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[#eae6f0] p-2.5">
                <input
                  type="checkbox"
                  checked={reviewBeforeSubmit}
                  onChange={(e) => setReviewBeforeSubmit(e.target.checked)}
                />
                <span>Show review summary before submit</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[#eae6f0] p-2.5">
                <input
                  type="checkbox"
                  checked={requireFullscreen}
                  onChange={(e) => setRequireFullscreen(e.target.checked)}
                />
                <span>Full-screen check &amp; exit logging</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[#eae6f0] p-2.5">
                <input
                  type="checkbox"
                  checked={requireCamera}
                  onChange={(e) => setRequireCamera(e.target.checked)}
                />
                <span>Local camera permission check</span>
              </label>
              <label className="flex items-center gap-2 rounded-lg border border-[#eae6f0] p-2.5">
                <input
                  type="checkbox"
                  checked={requireMicrophone}
                  onChange={(e) => setRequireMicrophone(e.target.checked)}
                />
                <span>Microphone status check (optional)</span>
              </label>
            </div>

            {negativeMarking && (
              <div className="max-w-xs">
                <label className="block text-xs font-bold text-[#514a59] mb-1">
                  Negative Mark Penalty per Wrong Objective Answer
                </label>
                <input
                  type="number"
                  step="0.25"
                  min="0"
                  value={negativeMarkValue}
                  onChange={(e) => setNegativeMarkValue(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#ded5e9] px-3 py-1.5 text-xs"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">
                Test Instructions (one rule per line)
              </label>
              <textarea
                rows={4}
                value={instructionsText}
                onChange={(e) => setInstructionsText(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs leading-relaxed"
              />
            </div>
          </section>

          {/* Select Questions */}
          <section className="rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-[#17131f]">
                  3. Select Questions from Bank ({selectedQuestionIds.length} chosen · {totalMarks}{' '}
                  marks)
                </h2>
              </div>
              <select
                aria-label="Filter question bank by domain"
                value={questionDomainFilter}
                onChange={(e) => setQuestionDomainFilter(e.target.value)}
                className="rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="All">All Domains</option>
                {BRAND.domains.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="max-h-96 overflow-y-auto divide-y divide-[#eae6f0] rounded-lg border border-[#eae6f0]">
              {filteredQuestions.map((q) => {
                const picked = selectedQuestionIds.includes(q.id);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => toggleQuestion(q.id)}
                    className={`flex w-full items-start gap-3 p-3.5 text-left transition-colors ${
                      picked ? 'bg-[#faf7ff]' : 'bg-white hover:bg-[#faf9fc]'
                    }`}
                  >
                    {picked ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-[#7c3aed] mt-0.5" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-[#81798a] mt-0.5" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5 mb-1">
                        <StatusBadge label={q.type} tone="violet" />
                        <StatusBadge label={q.difficulty} />
                        <span className="text-[11px] font-semibold text-[#6f6878]">
                          {q.domain} · {q.marks} marks
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-[#17131f]">{q.prompt}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* Right Summary Card */}
        <div className="space-y-4">
          <div className="sticky top-24 rounded-xl border border-[#eae6f0] bg-white p-5 space-y-4">
            <h2 className="text-sm font-bold text-[#17131f]">Blueprint Summary</h2>
            <dl className="space-y-2 text-xs">
              <div className="flex justify-between">
                <dt className="text-[#6f6878]">Questions Selected</dt>
                <dd className="font-bold text-[#17131f]">{selectedQuestionIds.length}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6f6878]">Calculated Total Marks</dt>
                <dd className="font-bold text-[#17131f]">{totalMarks}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6f6878]">Duration</dt>
                <dd className="font-bold text-[#17131f]">{durationMinutes} minutes</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6f6878]">Pass Percentage</dt>
                <dd className="font-bold text-[#17131f]">{passPercentage}%</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-[#6f6878]">Camera / Full-Screen</dt>
                <dd className="font-bold text-[#17131f]">
                  {requireCamera ? 'Camera' : 'No Cam'} ·{' '}
                  {requireFullscreen ? 'Full-Screen' : 'Windowed'}
                </dd>
              </div>
            </dl>

            <div className="border-t border-[#eae6f0] pt-4 space-y-2.5">
              <button
                type="button"
                onClick={() => handleCreate('Active')}
                className="w-full rounded-lg bg-[#7c3aed] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#671eb8]"
              >
                Publish Assessment (Demo Mode)
              </button>
              <button
                type="button"
                onClick={() => handleCreate('Draft')}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-4 py-2 text-xs font-bold text-[#514a59] hover:bg-[#f1edf7]"
              >
                Save as Draft
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
