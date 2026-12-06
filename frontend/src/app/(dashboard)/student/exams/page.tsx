'use client';

import type { ExamScheduleDto } from '@/shared';
import { useQuery } from '@tanstack/react-query';
import {
  DataTable,
  PageHeader,
  StatusBadge,
  type ColumnDef,
} from '@/components/app/AppPrimitives';
import { EXAM_TYPE_LABEL, fmtExamDate, subjectCode } from '@/features/exams/examFormat';
import { apiClient } from '@/lib/api/ApiClient';

export default function StudentExamsPage() {
  const { data = [], isLoading } = useQuery({
    queryKey: ['exams'],
    queryFn: () => apiClient.get<ExamScheduleDto[]>('/api/exams'),
  });

  const columns: ColumnDef<ExamScheduleDto>[] = [
    { key: 'name', header: 'Subject', render: (e) => <span className="font-[480]">{e.courseName}</span> },
    { key: 'course', header: 'Code', render: (e) => <span className="font-mono text-[13px]">{subjectCode(e.courseCode)}</span> },
    { key: 'type', header: 'Exam', render: (e) => <StatusBadge status="PENDING" label={EXAM_TYPE_LABEL[e.type] ?? e.type} /> },
    { key: 'date', header: 'Date', render: (e) => <span className="whitespace-nowrap">{fmtExamDate(e.date)}</span> },
    { key: 'time', header: 'Time', render: (e) => `${e.startTime} – ${e.endTime}` },
    { key: 'room', header: 'Room', render: (e) => e.room },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Examinations"
        title="Exam schedule"
        description="Exam dates for your subjects, as approved by the college office."
      />
      {isLoading ? (
        <div className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
      ) : (
        <DataTable
          data={data}
          columns={columns}
          keyExtractor={(e) => e.id}
          emptyTitle="No exams scheduled yet"
          emptyDescription="Exam dates appear here once the college office approves them."
        />
      )}
    </div>
  );
}
