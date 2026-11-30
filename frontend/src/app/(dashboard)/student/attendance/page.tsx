'use client';

import type { AttendanceSummaryDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import {
  AttendanceWarningBadge,
  DataTable,
  PageHeader,
  type ColumnDef,
} from '@/components/app/AppPrimitives';
import { apiClient } from '@/lib/api/ApiClient';

export default function StudentAttendancePage() {
  const { data = [], isLoading } = useQuery({
    queryKey: ['attendance', 'me'],
    queryFn: () => apiClient.get<AttendanceSummaryDto[]>('/api/attendance/me'),
  });

  const columns: ColumnDef<AttendanceSummaryDto>[] = [
    {
      key: 'course',
      header: 'Course',
      render: (r) => (
        <div>
          <span className="font-eyebrow block">{r.courseCode}</span>
          <span className="font-[480]">{r.courseName}</span>
        </div>
      ),
    },
    { key: 'present', header: 'Present', render: (r) => r.present },
    { key: 'late', header: 'Late', render: (r) => r.late },
    { key: 'absent', header: 'Absent', render: (r) => r.absent },
    { key: 'total', header: 'Total', render: (r) => r.total },
    {
      key: 'percent',
      header: 'Attendance',
      render: (r) => (
        <div className="flex items-center gap-2">
          <span className="font-[540]">{r.percent.toFixed(1)}%</span>
          {r.belowThreshold && <AttendanceWarningBadge />}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Attendance"
        title="Attendance record"
        description="Late arrivals count as present. A minimum of 75% is required per course."
      />
      {isLoading ? (
        <div className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
      ) : (
        <DataTable data={data} columns={columns} keyExtractor={(r) => r.courseId} />
      )}
    </div>
  );
}
