'use client';

import type { CourseDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { ColorBlock, PageHeader, StatCard } from '@/components/app/AppPrimitives';
import { Button, Card } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';

interface InstructorDashboard {
  courses: CourseDto[];
  ungradedSubmissionsCount: number;
  todayClasses: Array<{
    id: string;
    courseCode: string;
    courseName: string;
    sectionName: string;
    startTime: string;
    endTime: string;
    room: string;
  }>;
  notices: Array<{ id: string; title: string; publishedAt: string }>;
}

const BLOCK_STRIP: Record<string, string> = {
  lime: 'bg-[var(--block-lime)]',
  lilac: 'bg-[var(--block-lilac)]',
  cream: 'bg-[var(--block-cream)]',
  mint: 'bg-[var(--block-mint)]',
  pink: 'bg-[var(--block-pink)]',
  coral: 'bg-[var(--block-coral)]',
};

export default function InstructorDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'instructor'],
    queryFn: () => apiClient.get<InstructorDashboard>('/api/dashboard'),
  });

  if (isLoading) {
    return <div className="h-64 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      <ColorBlock color="lilac">
        <p className="font-eyebrow mb-2">Faculty Workspace</p>
        <h1 className="display-page">Teach, grade, and track.</h1>
        <p className="mt-3 max-w-2xl text-[18px] font-[330]">
          Manage your courses, mark attendance, publish materials, and finalize semester grades.
        </p>
      </ColorBlock>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard color="mint" label="My Courses" value={data?.courses.length ?? 0} />
        <StatCard
          color="coral"
          label="Submissions to Grade"
          value={data?.ungradedSubmissionsCount ?? 0}
          hint="Pending review"
        />
        <StatCard color="cream" label="Today's Classes" value={data?.todayClasses.length ?? 0} />
      </div>

      <div className="space-y-4">
        <h2 className="headline-section">My courses</h2>
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {data?.courses.map((c) => (
            <Card key={c.id} className="overflow-hidden p-0 flex flex-col">
              <div className={`h-3 w-full ${BLOCK_STRIP[c.colorBlock ?? 'lime'] ?? 'bg-[var(--block-lime)]'}`} />
              <div className="p-6 space-y-4">
                <div>
                  <p className="font-eyebrow">
                    {c.code} · {c.enrolledCount ?? 0} Students
                  </p>
                  <h3 className="mt-1 text-[20px] font-[540]">{c.name}</h3>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link href={`/instructor/courses/${c.id}?tab=attendance`}>
                    <Button size="sm">Mark attendance</Button>
                  </Link>
                  <Link href={`/instructor/courses/${c.id}`}>
                    <Button size="sm" variant="secondary">
                      Open course
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card color="mint" className="space-y-4">
          <PageHeader eyebrow="Schedule" title="Today's classes" />
          {data?.todayClasses.length === 0 ? (
            <p className="text-[15px] opacity-70">No classes scheduled today.</p>
          ) : (
            <div className="space-y-2">
              {data?.todayClasses.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between rounded-[12px] bg-[var(--surface-soft)] p-3.5"
                >
                  <div>
                    <p className="font-eyebrow">
                      {s.courseCode} · {s.sectionName}
                    </p>
                    <p className="text-[15px] font-[480]">{s.courseName}</p>
                  </div>
                  <div className="text-right text-[13px]">
                    <p className="font-medium">
                      {s.startTime} – {s.endTime}
                    </p>
                    <p className="opacity-70">{s.room}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="space-y-4">
          <PageHeader eyebrow="Notices" title="Recent announcements" />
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
    </div>
  );
}
