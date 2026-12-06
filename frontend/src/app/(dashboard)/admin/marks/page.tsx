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
        title="Manage marks & grades"
        description="Pick a section and subject to add assessments, enter or import marks, and release them. Students only see marks after you release them."
      />
      <SectionCoursePicker courseId={courseId} onChange={onPick} color="mint" />
      {courseId ? (
        <GradebookGrid key={courseId} courseId={courseId} />
      ) : (
        <EmptyState title="No subject selected" description="Choose a section and subject above." />
      )}
    </div>
  );
}
