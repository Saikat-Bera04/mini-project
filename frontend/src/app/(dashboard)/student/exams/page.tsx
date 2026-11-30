'use client';

import type { ExamScheduleDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import {
  DataTable,
  PageHeader,
  StatusBadge,
  type ColumnDef,
} from '@/components/app/AppPrimitives';
import { apiClient } from '@/lib/api/ApiClient';

export default function StudentExamsPage() {
  const { data = [], isLoading } = useQuery({
    queryKey: ['exams'],
    queryFn: () => apiClient.get<ExamScheduleDto[]>('/api/exams'),
  });

  const columns: ColumnDef<ExamScheduleDto>[] = [
    { key: 'course', header: 'Course', render: (e) => <span className="font-eyebrow">{e.courseCode}</span> },
    { key: 'name', header: 'Title', render: (e) => <span className="font-[480]">{e.courseName}</span> },
    { key: 'type', header: 'Type', render: (e) => <StatusBadge status="PENDING" label={e.type} /> },
    {
      key: 'date',
      header: 'Date',
      render: (e) => new Date(e.date).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }),
    },
    { key: 'time', header: 'Time', render: (e) => `${e.startTime} – ${e.endTime}` },
    { key: 'room', header: 'Room', render: (e) => e.room },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Examinations"
        title="Exam schedule"
        description="Upcoming midterm and final examinations for your enrolled courses."
      />
      {isLoading ? (
        <div className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
      ) : (
        <DataTable data={data} columns={columns} keyExtractor={(e) => e.id} />
      )}
    </div>
  );
}
