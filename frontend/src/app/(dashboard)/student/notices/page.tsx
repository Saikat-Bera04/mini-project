'use client';

import { PageHeader } from '@/components/app/AppPrimitives';
import { NoticeBoard } from '@/features/announcements/NoticeBoard';

export default function StudentNoticesPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Communications"
        title="Notice board"
        description="Campus-wide, department, and course announcements."
      />
      <NoticeBoard />
    </div>
  );
}
