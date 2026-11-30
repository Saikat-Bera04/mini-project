'use client';

import type { DepartmentDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, PageHeader, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button, Card, Input } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminDepartmentsPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');

  const { data } = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiClient.get<{ data: DepartmentDto[] }>('/api/departments?page=1&pageSize=50'),
  });

  const createMutation = useMutation({
    mutationFn: () => apiClient.post('/api/departments', { name, code }),
    onSuccess: () => {
      toast.success('Department created');
      setName('');
      setCode('');
      queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Creation failed'),
  });

  const columns: ColumnDef<DepartmentDto>[] = [
    { key: 'code', header: 'Code', render: (d) => <span className="font-eyebrow">{d.code}</span> },
    { key: 'name', header: 'Department', render: (d) => <span className="font-[480]">{d.name}</span> },
  ];

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Academics" title="Departments" />
      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">Add Department</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input placeholder="Department name" value={name} onChange={(e) => setName(e.target.value)} />
          <Input placeholder="Code (e.g. EC)" value={code} onChange={(e) => setCode(e.target.value)} />
        </div>
        <Button
          onClick={() => createMutation.mutate()}
          disabled={!name.trim() || !code.trim() || createMutation.isPending}
        >
          Create department
        </Button>
      </Card>
      <DataTable data={data?.data ?? []} columns={columns} keyExtractor={(d) => d.id} />
    </div>
  );
}
