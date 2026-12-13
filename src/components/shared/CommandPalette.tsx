import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  ClipboardList,
  FolderKanban,
  Search,
  User,
  X,
} from 'lucide-react';
import { usePortal } from '@/context/PortalContext';
import { UserRole } from '@/types/portal';

interface CommandPaletteProps {
  open: boolean;
  onClose: () => void;
}

interface PaletteEntry {
  id: string;
  group: string;
  title: string;
  subtitle: string;
  route: string;
}

const ROLE_ROUTES: Record<UserRole, { label: string; route: string }[]> = {
  admin: [
    { label: 'Admin Dashboard', route: '/admin/dashboard' },
    { label: 'Candidate Management', route: '/admin/candidates' },
    { label: 'Assessment Campaigns', route: '/admin/campaigns' },
    { label: 'Campaign Creation Wizard', route: '/admin/campaigns/new' },
    { label: 'Assessments & Examinations', route: '/admin/assessments' },
    { label: 'Assessment Builder', route: '/admin/assessments/new' },
    { label: 'Question Bank', route: '/admin/question-bank' },
    { label: 'Monitoring & Activity Center', route: '/admin/monitoring' },
    { label: 'Interviews & Scorecards', route: '/admin/interviews' },
    { label: 'Email Automation & Templates', route: '/admin/communications' },
    { label: 'Recruitment Analytics', route: '/admin/analytics' },
    { label: 'Reports & CSV Exports', route: '/admin/reports' },
    { label: 'Platform Settings', route: '/admin/settings' },
  ],
  hr: [
    { label: 'HR Dashboard', route: '/hr/dashboard' },
    { label: 'Candidate Directory', route: '/hr/candidates' },
    { label: 'Shortlisting Queue', route: '/hr/shortlisting' },
    { label: 'Interview Management', route: '/hr/interviews' },
    { label: 'Communications & Templates', route: '/hr/communications' },
  ],
  evaluator: [
    { label: 'Evaluator Dashboard', route: '/evaluator/dashboard' },
    { label: 'Assigned Candidates', route: '/evaluator/assigned-candidates' },
    { label: 'Evaluation Scorecards', route: '/evaluator/scorecards' },
    { label: 'Evaluation History', route: '/evaluator/history' },
  ],
  student: [
    { label: 'Student Dashboard', route: '/student/dashboard' },
    { label: 'My Profile', route: '/student/profile' },
    { label: 'Application Status', route: '/student/application' },
    { label: 'My Assessments', route: '/student/assessments' },
    { label: 'Assessment Results', route: '/student/results' },
    { label: 'My Interviews', route: '/student/interviews' },
    { label: 'Documents & Placeholders', route: '/student/documents' },
    { label: 'Support & Guidelines', route: '/student/support' },
  ],
};

export const CommandPalette: React.FC<CommandPaletteProps> = ({ open, onClose }) => {
  const { state, session } = usePortal();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (open) {
      setQuery('');
      setSelectedIndex(0);
    }
  }, [open]);

  const entries = useMemo<PaletteEntry[]>(() => {
    const list: PaletteEntry[] = [];

    ROLE_ROUTES[session.role].forEach((r) => {
      list.push({
        id: `route-${r.route}`,
        group: 'Navigation',
        title: r.label,
        subtitle: r.route,
        route: r.route,
      });
    });

    if (session.role !== 'student') {
      state.candidates.forEach((cand) => {
        const stu = state.students.find((s) => s.id === cand.studentId);
        if (!stu) return;
        const targetRoute =
          session.role === 'admin'
            ? `/admin/candidates/${cand.id}`
            : session.role === 'hr'
            ? `/hr/candidates?search=${encodeURIComponent(cand.applicationId)}`
            : `/evaluator/assigned-candidates`;
        list.push({
          id: `cand-${cand.id}`,
          group: 'Candidates',
          title: `${stu.fullName} (${cand.applicationId})`,
          subtitle: `${cand.domain} · ${cand.selectionStatus}`,
          route: targetRoute,
        });
      });
    }

    if (session.role === 'admin') {
      state.campaigns.forEach((cmp) => {
        list.push({
          id: `cmp-${cmp.id}`,
          group: 'Campaigns',
          title: cmp.name,
          subtitle: `${cmp.referenceId} · ${cmp.status}`,
          route: '/admin/campaigns',
        });
      });
    }

    state.assessments.forEach((asm) => {
      list.push({
        id: `asm-${asm.id}`,
        group: 'Assessments',
        title: asm.title,
        subtitle: `${asm.domain} · ${asm.durationMinutes} min · ${asm.status}`,
        route:
          session.role === 'student'
            ? `/student/assessment/${asm.id}/instructions`
            : '/admin/assessments',
      });
    });

    return list;
  }, [session.role, state.assessments, state.campaigns, state.candidates, state.students]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return entries.slice(0, 10);
    return entries
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [entries, query]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (filtered.length > 0 ? (prev + 1) % filtered.length : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) =>
          filtered.length > 0 ? (prev - 1 + filtered.length) % filtered.length : 0
        );
      } else if (e.key === 'Enter' && filtered[selectedIndex]) {
        e.preventDefault();
        navigate(filtered[selectedIndex].route);
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [filtered, navigate, onClose, open, selectedIndex]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-[#130a24]/55 px-4 pt-20 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Quick command palette"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#ded5e9] bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-[#eae6f0] px-4 py-3.5">
          <Search className="h-4 w-4 text-[#7c3aed] shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Jump to a page, candidate, campaign, or assessment..."
            className="w-full text-sm text-[#17131f] placeholder:text-[#81798a] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close command palette"
            className="rounded-md p-1 text-[#6f6878] hover:bg-[#f1edf7]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto divide-y divide-[#eae6f0]/60 p-2">
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-xs text-[#6f6878]">
              No matching routes or records for &ldquo;{query}&rdquo;.
            </p>
          ) : (
            filtered.map((item, idx) => {
              const Icon =
                item.group === 'Candidates'
                  ? User
                  : item.group === 'Campaigns'
                  ? FolderKanban
                  : item.group === 'Assessments'
                  ? ClipboardList
                  : ArrowRight;
              const isSelected = idx === selectedIndex;

              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    navigate(item.route);
                    onClose();
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition-colors ${
                    isSelected ? 'bg-[#faf7ff] text-[#17131f]' : 'hover:bg-[#faf9fc]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                        isSelected
                          ? 'border-[#c4b5fd] bg-[#7c3aed] text-white'
                          : 'border-[#eae6f0] bg-[#faf9fc] text-[#6f6878]'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#17131f] truncate">{item.title}</p>
                      <p className="text-[11px] text-[#6f6878] truncate">{item.subtitle}</p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-[#f1edf7] px-2 py-0.5 text-[10px] font-bold text-[#671eb8]">
                    {item.group}
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[#eae6f0] bg-[#faf9fc] px-4 py-2 text-[11px] text-[#6f6878]">
          <span>Use ↑↓ arrows and Enter to jump</span>
          <span className="font-mono">ESC to close</span>
        </div>
      </div>
    </div>
  );
};
