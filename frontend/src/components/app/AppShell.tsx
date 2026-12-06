'use client';

import type { NotificationDto, Role, SessionUser } from '@/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  BookOpen,
  Calendar,
  CalendarDays,
  CheckSquare,
  CreditCard,
  FileBarChart,
  FileText,
  GraduationCap,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  ShieldCheck,
  Sun,
  UserCheck,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import * as React from 'react';
import { Button } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';
import { LogoMark } from '@/components/app/BrandLogo';
import { cn } from '@/lib/utils';

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_BY_ROLE: Record<Role, NavItem[]> = {
  ADMIN: [
    { label: 'Dashboard', href: '/admin', icon: LayoutDashboard },
    { label: 'Users', href: '/admin/users', icon: Users },
    { label: 'Approvals', href: '/admin/approvals', icon: UserCheck },
    { label: 'Departments', href: '/admin/departments', icon: BookOpen },
    { label: 'Sections', href: '/admin/sections', icon: GraduationCap },
    { label: 'Courses', href: '/admin/courses', icon: BookOpen },
    { label: 'Enrollments', href: '/admin/enrollments', icon: CheckSquare },
    { label: 'Attendance', href: '/admin/attendance', icon: CheckSquare },
    { label: 'Marks & Grades', href: '/admin/marks', icon: FileText },
    { label: 'Timetable', href: '/admin/timetable', icon: Calendar },
    { label: 'Holidays', href: '/admin/holidays', icon: CalendarDays },
    { label: 'Exam Approvals', href: '/admin/exams', icon: FileText },
    { label: 'Fees', href: '/admin/fees', icon: CreditCard },
    { label: 'Payments', href: '/admin/payments', icon: CreditCard },
    { label: 'Announcements', href: '/admin/announcements', icon: Megaphone },
    { label: 'Reports', href: '/admin/reports', icon: FileBarChart },
    { label: 'Audit Logs', href: '/admin/audit', icon: ShieldCheck },
  ],
  INSTRUCTOR: [
    { label: 'Dashboard', href: '/instructor', icon: LayoutDashboard },
    { label: 'Courses', href: '/instructor/courses', icon: BookOpen },
    { label: 'Timetable', href: '/instructor/timetable', icon: Calendar },
    { label: 'Exams', href: '/instructor/exams', icon: FileText },
    { label: 'Holidays', href: '/instructor/holidays', icon: CalendarDays },
    { label: 'Announcements', href: '/instructor/announcements', icon: Megaphone },
    { label: 'Reports', href: '/instructor/reports', icon: FileBarChart },
  ],
  STUDENT: [
    { label: 'Dashboard', href: '/student', icon: LayoutDashboard },
    { label: 'My Courses', href: '/student/courses', icon: BookOpen },
    { label: 'Course Catalog', href: '/student/catalog', icon: GraduationCap },
    { label: 'Attendance', href: '/student/attendance', icon: CheckSquare },
    { label: 'Grades', href: '/student/grades', icon: FileText },
    { label: 'Fees & Payments', href: '/student/fees', icon: CreditCard },
    { label: 'Timetable', href: '/student/timetable', icon: Calendar },
    { label: 'Holidays', href: '/student/holidays', icon: CalendarDays },
    { label: 'Exams', href: '/student/exams', icon: FileText },
    { label: 'Notice Board', href: '/student/notices', icon: Megaphone },
    { label: 'Profile', href: '/student/profile', icon: UserCircle },
  ],
};

function NotificationBell() {
  const [open, setOpen] = React.useState(false);
  const queryClient = useQueryClient();

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications', 'unread-count'],
    queryFn: async () => {
      try {
        const res = await apiClient.get<{ count: number }>('/api/notifications/unread-count');
        return res.count;
      } catch {
        return 0;
      }
    },
    refetchInterval: 30_000,
  });

  const { data: notifications = [] } = useQuery({
    queryKey: ['notifications', 'list'],
    queryFn: async () => {
      try {
        const res = await apiClient.get<{ data: NotificationDto[] }>(
          '/api/notifications?page=1&pageSize=10',
        );
        return res.data ?? [];
      } catch {
        return [];
      }
    },
    enabled: open,
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiClient.post('/api/notifications/read-all'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/api/notifications/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });

  return (
    <div className="relative">
      <Button
        variant="icon"
        aria-label="Notifications"
        onClick={() => setOpen((p) => !p)}
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[var(--accent-magenta)] px-1 text-[11px] font-semibold text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </Button>

      {open && (
        <div className="absolute right-0 mt-2 w-80 rounded-[24px] border border-[var(--hairline)] bg-[var(--canvas)] p-4 shadow-[0_4px_16px_rgba(0,0,0,0.08)] z-50">
          <div className="flex items-center justify-between border-b border-[var(--hairline-soft)] pb-3">
            <span className="font-eyebrow">Notifications</span>
            <button
              type="button"
              className="text-[13px] font-medium underline cursor-pointer"
              onClick={() => markAllMutation.mutate()}
            >
              Mark all read
            </button>
          </div>
          <div className="mt-2 max-h-72 space-y-2 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="py-6 text-center text-[14px]">You are all caught up.</p>
            ) : (
              notifications.map((n) => (
                <div
                  key={n.id}
                  onClick={() => !n.readAt && markOneMutation.mutate(n.id)}
                  className={cn(
                    'rounded-[12px] p-3 text-[13px] cursor-pointer transition-colors',
                    n.readAt ? 'opacity-65' : 'bg-[var(--surface-soft)]',
                  )}
                >
                  <p className="font-medium">{n.title}</p>
                  <p className="mt-0.5 font-[330]">{n.body}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function AppShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, setTheme } = useTheme();
  const [collapsed, setCollapsed] = React.useState(false);
  const [mobileOpen, setMobileOpen] = React.useState(false);

  const navItems = NAV_BY_ROLE[user.role] ?? [];

  const handleLogout = async () => {
    try {
      await apiClient.post('/api/auth/logout');
    } catch {
      // ignore
    }
    router.replace('/login');
  };

  const renderNav = (onNavigate?: () => void) => (
    <nav className="flex flex-1 flex-col gap-1 px-3 py-4 overflow-y-auto">
      {navItems.map((item) => {
        const active =
          item.href === `/${user.role.toLowerCase()}`
            ? pathname === item.href
            : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={cn(
              'flex items-center gap-3 rounded-[50px] px-3.5 py-2.5 text-[14px] font-[480] transition-colors',
              active
                ? 'bg-black text-white dark:bg-white dark:text-black'
                : 'text-[var(--ink)] hover:bg-[var(--surface-soft)]',
            )}
            title={collapsed ? item.label : undefined}
          >
            <Icon className="h-4 w-4 shrink-0" />
            {!collapsed && <span className="truncate">{item.label}</span>}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-[var(--canvas)] text-[var(--ink)] flex">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden md:flex flex-col border-r border-[var(--hairline)] bg-[var(--canvas)] transition-all duration-200 shrink-0',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <div className="flex h-14 items-center justify-between border-b border-[var(--hairline)] px-4">
          {!collapsed && (
            <Link
              href={`/${user.role.toLowerCase()}`}
              className="flex items-center gap-2.5 text-[17px] font-[540] tracking-[-0.3px]"
            >
              <LogoMark size={30} />
              Campus Portal
            </Link>
          )}
          <Button
            variant="icon"
            size="sm"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            onClick={() => setCollapsed((p) => !p)}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <PanelLeftClose className="h-4 w-4" />
            )}
          </Button>
        </div>

        {renderNav()}

        <div className="border-t border-[var(--hairline)] p-3 space-y-1">
          <Link
            href="/settings/password"
            className="flex items-center gap-3 rounded-[50px] px-3.5 py-2.5 text-[14px] font-[480] hover:bg-[var(--surface-soft)]"
          >
            <KeyRound className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Password</span>}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-[50px] px-3.5 py-2.5 text-[14px] font-[480] hover:bg-[var(--surface-soft)] cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sheet */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[var(--canvas)] border-r border-[var(--hairline)] h-full">
            <div className="flex h-14 items-center justify-between border-b border-[var(--hairline)] px-4">
              <span className="flex items-center gap-2.5 text-[17px] font-[540]">
                <LogoMark size={28} />
                Campus Portal
              </span>
              <Button
                variant="icon"
                size="sm"
                aria-label="Close navigation"
                onClick={() => setMobileOpen(false)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {renderNav(() => setMobileOpen(false))}
            <div className="border-t border-[var(--hairline)] p-3 space-y-1">
              <Link
                href="/settings/password"
                onClick={() => setMobileOpen(false)}
                className="flex items-center gap-3 rounded-[50px] px-3.5 py-2.5 text-[14px] font-[480]"
              >
                <KeyRound className="h-4 w-4" />
                <span>Password</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-[50px] px-3.5 py-2.5 text-[14px] font-[480]"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--hairline)] bg-[var(--canvas)] px-4 md:px-8">
          <div className="flex items-center gap-3">
            <Button
              variant="icon"
              size="sm"
              className="md:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileOpen(true)}
            >
              <Menu className="h-4 w-4" />
            </Button>
            <span className="font-eyebrow">{user.role}</span>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />
            <Button
              variant="icon"
              aria-label="Toggle theme"
              onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            <div className="hidden sm:flex flex-col text-right leading-tight">
              <span className="text-[14px] font-[480]">{user.name}</span>
              <span className="text-[12px] opacity-70">{user.rollNumber ?? user.email}</span>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1280px] flex-1 px-4 py-6 md:px-8 md:py-10">
          {children}
        </main>
      </div>
    </div>
  );
}
