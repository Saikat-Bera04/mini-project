'use client';

import { useCallback, useState } from 'react';
import { EmptyState, PageHeader } from '@/components/app/AppPrimitives';
import { SectionCoursePicker } from '@/features/courses/SectionCoursePicker';
import { GradebookGrid } from '@/features/grades/GradebookGrid';

export default function AdminMarksPage() {
  const [courseId, setCourseId] = useState('');
  const onPick = useCallback((id: string) => setCourseId(id), []);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Academics"
        title="Marks & grades (view only)"
        description="Teachers add assessments, enter marks and release them to students. Pick a section and subject to see the marks."
      />
      <SectionCoursePicker courseId={courseId} onChange={onPick} color="mint" />
      {courseId ? (
        <GradebookGrid key={courseId} courseId={courseId} readOnly />
      ) : (
        <EmptyState title="No subject selected" description="Choose a section and subject above." />
      )}
    </div>
  );
}
