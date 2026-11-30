'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  AttendanceWarningBadge,
  ColorBlock,
  PageHeader,
  StatCard,
  StatusBadge,
} from '@/components/app/AppPrimitives';
import { Button, Card } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';

interface StudentDashboard {
  overallAttendancePercent: number;
  coursesBelowThreshold: Array<{
    courseId: string;
    courseCode: string;
    courseName: string;
    percent: number;
  }>;
  cgpa: number;
  pendingFeesPaise: number;
  nextFeeDueDate: string | null;
  deadlines: Array<{
    id: string;
    kind: 'ASSIGNMENT' | 'QUIZ';
    title: string;
    courseCode: string;
    courseId: string;
    dueAt: string;
  }>;
  notices: Array<{
    id: string;
    title: string;
    pinned: boolean;
    publishedAt: string;
  }>;
  todayClasses: Array<{
    id: string;
    courseCode: string;
    courseName: string;
    startTime: string;
    endTime: string;
    room: string;
  }>;
}

export default function StudentDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'student'],
    queryFn: () => apiClient.get<StudentDashboard>('/api/dashboard'),
  });

  if (isLoading) {
    return <div className="h-64 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      <ColorBlock color="lime">
        <p className="font-eyebrow mb-2">Student Workspace</p>
        <h1 className="display-page">Your semester at a glance.</h1>
        <p className="mt-3 max-w-2xl text-[18px] font-[330]">
          Track attendance, upcoming deadlines, grades, and fee dues in one place.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/student/courses">
            <Button>My courses</Button>
          </Link>
          <Link href="/student/fees">
            <Button variant="secondary">View fees</Button>
          </Link>
        </div>
      </ColorBlock>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          color="mint"
          label="Attendance"
          value={`${(data?.overallAttendancePercent ?? 100).toFixed(1)}%`}
          accent={
            (data?.coursesBelowThreshold.length ?? 0) > 0 ? (
              <AttendanceWarningBadge />
            ) : undefined
          }
          hint={
            (data?.coursesBelowThreshold.length ?? 0) > 0
              ? `${data?.coursesBelowThreshold.length} course(s) below 75%`
              : 'All courses on track'
          }
        />
        <StatCard color="lilac" label="CGPA" value={(data?.cgpa ?? 0).toFixed(2)} hint="10-point scale" />
        <StatCard
          color="cream"
          label="Pending Fees"
          value={`₹${((data?.pendingFeesPaise ?? 0) / 100).toLocaleString('en-IN')}`}
          hint={
            data?.nextFeeDueDate
              ? `Next due ${new Date(data.nextFeeDueDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}`
              : 'All dues cleared'
          }
        />
        <StatCard
          color="pink"
          label="Upcoming Deadlines"
          value={data?.deadlines.length ?? 0}
          hint="Next 7 days"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card color="mint" className="space-y-4">
          <PageHeader eyebrow="Schedule" title="Today's classes" />
          {data?.todayClasses.length === 0 ? (
            <p className="text-[15px] opacity-70">No classes scheduled for today.</p>
          ) : (
            <div className="space-y-3">
              {data?.todayClasses.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between rounded-[12px] bg-[var(--surface-soft)] p-3.5"
                >
                  <div>
                    <p className="font-eyebrow">{c.courseCode}</p>
                    <p className="text-[15px] font-[480]">{c.courseName}</p>
                  </div>
                  <div className="text-right text-[13px]">
                    <p className="font-medium">
                      {c.startTime} – {c.endTime}
                    </p>
                    <p className="opacity-70">{c.room}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card color="coral" className="space-y-4">
          <PageHeader eyebrow="Due Soon" title="Upcoming deadlines" />
          {data?.deadlines.length === 0 ? (
            <p className="text-[15px] opacity-70">No deadlines in the next 7 days.</p>
          ) : (
            <div className="space-y-3">
              {data?.deadlines.map((d) => (
                <Link
                  key={d.id}
                  href={`/student/courses/${d.courseId}`}
                  className="flex items-center justify-between rounded-[12px] border border-[var(--hairline-soft)] p-3.5 hover:bg-[var(--surface-soft)] transition-colors"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-eyebrow">{d.courseCode}</span>
                      <StatusBadge status="DUE" label={d.kind} />
                    </div>
                    <p className="mt-1 text-[15px] font-[480]">{d.title}</p>
                  </div>
                  <span className="text-[13px] opacity-75">
                    {new Date(d.dueAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
                  </span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      <Card color="lilac" className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="headline-section">Latest notices</h2>
          <Link href="/student/notices" className="text-[14px] font-medium underline">
            View notice board
          </Link>
        </div>
        <div className="divide-y divide-[var(--hairline-soft)]">
          {data?.notices.map((n) => (
            <div key={n.id} className="flex items-center justify-between py-3">
              <span className="text-[15px] font-[480]">{n.title}</span>
              <span className="text-[13px] opacity-70">
                {new Date(n.publishedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
