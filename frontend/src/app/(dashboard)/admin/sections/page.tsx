'use client';

import type { DepartmentDto, SectionDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, PageHeader, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminSectionsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [semester, setSemester] = useState('3');
  const [academicYear, setAcademicYear] = useState('2026-27');

  const { data: secs } = useQuery({
    queryKey: ['sections'],
    queryFn: () => apiClient.get<{ data: SectionDto[] }>('/api/sections?page=1&pageSize=100'),
  });

  const { data: depts } = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiClient.get<{ data: DepartmentDto[] }>('/api/departments?page=1&pageSize=50'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/api/sections', {
        name,
        departmentId: departmentId || depts?.data[0]?.id,
        semester: Number(semester),
        academicYear,
      }),
    onSuccess: () => {
      toast.success('Section created');
      setName('');
      queryClient.invalidateQueries({ queryKey: ['sections'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Creation failed'),
  });

  const columns: ColumnDef<SectionDto>[] = [
    { key: 'name', header: 'Section', render: (s) => <span className="font-[480]">{s.name}</span> },
    { key: 'dept', header: 'Department', render: (s) => s.departmentName ?? '—' },
    { key: 'sem', header: 'Semester', render: (s) => `Sem ${s.semester}` },
    { key: 'year', header: 'Year', render: (s) => s.academicYear },
  ];

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Academics" title="Sections" />
      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">Add Section</h3>
        <div className="grid gap-3 sm:grid-cols-4">
          <Input placeholder="Section name (e.g. CS-C)" value={name} onChange={(e) => setName(e.target.value)} />
          <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
            {(depts?.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          <Input type="number" placeholder="Semester" value={semester} onChange={(e) => setSemester(e.target.value)} />
          <Input placeholder="Academic year" value={academicYear} onChange={(e) => setAcademicYear(e.target.value)} />
        </div>
        <Button onClick={() => createMutation.mutate()} disabled={!name.trim() || createMutation.isPending}>
          Create section
        </Button>
      </Card>
      <DataTable data={secs?.data ?? []} columns={columns} keyExtractor={(s) => s.id} />
    </div>
  );
}
