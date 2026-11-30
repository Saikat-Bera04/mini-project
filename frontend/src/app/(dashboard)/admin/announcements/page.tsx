'use client';

import type { DepartmentDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select, Textarea } from '@/components/ui/primitives';
import { NoticeBoard } from '@/features/announcements/NoticeBoard';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminAnnouncementsPage() {
  const queryClient = useQueryClient();
  const [audience, setAudience] = useState<'ALL' | 'DEPARTMENT'>('ALL');
  const [departmentId, setDepartmentId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [pinned, setPinned] = useState(false);

  const { data: depts } = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiClient.get<{ data: DepartmentDto[] }>('/api/departments?page=1&pageSize=50'),
  });

  const postMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/api/announcements', {
        title,
        body,
        audience,
        departmentId: audience === 'DEPARTMENT' ? departmentId || depts?.data[0]?.id : null,
        pinned,
      }),
    onSuccess: () => {
      toast.success('Announcement published');
      setTitle('');
      setBody('');
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to publish'),
  });

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Communications" title="Announcements" />
      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">Broadcast Notice</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          <Select value={audience} onChange={(e) => setAudience(e.target.value as 'ALL' | 'DEPARTMENT')}>
            <option value="ALL">All Campus</option>
            <option value="DEPARTMENT">Specific Department</option>
          </Select>
          {audience === 'DEPARTMENT' && (
            <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              {(depts?.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
          )}
        </div>
        <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Textarea placeholder="Message body" value={body} onChange={(e) => setBody(e.target.value)} />
        <label className="flex items-center gap-2 text-[14px]">
          <input type="checkbox" checked={pinned} onChange={(e) => setPinned(e.target.checked)} />
          Pin to top of notice board
        </label>
        <Button onClick={() => postMutation.mutate()} disabled={!title.trim() || !body.trim()}>
          Publish notice
        </Button>
      </Card>
      <NoticeBoard />
    </div>
  );
}
