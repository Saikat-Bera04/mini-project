'use client';

import type { CourseDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import { PageHeader } from '@/components/app/AppPrimitives';
import { Button, Card } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';

export default function InstructorCoursesPage() {
  const { data } = useQuery({
    queryKey: ['courses', 'instructor'],
    queryFn: () => apiClient.get<{ data: CourseDto[] }>('/api/courses?page=1&pageSize=50'),
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Teaching"
        title="My courses"
        description="Select a course to manage materials, assignments, quizzes, attendance, and grades."
      />
      <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {(data?.data ?? []).map((c) => (
          <Card
            key={c.id}
            color={(c.colorBlock as 'lime' | 'lilac' | 'cream' | 'mint' | 'pink' | 'coral') ?? 'lime'}
            className="p-6 flex flex-col justify-between space-y-4"
          >
            <div>
              <p className="font-eyebrow">{c.code}</p>
              <h3 className="mt-2 text-[20px] font-[540]">{c.name}</h3>
              <p className="mt-1 text-[14px] opacity-80">
                {c.enrolledCount ?? 0} students enrolled
              </p>
            </div>
            <Link href={`/instructor/courses/${c.id}`}>
              <Button className="w-full">Manage course</Button>
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
