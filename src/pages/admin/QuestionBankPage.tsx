import React, { useMemo, useState } from 'react';
import { BookOpen, Copy, Edit3, Eye, Plus, Search, Trash2 } from 'lucide-react';
import { BRAND } from '@/assets/brand/brandConfig';
import { ConfirmDialog, Modal } from '@/components/shared/Modal';
import { EmptyState } from '@/components/shared/EmptyState';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { AssessmentQuestion, QuestionDifficulty, QuestionType } from '@/types/portal';

const QUESTION_TYPES: { value: QuestionType; label: string }[] = [
  { value: 'MCQ', label: 'Multiple Choice (MCQ)' },
  { value: 'MSQ', label: 'Multiple Select (MSQ)' },
  { value: 'TRUE_FALSE', label: 'True / False' },
  { value: 'SHORT_ANSWER', label: 'Short Answer' },
  { value: 'PARAGRAPH', label: 'Paragraph Answer' },
  { value: 'CODING', label: 'Coding Question' },
  { value: 'LOGICAL', label: 'Logical Reasoning' },
];

export const QuestionBankPage: React.FC = () => {
  const { state, saveQuestion, deleteQuestion, duplicateQuestion } = usePortal();
  const [search, setSearch] = useState('');
  const [domainFilter, setDomainFilter] = useState('All');
  const [difficultyFilter, setDifficultyFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');

  const [editorOpen, setEditorOpen] = useState(false);
  const [previewQuestion, setPreviewQuestion] = useState<AssessmentQuestion | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  // Form state
  const [editingId, setEditingId] = useState<string | undefined>(undefined);
  const [qType, setQType] = useState<QuestionType>('MCQ');
  const [prompt, setPrompt] = useState('');
  const [domain, setDomain] = useState<string>(BRAND.domains[0]);
  const [topic, setTopic] = useState('');
  const [difficulty, setDifficulty] = useState<QuestionDifficulty>('Medium');
  const [marks, setMarks] = useState(4);
  const [optionsText, setOptionsText] = useState('Option A\nOption B\nOption C\nOption D');
  const [correctAnswerText, setCorrectAnswerText] = useState('Option A');
  const [explanation, setExplanation] = useState('');
  const [starterCode, setStarterCode] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.questions.filter((item) => {
      if (domainFilter !== 'All' && item.domain !== domainFilter) return false;
      if (difficultyFilter !== 'All' && item.difficulty !== difficultyFilter) return false;
      if (typeFilter !== 'All' && item.type !== typeFilter) return false;
      if (
        q &&
        !item.prompt.toLowerCase().includes(q) &&
        !item.topic.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [difficultyFilter, domainFilter, search, state.questions, typeFilter]);

  const openNewEditor = () => {
    setEditingId(undefined);
    setQType('MCQ');
    setPrompt('');
    setDomain(BRAND.domains[0]);
    setTopic('Core Concepts');
    setDifficulty('Medium');
    setMarks(4);
    setOptionsText('Option A\nOption B\nOption C\nOption D');
    setCorrectAnswerText('Option A');
    setExplanation('');
    setStarterCode('');
    setEditorOpen(true);
  };

  const openEditEditor = (q: AssessmentQuestion) => {
    setEditingId(q.id);
    setQType(q.type);
    setPrompt(q.prompt);
    setDomain(q.domain);
    setTopic(q.topic);
    setDifficulty(q.difficulty);
    setMarks(q.marks);
    setOptionsText((q.options ?? []).join('\n'));
    setCorrectAnswerText(
      Array.isArray(q.correctAnswer) ? q.correctAnswer.join('\n') : q.correctAnswer
    );
    setExplanation(q.explanation);
    setStarterCode(q.starterCode ?? '');
    setEditorOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;

    const needsOptions =
      qType === 'MCQ' || qType === 'MSQ' || qType === 'TRUE_FALSE' || qType === 'LOGICAL';
    const parsedOptions =
      qType === 'TRUE_FALSE'
        ? ['True', 'False']
        : needsOptions
        ? optionsText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined;

    const correctAnswer =
      qType === 'MSQ'
        ? correctAnswerText
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean)
        : correctAnswerText.trim();

    saveQuestion({
      id: editingId,
      type: qType,
      prompt: prompt.trim(),
      domain,
      topic: topic.trim() || 'General',
      difficulty,
      marks,
      options: parsedOptions,
      correctAnswer,
      explanation: explanation.trim(),
      starterCode: qType === 'CODING' ? starterCode : undefined,
    });
    setEditorOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Question Bank"
        subtitle="Author, edit, duplicate, and preview questions across 7 assessment formats."
        breadcrumbs={[{ label: 'Admin', to: '/admin/dashboard' }, { label: 'Question Bank' }]}
        actions={
          <button
            type="button"
            onClick={openNewEditor}
            className="inline-flex items-center gap-2 rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
          >
            <Plus className="h-4 w-4" />
            Add Question
          </button>
        }
      />

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#eae6f0] bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#81798a]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search prompt or topic..."
            className="w-full rounded-lg border border-[#ded5e9] bg-[#faf9fc] py-1.5 pl-9 pr-3 text-xs"
          />
        </div>
        <select
          aria-label="Filter by domain"
          value={domainFilter}
          onChange={(e) => setDomainFilter(e.target.value)}
          className="rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-semibold"
        >
          <option value="All">All Domains</option>
          {BRAND.domains.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <select
          aria-label="Filter by difficulty"
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
          className="rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-semibold"
        >
          <option value="All">All Difficulties</option>
          <option value="Easy">Easy</option>
          <option value="Medium">Medium</option>
          <option value="Hard">Hard</option>
        </select>
        <select
          aria-label="Filter by question type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded-lg border border-[#ded5e9] bg-white px-3 py-1.5 text-xs font-semibold"
        >
          <option value="All">All Question Types</option>
          {QUESTION_TYPES.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>

      {/* Question List */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No questions match your filters"
          description="Try resetting filters or add a new question."
        />
      ) : (
        <div className="space-y-3">
          {filtered.map((q) => (
            <div
              key={q.id}
              className="rounded-xl border border-[#eae6f0] bg-white p-4 hover:border-[#c4b5fd] transition-colors"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-2 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge label={q.type} tone="violet" />
                    <StatusBadge label={q.difficulty} />
                    <span className="rounded-md bg-[#faf9fc] border border-[#eae6f0] px-2 py-0.5 text-[11px] font-semibold text-[#514a59]">
                      {q.domain} · {q.topic}
                    </span>
                    <span className="text-[11px] font-bold text-[#671eb8]">
                      {q.marks} Marks
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-[#17131f]">{q.prompt}</p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewQuestion(q)}
                    aria-label="Preview question"
                    className="rounded-lg border border-[#ded5e9] p-1.5 text-[#514a59] hover:bg-[#f1edf7]"
                  >
                    <Eye className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditEditor(q)}
                    aria-label="Edit question"
                    className="rounded-lg border border-[#ded5e9] p-1.5 text-[#514a59] hover:bg-[#f1edf7]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => duplicateQuestion(q.id)}
                    aria-label="Duplicate question"
                    className="rounded-lg border border-[#ded5e9] p-1.5 text-[#514a59] hover:bg-[#f1edf7]"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTargetId(q.id)}
                    aria-label="Delete question"
                    className="rounded-lg border border-rose-200 p-1.5 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Question Add/Edit Modal */}
      <Modal
        open={editorOpen}
        onClose={() => setEditorOpen(false)}
        title={editingId ? 'Edit Question' : 'Add Question to Bank'}
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">Question Type</label>
              <select
                value={qType}
                onChange={(e) => setQType(e.target.value as QuestionType)}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2 text-xs font-semibold"
              >
                {QUESTION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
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
              <label className="block text-xs font-bold text-[#514a59] mb-1">Topic</label>
              <input
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">Difficulty</label>
                <select
                  value={difficulty}
                  onChange={(e) => setDifficulty(e.target.value as QuestionDifficulty)}
                  className="w-full rounded-lg border border-[#ded5e9] bg-white px-2.5 py-2 text-xs"
                >
                  <option value="Easy">Easy</option>
                  <option value="Medium">Medium</option>
                  <option value="Hard">Hard</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-[#514a59] mb-1">Marks</label>
                <input
                  type="number"
                  min={1}
                  value={marks}
                  onChange={(e) => setMarks(Number(e.target.value))}
                  className="w-full rounded-lg border border-[#ded5e9] px-2.5 py-2 text-xs"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[#514a59] mb-1">Question Prompt *</label>
            <textarea
              rows={3}
              required
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-sm"
            />
          </div>

          {(qType === 'MCQ' || qType === 'MSQ' || qType === 'LOGICAL') && (
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">
                Options (one per line)
              </label>
              <textarea
                rows={4}
                value={optionsText}
                onChange={(e) => setOptionsText(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs"
              />
            </div>
          )}

          {qType === 'CODING' && (
            <div>
              <label className="block text-xs font-bold text-[#514a59] mb-1">
                Starter Code Template
              </label>
              <textarea
                rows={4}
                value={starterCode}
                onChange={(e) => setStarterCode(e.target.value)}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 font-mono text-xs"
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#514a59] mb-1">
              {qType === 'MSQ'
                ? 'Correct Answers (one per line matching options)'
                : 'Expected / Correct Answer'}
            </label>
            <textarea
              rows={2}
              value={correctAnswerText}
              onChange={(e) => setCorrectAnswerText(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#514a59] mb-1">
              Reviewer Explanation
            </label>
            <textarea
              rows={2}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2 text-xs"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditorOpen(false)}
              className="rounded-lg border border-[#ded5e9] px-4 py-2 text-xs font-bold text-[#514a59]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
            >
              Save Question
            </button>
          </div>
        </form>
      </Modal>

      {/* Question Preview Modal */}
      <Modal
        open={Boolean(previewQuestion)}
        onClose={() => setPreviewQuestion(null)}
        title="Question Preview"
        size="md"
      >
        {previewQuestion && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-2">
              <StatusBadge label={previewQuestion.type} tone="violet" />
              <StatusBadge label={previewQuestion.difficulty} />
              <span className="font-bold text-[#671eb8]">{previewQuestion.marks} Marks</span>
            </div>
            <p className="text-sm font-bold text-[#17131f]">{previewQuestion.prompt}</p>
            {previewQuestion.options && (
              <ul className="space-y-1.5">
                {previewQuestion.options.map((opt, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-[#eae6f0] bg-[#faf9fc] px-3 py-2 text-[#17131f]"
                  >
                    {opt}
                  </li>
                ))}
              </ul>
            )}
            {previewQuestion.starterCode && (
              <pre className="rounded-lg bg-[#130a24] p-3 font-mono text-[11px] text-[#c4b5fd] overflow-x-auto">
                {previewQuestion.starterCode}
              </pre>
            )}
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
              <p className="font-bold text-emerald-900">Expected Answer:</p>
              <p className="text-emerald-800 mt-0.5">
                {Array.isArray(previewQuestion.correctAnswer)
                  ? previewQuestion.correctAnswer.join(', ')
                  : previewQuestion.correctAnswer}
              </p>
              {previewQuestion.explanation && (
                <p className="mt-2 text-emerald-700">Note: {previewQuestion.explanation}</p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTargetId)}
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) deleteQuestion(deleteTargetId);
          setDeleteTargetId(null);
        }}
        title="Delete Question"
        message="Remove this question from the Question Bank? Assessments referencing it will retain remaining questions."
        confirmLabel="Delete Question"
        destructive
      />
    </div>
  );
};
