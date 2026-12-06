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
        title="Attendance (view only)"
        description="Teachers take attendance for their own classes. Pick a section, subject and date to see what they recorded."
      />
      <SectionCoursePicker courseId={courseId} onChange={onPick} />
      {courseId ? (
        <AttendanceGrid key={courseId} courseId={courseId} readOnly />
      ) : (
        <EmptyState title="No subject selected" description="Choose a section and subject above." />
      )}
    </div>
  );
}
