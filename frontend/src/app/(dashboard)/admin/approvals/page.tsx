'use client';

import type { UserDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  DataTable,
  PageHeader,
  StatusBadge,
  type ColumnDef,
} from '@/components/app/AppPrimitives';
import { Button } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminApprovalsPage() {
  const queryClient = useQueryClient();

  const { data } = useQuery({
    queryKey: ['users', 'pending'],
    queryFn: () => apiClient.get<{ data: UserDto[] }>('/api/users?status=PENDING&page=1&pageSize=50'),
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/api/users/${id}/approve`),
    onSuccess: () => {
      toast.success('Registration approved');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Approval failed'),
  });

  const rejectMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/api/users/${id}/reject`),
    onSuccess: () => {
      toast.success('Registration rejected');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Rejection failed'),
  });

  const columns: ColumnDef<UserDto>[] = [
    {
      key: 'name',
      header: 'Applicant',
      render: (u) => (
        <div>
          <p className="font-[480]">{u.name}</p>
          <p className="text-[12px] opacity-70">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'roll',
      header: 'Student ID',
      render: (u) => u.studentProfile?.rollNumber ?? '—',
    },
    { key: 'status', header: 'Status', render: (u) => <StatusBadge status={u.status} /> },
    {
      key: 'actions',
      header: 'Decision',
      render: (u) => (
        <div className="flex gap-2">
          <Button size="sm" onClick={() => approveMutation.mutate(u.id)}>
            Approve
          </Button>
          <Button size="sm" variant="secondary" onClick={() => rejectMutation.mutate(u.id)}>
            Reject
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Onboarding"
        title="Pending approvals"
        description="Review self-registered student accounts before granting portal access."
      />
      <DataTable
        data={data?.data ?? []}
        columns={columns}
        keyExtractor={(u) => u.id}
        emptyTitle="No pending approvals"
        emptyDescription="All student registrations have been reviewed."
      />
    </div>
  );
}
