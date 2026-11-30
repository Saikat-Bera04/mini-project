'use client';

import type { CourseDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { EmptyState, PageHeader } from '@/components/app/AppPrimitives';
import { Button, Card } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';

export default function StudentCoursesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['courses', 'student'],
    queryFn: () => apiClient.get<{ data: CourseDto[] }>('/api/courses?page=1&pageSize=50'),
  });

  const courses = data?.data ?? [];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Learning"
        title="My courses"
        description="Access lecture materials, assignments, and quizzes."
        actions={
          <Link href="/student/catalog">
            <Button variant="secondary">Browse catalog</Button>
          </Link>
        }
      />

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <EmptyState
          title="No enrolled courses"
          description="Browse the course catalog to enroll in open courses."
          action={
            <Link href="/student/catalog">
              <Button>Open catalog</Button>
            </Link>
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((c) => (
            <Card
              key={c.id}
              color={(c.colorBlock as 'lime' | 'lilac' | 'cream' | 'mint' | 'pink' | 'coral') ?? 'lime'}
              className="p-6 flex flex-col justify-between space-y-4"
            >
              <div>
                <p className="font-eyebrow">{c.code} · {c.credits} Credits</p>
                <h3 className="mt-2 text-[20px] font-[540]">{c.name}</h3>
                <p className="mt-1 text-[14px] opacity-80">{c.instructorName}</p>
              </div>
              <Link href={`/student/courses/${c.id}`}>
                <Button className="w-full">Open course</Button>
              </Link>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
