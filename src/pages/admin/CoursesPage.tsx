import React, { useMemo, useState } from 'react';
import { BookOpen, Code2, Edit3, Layers, Plus, Search, ShieldCheck, ToggleLeft, ToggleRight } from 'lucide-react';
import { MetricCard } from '@/components/shared/MetricCard';
import { Modal } from '@/components/shared/Modal';
import { PageHeader } from '@/components/shared/PageHeader';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { usePortal } from '@/context/PortalContext';
import { CourseConfig } from '@/types/portal';
import { cn } from '@/utils/cn';

export const CoursesPage: React.FC = () => {
  const { state, toggleCourseProgramming, upsertCourse } = usePortal();

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | 'IT' | 'Non-IT'>('All');
  const [modeFilter, setModeFilter] = useState<'All' | 'Programming' | 'MCQ Only'>('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<CourseConfig | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'IT' | 'Non-IT'>('IT');
  const [programmingEnabled, setProgrammingEnabled] = useState(true);
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [active, setActive] = useState(true);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.courses.filter((c) => {
      if (categoryFilter !== 'All' && c.category !== categoryFilter) return false;
      if (modeFilter === 'Programming' && !c.programmingEnabled) return false;
      if (modeFilter === 'MCQ Only' && c.programmingEnabled) return false;
      if (q && !c.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [categoryFilter, modeFilter, query, state.courses]);

  const programmingCount = state.courses.filter((c) => c.programmingEnabled).length;
  const mcqOnlyCount = state.courses.length - programmingCount;
  const activeCount = state.courses.filter((c) => c.active).length;

  const openAdd = () => {
    setEditingCourse(null);
    setName('');
    setCategory('IT');
    setProgrammingEnabled(true);
    setDurationMinutes(45);
    setActive(true);
    setModalOpen(true);
  };

  const openEdit = (course: CourseConfig) => {
    setEditingCourse(course);
    setName(course.name);
    setCategory(course.category);
    setProgrammingEnabled(course.programmingEnabled);
    setDurationMinutes(course.durationMinutes);
    setActive(course.active);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    upsertCourse({
      id: editingCourse?.id,
      name: name.trim(),
      category,
      programmingEnabled,
      durationMinutes: Number(durationMinutes) || (programmingEnabled ? 45 : 40),
      active,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Courses & Assessment Test Rules"
        subtitle={`Manage all ${state.courses.length} official KORLANCE courses and toggle Programming (20 QnA + 1 Compiler) vs MCQ-Only (30 QnA) test modes. All courses score cleanly out of 50 total marks (including 10 Behaviour).`}
        breadcrumbs={[{ label: 'Admin' }, { label: 'Courses & Test Rules' }]}
        actions={
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#7c3aed] px-4 py-2 text-xs font-bold text-white hover:bg-[#671eb8]"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Course
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard label="Total Courses" value={state.courses.length} icon={Layers} accent="violet" />
        <MetricCard
          label="Programming Enabled"
          value={programmingCount}
          helper="20 QnA (20m) + 1 Coding (20m) + 10 Behaviour"
          icon={Code2}
          accent="emerald"
        />
        <MetricCard
          label="MCQ Only Courses"
          value={mcqOnlyCount}
          helper="30 QnA (20+10 = 40m) + 10 Behaviour"
          icon={BookOpen}
          accent="sky"
        />
        <MetricCard label="Active Tracks" value={activeCount} icon={ShieldCheck} accent="amber" />
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#eae6f0] bg-white p-4">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6f6878]" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search 19+ courses..."
            className="w-full rounded-lg border border-[#ded5e9] py-2 pl-9 pr-3 text-xs focus:border-[#7c3aed] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            aria-label="Filter category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'All' | 'IT' | 'Non-IT')}
            className="rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-semibold"
          >
            <option value="All">All Categories</option>
            <option value="IT">IT Courses</option>
            <option value="Non-IT">Non-IT Courses</option>
          </select>

          <select
            aria-label="Filter test mode"
            value={modeFilter}
            onChange={(e) =>
              setModeFilter(e.target.value as 'All' | 'Programming' | 'MCQ Only')
            }
            className="rounded-lg border border-[#ded5e9] bg-white px-3 py-2 font-semibold"
          >
            <option value="All">All Test Modes</option>
            <option value="Programming">Programming Enabled</option>
            <option value="MCQ Only">MCQ Only (No Coding)</option>
          </select>
        </div>
      </div>

      {/* Course Table */}
      <div className="overflow-hidden rounded-xl border border-[#eae6f0] bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-[#eae6f0] bg-[#faf9fc] text-[11px] font-bold uppercase tracking-wider text-[#6f6878]">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Course Name</th>
                <th className="px-4 py-3">Category</th>
                <th className="px-4 py-3">Round 1 Structure</th>
                <th className="px-4 py-3">Marks Breakdown (50 Max)</th>
                <th className="px-4 py-3">Duration</th>
                <th className="px-4 py-3">Programming Toggle</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#eae6f0]">
              {filtered.map((course, idx) => (
                <tr key={course.id} className="hover:bg-[#faf7ff]/50">
                  <td className="px-4 py-3 font-mono text-[#6f6878]">{idx + 1}</td>
                  <td className="px-4 py-3">
                    <p className="font-bold text-[#17131f]">{course.name}</p>
                    <p className="text-[11px] text-[#6f6878]">
                      {course.active ? 'Active Track' : 'Archived'}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge
                      label={course.category}
                      tone={course.category === 'IT' ? 'violet' : 'neutral'}
                    />
                  </td>
                  <td className="px-4 py-3 font-semibold text-[#17131f]">
                    {course.programmingEnabled
                      ? '20 QnA + 1 Multi-Lang Coding'
                      : '30 QnA (20 Core + 10 Extended)'}
                  </td>
                  <td className="px-4 py-3 text-[#514a59]">
                    {course.programmingEnabled
                      ? `QnA ${course.qnaMaxMarks} + Code ${course.codingMaxMarks} + Behav ${course.behaviourMaxMarks} = 50`
                      : `QnA ${course.qnaMaxMarks} + Behav ${course.behaviourMaxMarks} = 50`}
                  </td>
                  <td className="px-4 py-3 font-mono">{course.durationMinutes}m</td>
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => toggleCourseProgramming(course.id)}
                      className={cn(
                        'inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold transition-colors',
                        course.programmingEnabled
                          ? 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                          : 'border-[#ded5e9] bg-[#faf9fc] text-[#514a59] hover:bg-[#f1edf7]'
                      )}
                    >
                      {course.programmingEnabled ? (
                        <>
                          <ToggleRight className="h-4 w-4 text-emerald-600" />
                          Coding Enabled
                        </>
                      ) : (
                        <>
                          <ToggleLeft className="h-4 w-4 text-[#6f6878]" />
                          MCQ Only
                        </>
                      )}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEdit(course)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#ded5e9] bg-white px-2.5 py-1 text-[11px] font-bold text-[#514a59] hover:bg-[#f1edf7]"
                    >
                      <Edit3 className="h-3 w-3" />
                      Edit
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Course Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingCourse ? `Edit Course: ${editingCourse.name}` : 'Add New KORLANCE Course'}
        size="md"
      >
        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div>
            <label className="block font-bold text-[#514a59] mb-1">Course Name *</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Robotics & Control Systems"
              className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as 'IT' | 'Non-IT')}
                className="w-full rounded-lg border border-[#ded5e9] bg-white px-3 py-2"
              >
                <option value="IT">IT</option>
                <option value="Non-IT">Non-IT</option>
              </select>
            </div>
            <div>
              <label className="block font-bold text-[#514a59] mb-1">Test Duration (min)</label>
              <input
                type="number"
                min={15}
                max={120}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full rounded-lg border border-[#ded5e9] px-3 py-2"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 rounded-xl border border-[#c4b5fd] bg-[#faf7ff] p-3.5">
            <input
              type="checkbox"
              checked={programmingEnabled}
              onChange={(e) => setProgrammingEnabled(e.target.checked)}
              className="mt-0.5 accent-[#7c3aed]"
            />
            <span>
              <strong className="block text-[#17131f]">
                Enable Programming Test (20 QnA + 1 Multi-Language Coding = 50 Marks)
              </strong>
              <span className="text-[#514a59]">
                Unchecked assigns 30 QnA (20 Core + 10 Extended = 40 Marks) + 10 Behaviour = 50 Total Marks.
              </span>
            </span>
          </label>

          <label className="flex items-center gap-2 font-semibold text-[#514a59]">
            <input
              type="checkbox"
              checked={active}
              onChange={(e) => setActive(e.target.checked)}
              className="accent-[#7c3aed]"
            />
            Course active for intake &amp; bulk invites
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-[#ded5e9] px-4 py-2 font-bold text-[#514a59]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[#7c3aed] px-4 py-2 font-bold text-white hover:bg-[#671eb8]"
            >
              Save Course &amp; Sync Test
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
