'use client';

import type { TimetableSlotDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/app/AppPrimitives';
import { TimetableGrid } from '@/features/timetable/TimetableGrid';
import { apiClient } from '@/lib/api/ApiClient';

export default function StudentTimetablePage() {
  const { data = [], isLoading } = useQuery({
    queryKey: ['timetable'],
    queryFn: () => apiClient.get<TimetableSlotDto[]>('/api/timetable'),
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Schedule"
        title="Weekly timetable"
        description="Your section's Monday to Saturday class schedule."
      />
      {isLoading ? (
        <div className="h-64 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
      ) : (
        <TimetableGrid slots={data} />
      )}
    </div>
  );
}
