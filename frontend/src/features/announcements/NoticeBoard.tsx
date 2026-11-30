'use client';

import type { AnnouncementDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import { Pin } from 'lucide-react';
import { EmptyState, StatusBadge } from '@/components/app/AppPrimitives';
import { Card } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';

export function NoticeBoard() {
  const { data, isLoading } = useQuery({
    queryKey: ['announcements'],
    queryFn: () =>
      apiClient.get<{ data: AnnouncementDto[] }>('/api/announcements?page=1&pageSize=30'),
  });

  if (isLoading) {
    return <div className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />;
  }

  const items = data?.data ?? [];
  if (items.length === 0) {
    return (
      <EmptyState
        title="No announcements yet"
        description="Campus and course notices will appear here as soon as they are published."
      />
    );
  }

  const palette = ['lime', 'lilac', 'cream', 'mint', 'pink', 'coral'] as const;

  return (
    <div className="space-y-4">
      {items.map((a, idx) => (
        <Card key={a.id} color={palette[idx % palette.length]} className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {a.pinned && <Pin className="h-4 w-4" aria-label="Pinned" />}
              <h3 className="text-[20px] font-[540]">{a.title}</h3>
            </div>
            <StatusBadge
              status="PENDING"
              label={
                a.audience === 'ALL'
                  ? 'Campus-wide'
                  : a.departmentName ?? a.courseName ?? a.audience
              }
            />
          </div>
          <p className="text-[15px] font-[330]">{a.body}</p>
          <p className="font-eyebrow pt-1 opacity-70">
            {a.authorName ?? 'Staff'} ·{' '}
            {new Date(a.publishedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
          </p>
        </Card>
      ))}
    </div>
  );
}
