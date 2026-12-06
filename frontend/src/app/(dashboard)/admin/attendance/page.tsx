'use client';

import { useCallback, useState } from 'react';
import { EmptyState, PageHeader } from '@/components/app/AppPrimitives';
import { AttendanceGrid } from '@/features/attendance/AttendanceGrid';
import { SectionCoursePicker } from '@/features/courses/SectionCoursePicker';

export default function AdminAttendancePage() {
  const [courseId, setCourseId] = useState('');
  const onPick = useCallback((id: string) => setCourseId(id), []);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Attendance"
        title="Manage attendance"
        description="Pick a section and subject, then mark attendance or upload an Excel/CSV sheet. Students see their updated percentage as soon as you save."
      />
      <SectionCoursePicker courseId={courseId} onChange={onPick} />
      {courseId ? (
        <AttendanceGrid key={courseId} courseId={courseId} />
      ) : (
        <EmptyState title="No subject selected" description="Choose a section and subject above." />
      )}
    </div>
  );
}
