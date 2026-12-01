'use client';

import type { CourseDto, DepartmentDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { EmptyState, PageHeader } from '@/components/app/AppPrimitives';
import { Card, Select } from '@/components/ui/primitives';
import { AttendanceGrid } from '@/features/attendance/AttendanceGrid';
import { apiClient } from '@/lib/api/ApiClient';

export default function AdminAttendancePage() {
  const [departmentId, setDepartmentId] = useState<string>('');
  const [courseId, setCourseId] = useState<string>('');

  const { data: depts } = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiClient.get<{ data: DepartmentDto[] }>('/api/departments?page=1&pageSize=50'),
  });

  const { data: courses } = useQuery({
    queryKey: ['courses', 'admin', departmentId],
    queryFn: () =>
      apiClient.get<{ data: CourseDto[] }>(
        `/api/courses?page=1&pageSize=100${departmentId ? `&departmentId=${departmentId}` : ''}`,
      ),
  });

  useEffect(() => {
    const firstCourse = courses?.data?.[0];
    if (firstCourse && !courses?.data.some((c) => c.id === courseId)) {
      setCourseId(firstCourse.id);
    }
  }, [courses, courseId]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Attendance"
        title="Manage attendance"
        description="Filter by department and subject, mark attendance manually or upload an Excel/CSV sheet. Updates reflect immediately on the student portal."
      />

      <Card color="lime" className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="font-eyebrow block mb-2" htmlFor="att-dept">
            Department
          </label>
          <Select
            id="att-dept"
            value={departmentId}
            onChange={(e) => {
              setDepartmentId(e.target.value);
              setCourseId('');
            }}
          >
            <option value="">All Departments</option>
            {(depts?.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <label className="font-eyebrow block mb-2" htmlFor="att-course">
            Course / Subject
          </label>
          <Select
            id="att-course"
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
          >
            {(courses?.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </Select>
        </div>
      </Card>

      {courseId ? (
        <AttendanceGrid courseId={courseId} />
      ) : (
        <EmptyState
          title="No course selected"
          description="Select a department and course above to mark or import attendance."
        />
      )}
    </div>
  );
}
