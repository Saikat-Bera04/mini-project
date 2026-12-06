'use client';

import type { CourseDto, DepartmentDto, UserDto } from '@/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, PageHeader, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

function academicYear(d = new Date()) {
  const y = d.getFullYear();
  return d.getMonth() >= 6 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

export default function AdminCoursesPage() {
  const queryClient = useQueryClient();
  const [semester, setSemester] = useState('5');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [credits, setCredits] = useState('4');
  const [departmentId, setDepartmentId] = useState('');
  const [instructorId, setInstructorId] = useState('');

  const { data: courses } = useQuery({
    queryKey: ['courses', 'admin'],
    queryFn: () => apiClient.get<{ data: CourseDto[] }>('/api/courses?page=1&pageSize=100'),
  });
  const { data: depts } = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiClient.get<{ data: DepartmentDto[] }>('/api/departments?page=1&pageSize=50'),
  });
  const { data: instructors } = useQuery({
    queryKey: ['users', 'instructors'],
    queryFn: () => apiClient.get<{ data: UserDto[] }>('/api/users?role=INSTRUCTOR&page=1&pageSize=50'),
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const now = new Date();
      const end = new Date(now.getTime() + 120 * 24 * 60 * 60 * 1000);
      return apiClient.post('/api/courses', {
        code,
        name,
        credits: Number(credits),
        semester: Number(semester) || 1,
        academicYear: academicYear(),
        departmentId: departmentId || depts?.data[0]?.id,
        instructorId: instructorId || instructors?.data[0]?.id,
        isOpenForEnrollment: true,
        startDate: now.toISOString(),
        endDate: end.toISOString(),
        gradingWeights: { assignments: 20, quizzes: 20, internal: 20, final: 40 },
      });
    },
    onSuccess: () => {
      toast.success('Course created');
      setCode('');
      setName('');
      queryClient.invalidateQueries({ queryKey: ['courses'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Creation failed'),
  });

  const columns: ColumnDef<CourseDto>[] = [
    { key: 'code', header: 'Code', render: (c) => <span className="font-eyebrow">{c.code}</span> },
    { key: 'name', header: 'Course', render: (c) => <span className="font-[480]">{c.name}</span> },
    { key: 'dept', header: 'Department', render: (c) => c.departmentName ?? '—' },
    { key: 'inst', header: 'Teacher', render: (c) => c.instructorName ?? '—' },
    { key: 'enrolled', header: 'Enrolled', render: (c) => c.enrolledCount ?? 0 },
  ];

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Curriculum" title="Courses" />
      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">Create Course</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input placeholder="Code (e.g. CS305)" value={code} onChange={(e) => setCode(e.target.value)} />
          <Input placeholder="Course title" value={name} onChange={(e) => setName(e.target.value)} />
          <Input type="number" placeholder="Credits" value={credits} onChange={(e) => setCredits(e.target.value)} />
          <Input
            type="number"
            min={1}
            max={12}
            placeholder="Semester"
            aria-label="Semester"
            value={semester}
            onChange={(e) => setSemester(e.target.value)}
          />
          <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
            {(depts?.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          <Select value={instructorId} onChange={(e) => setInstructorId(e.target.value)}>
            {(instructors?.data ?? []).map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </Select>
        </div>
        <Button onClick={() => createMutation.mutate()} disabled={!code.trim() || !name.trim()}>
          Create course
        </Button>
      </Card>
      <DataTable data={courses?.data ?? []} columns={columns} keyExtractor={(c) => c.id} />
    </div>
  );
}
