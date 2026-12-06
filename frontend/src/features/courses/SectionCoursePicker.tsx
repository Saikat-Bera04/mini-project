'use client';

import type { CourseDto } from '@/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useState } from 'react';
import { Card, Select } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';

/** Section key from a course code like "PCC-CS502-5A" → "5A"; other courses → "Other". */
function sectionOf(code: string): string {
  const m = code.match(/-(\d[A-Z])$/);
  return m ? m[1]! : 'Other';
}

export function SectionCoursePicker({
  courseId,
  onChange,
  color = 'lime',
}: {
  courseId: string;
  onChange: (courseId: string, course: CourseDto | undefined) => void;
  color?: 'lime' | 'mint' | 'lilac';
}) {
  const { data } = useQuery({
    queryKey: ['courses', 'admin-all'],
    queryFn: () => apiClient.get<{ data: CourseDto[] }>('/api/courses?page=1&pageSize=100'),
  });
  const courses = useMemo(() => data?.data ?? [], [data]);

  const sections = useMemo(
    () => [...new Set(courses.map((c) => sectionOf(c.code)))].sort((a, b) => (a === 'Other' ? 1 : b === 'Other' ? -1 : a.localeCompare(b))),
    [courses],
  );
  const [section, setSection] = useState('');
  const activeSection = section || sections[0] || '';
  const inSection = useMemo(
    () => courses.filter((c) => sectionOf(c.code) === activeSection).sort((a, b) => a.code.localeCompare(b.code)),
    [courses, activeSection],
  );

  useEffect(() => {
    if (inSection.length && !inSection.some((c) => c.id === courseId)) {
      onChange(inSection[0]!.id, inSection[0]);
    }
  }, [inSection, courseId, onChange]);

  return (
    <Card color={color} className="grid gap-4 sm:grid-cols-[200px_1fr]">
      <div>
        <label className="font-eyebrow block mb-2" htmlFor="pick-section">
          Section
        </label>
        <Select id="pick-section" value={activeSection} onChange={(e) => setSection(e.target.value)}>
          {sections.map((s) => (
            <option key={s} value={s}>
              {s === 'Other' ? 'Other courses' : `CSE ${s}`}
            </option>
          ))}
        </Select>
      </div>
      <div>
        <label className="font-eyebrow block mb-2" htmlFor="pick-course">
          Subject
        </label>
        <Select
          id="pick-course"
          value={courseId}
          onChange={(e) => onChange(e.target.value, courses.find((c) => c.id === e.target.value))}
        >
          {inSection.map((c) => (
            <option key={c.id} value={c.id}>
              {c.code.replace(/-\d[A-Z]$/, '')} · {c.name}
              {c.instructorName ? ` · ${c.instructorName}` : ''}
            </option>
          ))}
        </Select>
      </div>
    </Card>
  );
}
