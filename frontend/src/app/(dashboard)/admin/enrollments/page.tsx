'use client';

import type { CourseDto, EnrollmentDto, SectionDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, PageHeader, StatusBadge, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button, Card, Select } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminEnrollmentsPage() {
  const queryClient = useQueryClient();
  const [sectionId, setSectionId] = useState('');
  const [courseId, setCourseId] = useState('');

  const { data: enrollments } = useQuery({
    queryKey: ['enrollments'],
    queryFn: () => apiClient.get<{ data: EnrollmentDto[] }>('/api/enrollments?page=1&pageSize=50'),
  });
  const { data: secs } = useQuery({
    queryKey: ['sections'],
    queryFn: () => apiClient.get<{ data: SectionDto[] }>('/api/sections?page=1&pageSize=100'),
  });
  const { data: courses } = useQuery({
    queryKey: ['courses', 'admin'],
    queryFn: () => apiClient.get<{ data: CourseDto[] }>('/api/courses?page=1&pageSize=100'),
  });

  const bulkMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ enrolledCount: number; skippedCount: number }>('/api/enrollments/bulk', {
        sectionId: sectionId || secs?.data[0]?.id,
        courseId: courseId || courses?.data[0]?.id,
      }),
    onSuccess: (res) => {
      toast.success(`Enrolled ${res.enrolledCount} students (${res.skippedCount} already enrolled)`);
      queryClient.invalidateQueries({ queryKey: ['enrollments'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Bulk enroll failed'),
  });

  const columns: ColumnDef<EnrollmentDto>[] = [
    { key: 'student', header: 'Student', render: (e) => e.studentName ?? '—' },
    { key: 'roll', header: 'Roll No.', render: (e) => e.rollNumber ?? '—' },
    { key: 'course', header: 'Course', render: (e) => `${e.courseCode} · ${e.courseName}` },
    { key: 'status', header: 'Status', render: (e) => <StatusBadge status={e.status} /> },
  ];

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Registration" title="Enrollments" />
      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">Bulk Enroll Section</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
            {(secs?.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} ({s.departmentName})
              </option>
            ))}
          </Select>
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            {(courses?.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </Select>
        </div>
        <Button onClick={() => bulkMutation.mutate()} disabled={bulkMutation.isPending}>
          Enroll entire section
        </Button>
      </Card>
      <DataTable data={enrollments?.data ?? []} columns={columns} keyExtractor={(e) => e.id} />
    </div>
  );
}
