import React, { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  ClipboardList,
  Command,
  Eye,
  FileBarChart,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  GraduationCap,
  HelpCircle,
  Layers,
  LayoutDashboard,
  LogOut,
  Mail,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { usePortal } from '@/context/PortalContext';
import { UserRole } from '@/types/portal';
import { BrandMark } from '@/components/shared/BrandMark';
import { CommandPalette } from '@/components/shared/CommandPalette';
import { EmailPreviewModal } from '@/components/shared/EmailPreviewModal';
import { ToastContainer } from '@/components/shared/ToastContainer';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/format';

interface NavItem {
  label: string;
  to: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: 'candidates' | 'monitoring' | 'interviews' | 'scorecards';
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const ROLE_NAV_GROUPS: Record<UserRole, NavGroup[]> = {
  admin: [
    {
      heading: 'Overview',
      items: [{ label: 'Dashboard', to: '/admin/dashboard', icon: LayoutDashboard }],
    },
    {
      heading: 'Recruitment',
      items: [
        { label: 'Candidates', to: '/admin/candidates', icon: Users, badgeKey: 'candidates' },
        { label: 'Excel Bulk Import', to: '/hr/bulk-import', icon: FileSpreadsheet },
        { label: 'Campaigns', to: '/admin/campaigns', icon: FolderKanban },
        { label: 'Interviews', to: '/admin/interviews', icon: Calendar, badgeKey: 'interviews' },
      ],
    },
    {
      heading: 'Assessments & Monitoring',
      items: [
        { label: 'Courses & Test Rules', to: '/admin/courses', icon: Layers },
        { label: 'Assessments', to: '/admin/assessments', icon: ClipboardList },
        { label: 'Question Bank', to: '/admin/question-bank', icon: BookOpen },
        {
          label: 'Monitoring Center',
          to: '/admin/monitoring',
          icon: Eye,
          badgeKey: 'monitoring',
        },
      ],
    },
    {
      heading: 'Outreach & Insights',
      items: [
        { label: 'Communications', to: '/admin/communications', icon: Mail },
        { label: 'Analytics', to: '/admin/analytics', icon: BarChart3 },
        { label: 'Reports', to: '/admin/reports', icon: FileBarChart },
      ],
    },
    {
      heading: 'System',
      items: [{ label: 'Settings', to: '/admin/settings', icon: Settings }],
    },
  ],
  hr: [
    {
      heading: 'Overview',
      items: [{ label: 'HR Dashboard', to: '/hr/dashboard', icon: LayoutDashboard }],
    },
    {
      heading: 'Talent Pipeline',
      items: [
        { label: 'Candidates', to: '/hr/candidates', icon: Users, badgeKey: 'candidates' },
        { label: 'Excel Bulk Import', to: '/hr/bulk-import', icon: FileSpreadsheet },
        { label: 'Shortlisting', to: '/hr/shortlisting', icon: CheckSquare },
        { label: 'Interviews', to: '/hr/interviews', icon: Calendar, badgeKey: 'interviews' },
        { label: 'Communications', to: '/hr/communications', icon: Mail },
      ],
    },
  ],
  evaluator: [
    {
      heading: 'Evaluation Workspace',
      items: [
        { label: 'Evaluator Dashboard', to: '/evaluator/dashboard', icon: LayoutDashboard },
        {
          label: 'Assigned Candidates',
          to: '/evaluator/assigned-candidates',
          icon: Users,
        },
        {
          label: 'Scorecards',
          to: '/evaluator/scorecards',
          icon: ClipboardCheck,
          badgeKey: 'scorecards',
        },
        { label: 'Evaluation History', to: '/evaluator/history', icon: Activity },
      ],
    },
  ],
  student: [
    {
      heading: 'My Journey',
      items: [
        { label: 'Round 1 & Round 2', to: '/student/dashboard', icon: LayoutDashboard },
        { label: 'Round 1 Test', to: '/student/assessments', icon: ClipboardList },
        { label: 'Round 2 Interview', to: '/student/interviews', icon: Calendar },
        { label: 'Submission Status', to: '/student/results', icon: Award },
      ],
    },
    {
      heading: 'Profile & Docs',
      items: [
        { label: 'My Profile', to: '/student/profile', icon: User },
        { label: 'Application Details', to: '/student/application', icon: FileText },
        { label: 'Documents', to: '/student/documents', icon: FolderKanban },
        { label: 'Support & Rules', to: '/student/support', icon: HelpCircle },
      ],
    },
  ],
};

const ROLE_DEFAULT_HOME: Record<UserRole, string> = {
  admin: '/admin/dashboard',
  hr: '/hr/dashboard',
  evaluator: '/evaluator/dashboard',
  student: '/student/dashboard',
};

const ROLE_OPTIONS: {
  role: UserRole;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { role: 'admin', label: 'Admin Portal', shortLabel: 'Admin', icon: ShieldCheck },
  { role: 'hr', label: 'HR Portal', shortLabel: 'HR', icon: Users },
  { role: 'student', label: 'Student Portal', shortLabel: 'Student', icon: GraduationCap },
];

export const PortalLayout: React.FC = () => {
  const {
    state,
    session,
    logoutDemo,
    markNotificationRead,
    markAllNotificationsRead,
    latestGeneratedEmailLog,
    clearLatestEmailLog,
  } = usePortal();

  const navigate = useNavigate();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const headerMenusRef = useRef<HTMLDivElement | null>(null);

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandOpen((o) => !o);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Close topbar popovers on outside click
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (headerMenusRef.current && !headerMenusRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const navGroups = ROLE_NAV_GROUPS[session.role];

  const badgeCounts = useMemo(
    () => ({
      candidates: state.candidates.length,
      monitoring: state.proctoringRecords.filter((p) => p.reviewStatus === 'Pending').length,
      interviews: state.interviews.filter((i) => i.status === 'Scheduled').length,
      scorecards: state.interviews.filter(
        (i) => !state.evaluations.some((ev) => ev.interviewId === i.id)
      ).length,
    }),
    [state.candidates.length, state.evaluations, state.interviews, state.proctoringRecords]
  );

  const roleNotifications = useMemo(
    () => state.notifications.filter((n) => n.roles.includes(session.role)),
    [session.role, state.notifications]
  );
  const unreadCount = roleNotifications.filter((n) => !n.read).length;

  const currentRoleOption =
    ROLE_OPTIONS.find((r) => r.role === session.role) ?? ROLE_OPTIONS[0];

  return (
    <div className="min-h-screen bg-[#faf9fc] text-[#17131f]">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#130a24]/50 backdrop-blur-[1px] lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Portal Navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex flex-col border-r border-[#271845] bg-[#130a24] text-white transition-all duration-200',
          sidebarCollapsed ? 'lg:w-[76px]' : 'lg:w-[254px]',
          mobileMenuOpen ? 'w-[254px] translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/10 px-4">
          <NavLink
            to={ROLE_DEFAULT_HOME[session.role]}
            onClick={() => setMobileMenuOpen(false)}
            className="min-w-0"
          >
            <BrandMark compact={sidebarCollapsed} dark showTagline={!sidebarCollapsed} />
          </NavLink>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-white/70 hover:bg-white/10 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Workspace Pill */}
        {!sidebarCollapsed && (
          <div className="mx-3 mt-3 rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-bold uppercase tracking-widest text-[#c4b5fd]">
                Workspace
              </p>
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </div>
            <p className="mt-0.5 text-xs font-bold text-white truncate">
              {currentRoleOption.label}
            </p>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {navGroups.map((group) => (
            <div key={group.heading} className="space-y-1">
              {!sidebarCollapsed && (
                <p className="px-3 pt-1 text-[10px] font-bold uppercase tracking-widest text-white/40">
                  {group.heading}
                </p>
              )}
              {group.items.map((item) => {
                const Icon = item.icon;
                const badgeValue = item.badgeKey ? badgeCounts[item.badgeKey] : 0;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileMenuOpen(false)}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={({ isActive }) =>
                      cn(
                        'group flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition-all',
                        isActive
                          ? 'bg-[#7c3aed] text-white shadow-sm shadow-[#7c3aed]/30'
                          : 'text-white/75 hover:bg-white/[0.08] hover:text-white',
                        sidebarCollapsed && 'justify-center px-2'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon className="h-[17px] w-[17px] shrink-0" />
                          {!sidebarCollapsed && <span className="truncate">{item.label}</span>}
                        </span>
                        {!sidebarCollapsed && badgeValue > 0 && (
                          <span
                            className={cn(
                              'rounded-md px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums',
                              isActive
                                ? 'bg-white/20 text-white'
                                : 'bg-white/10 text-[#c4b5fd]'
                            )}
                          >
                            {badgeValue}
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Sidebar Footer */}
        <div className="border-t border-white/10 p-3 space-y-2">
          {!sidebarCollapsed && (
            <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-[11px] text-white/70">
              <div className="flex items-center gap-1.5 font-bold text-[#c4b5fd]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {session.role === 'student' ? 'Candidate Invite Session' : 'Live SQLite Backend'}
              </div>
              <p className="mt-0.5 leading-snug text-white/60">
                {session.role === 'student'
                  ? 'Authenticated via secure KORLANCE invitation link.'
                  : 'Connected to Express API, Nodemailer & WebRTC.'}
              </p>
            </div>
          )}
          <button
            type="button"
            onClick={() => setSidebarCollapsed((c) => !c)}
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden w-full items-center justify-center gap-2 rounded-lg border border-white/10 py-2 text-xs font-semibold text-white/80 hover:bg-white/10 lg:flex"
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div
        className={cn(
          'flex min-h-screen flex-col transition-all duration-200',
          sidebarCollapsed ? 'lg:pl-[76px]' : 'lg:pl-[254px]'
        )}
      >
        {/* Topbar */}
        <header
          ref={headerMenusRef}
          className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-[#eae6f0] bg-white/95 px-4 backdrop-blur-sm sm:px-6"
        >
          <div className="flex items-center gap-3 min-w-0 flex-1">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-lg border border-[#eae6f0] p-2 text-[#514a59] hover:bg-[#f1edf7] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Command Palette Search Trigger */}
            <button
              type="button"
              onClick={() => setCommandOpen(true)}
              aria-label="Global quick search"
              className="flex w-full max-w-sm items-center justify-between gap-2 rounded-lg border border-[#eae6f0] bg-[#faf9fc] px-3 py-2 text-xs text-[#6f6878] transition-colors hover:border-[#c4b5fd] hover:bg-white"
            >
              <span className="flex items-center gap-2 min-w-0 truncate">
                <Search className="h-3.5 w-3.5 shrink-0 text-[#81798a]" />
                <span className="truncate">
                  {session.role === 'student'
                    ? 'Search assessments or pages...'
                    : 'Jump to candidate, campaign, or view...'}
                </span>
              </span>
              <kbd className="hidden sm:inline-flex items-center gap-0.5 rounded border border-[#ded5e9] bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#514a59] shrink-0">
                <Command className="h-2.5 w-2.5" />K
              </kbd>
            </button>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {/* Authenticated Workspace Pill (Strict Role Separation) */}
            <span className="hidden xl:inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-bold tracking-wide text-emerald-900">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
              {session.role === 'student'
                ? 'CANDIDATE PORTAL'
                : `${session.role.toUpperCase()} LIVE`}
            </span>

            {/* Notifications Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label="Open notifications"
                className="relative rounded-lg border border-[#eae6f0] bg-white p-2 text-[#514a59] hover:bg-[#f1edf7]"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#7c3aed] px-1 text-[10px] font-bold text-white">
                    {unreadCount}
                  </span>
                )}
              </button>

              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 rounded-xl border border-[#eae6f0] bg-white shadow-xl z-50">
                  <div className="flex items-center justify-between border-b border-[#eae6f0] px-4 py-3">
                    <span className="text-xs font-bold text-[#17131f]">
                      Notifications ({unreadCount} unread)
                    </span>
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="text-[11px] font-semibold text-[#7c3aed] hover:underline"
                    >
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-[#eae6f0]">
                    {roleNotifications.length === 0 ? (
                      <p className="p-4 text-xs text-[#6f6878]">No notifications for this role.</p>
                    ) : (
                      roleNotifications.slice(0, 8).map((n) => (
                        <button
                          key={n.id}
                          type="button"
                          onClick={() => {
                            markNotificationRead(n.id);
                            setNotifOpen(false);
                            if (n.targetRoute) navigate(n.targetRoute);
                          }}
                          className={cn(
                            'w-full px-4 py-3 text-left hover:bg-[#faf9fc]',
                            !n.read && 'bg-[#faf7ff]'
                          )}
                        >
                          <p className="text-xs font-bold text-[#17131f]">{n.title}</p>
                          <p className="mt-0.5 text-xs text-[#514a59] line-clamp-2">{n.message}</p>
                          <p className="mt-1 text-[10px] text-[#81798a]">
                            {formatDateTime(n.timestamp)}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 rounded-lg border border-[#eae6f0] bg-white py-1.5 pl-1.5 pr-2 hover:bg-[#f1edf7]"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#7c3aed] text-xs font-bold text-white">
                  {session.userName
                    .split(' ')
                    .map((p) => p[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="hidden text-left lg:block">
                  <p className="text-xs font-bold text-[#17131f] leading-none">
                    {session.userName}
                  </p>
                  <p className="mt-0.5 text-[10px] font-medium text-[#6f6878] capitalize leading-none">
                    {session.role}
                  </p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-[#6f6878]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-xl border border-[#eae6f0] bg-white p-2 shadow-xl z-50">
                  <div className="border-b border-[#eae6f0] px-3 py-2 mb-1">
                    <p className="text-xs font-bold text-[#17131f]">{session.userName}</p>
                    <p className="text-[11px] text-[#6f6878] truncate">{session.userEmail}</p>
                  </div>
                  {session.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => {
                        setProfileOpen(false);
                        navigate('/admin/settings');
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-[#514a59] hover:bg-[#f1edf7]"
                    >
                      <Settings className="h-4 w-4" />
                      Platform Settings
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      const wasStudent = session.role === 'student';
                      logoutDemo();
                      navigate(wasStudent ? '/student/session-closed' : '/login');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    {session.role === 'student' ? 'Leave Candidate Session' : 'Sign Out'}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>
      </div>

      {/* Global Command Palette (Ctrl/Cmd + K) */}
      <CommandPalette open={commandOpen} onClose={() => setCommandOpen(false)} />

      {/* Global Automated Email Preview Modal */}
      <EmailPreviewModal log={latestGeneratedEmailLog} onClose={clearLatestEmailLog} />

      {/* Global Toast Notifications */}
      <ToastContainer />
    </div>
  );
};
