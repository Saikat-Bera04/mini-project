'use client';

import type { CourseDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, PageHeader, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function StudentCatalogPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data: catalog } = useQuery({
    queryKey: ['courses', 'catalog', search, page],
    queryFn: () =>
      apiClient.get<{ data: CourseDto[]; meta: { total: number; page: number; pageSize: number } }>(
        `/api/courses?scope=catalog&page=${page}&pageSize=20&search=${encodeURIComponent(search)}`,
      ),
  });

  const { data: enrolled } = useQuery({
    queryKey: ['courses', 'student'],
    queryFn: () => apiClient.get<{ data: CourseDto[] }>('/api/courses?page=1&pageSize=100'),
  });

  const enrolledIds = new Set((enrolled?.data ?? []).map((c) => c.id));

  const enrollMutation = useMutation({
    mutationFn: (courseId: string) => apiClient.post('/api/enrollments', { courseId }),
    onSuccess: () => {
      toast.success('Enrolled in course');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Enrollment failed'),
  });

  const dropMutation = useMutation({
    mutationFn: (courseId: string) => apiClient.delete(`/api/enrollments/${courseId}`),
    onSuccess: () => {
      toast.success('Dropped course');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Drop failed'),
  });

  const columns: ColumnDef<CourseDto>[] = [
    { key: 'code', header: 'Code', render: (c) => <span className="font-eyebrow">{c.code}</span> },
    { key: 'name', header: 'Course', render: (c) => <span className="font-[480]">{c.name}</span> },
    { key: 'instructor', header: 'Instructor', render: (c) => c.instructorName ?? '—' },
    { key: 'credits', header: 'Credits', render: (c) => c.credits },
    {
      key: 'action',
      header: 'Action',
      render: (c) =>
        enrolledIds.has(c.id) ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={() => dropMutation.mutate(c.id)}
            disabled={dropMutation.isPending}
          >
            Drop
          </Button>
        ) : (
          <Button
            size="sm"
            onClick={() => enrollMutation.mutate(c.id)}
            disabled={enrollMutation.isPending}
          >
            Enroll
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Registration"
        title="Course catalog"
        description="Browse open courses and manage your enrollment."
      />
      <DataTable
        data={catalog?.data ?? []}
        columns={columns}
        keyExtractor={(c) => c.id}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        page={page}
        pageSize={20}
        total={catalog?.meta.total ?? 0}
        onPageChange={setPage}
      />
    </div>
  );
}
