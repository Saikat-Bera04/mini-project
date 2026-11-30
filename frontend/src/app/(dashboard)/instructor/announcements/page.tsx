'use client';

import type { CourseDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select, Textarea } from '@/components/ui/primitives';
import { NoticeBoard } from '@/features/announcements/NoticeBoard';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function InstructorAnnouncementsPage() {
  const queryClient = useQueryClient();
  const [courseId, setCourseId] = useState('');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');

  const { data: courses } = useQuery({
    queryKey: ['courses', 'instructor'],
    queryFn: () => apiClient.get<{ data: CourseDto[] }>('/api/courses?page=1&pageSize=50'),
  });

  const postMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/api/announcements', {
        title,
        body,
        audience: 'COURSE',
        courseId: courseId || courses?.data[0]?.id,
        pinned: false,
      }),
    onSuccess: () => {
      toast.success('Announcement posted');
      setTitle('');
      setBody('');
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to post'),
  });

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Communications" title="Announcements" />
      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">Post to Course</h3>
        <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
          {courses?.data.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code} — {c.name}
            </option>
          ))}
        </Select>
        <Input placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
        <Textarea placeholder="Message" value={body} onChange={(e) => setBody(e.target.value)} />
        <Button
          onClick={() => postMutation.mutate()}
          disabled={!title.trim() || !body.trim() || postMutation.isPending}
        >
          Publish announcement
        </Button>
      </Card>
      <NoticeBoard />
    </div>
  );
}
