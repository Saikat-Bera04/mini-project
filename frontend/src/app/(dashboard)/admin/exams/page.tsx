'use client';

import type { CourseDto, ExamScheduleDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, PageHeader, StatusBadge, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminExamsPage() {
  const queryClient = useQueryClient();
  const [courseId, setCourseId] = useState('');
  const [type, setType] = useState<'INTERNAL' | 'MIDTERM' | 'FINAL'>('FINAL');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('13:00');
  const [room, setRoom] = useState('Hall B-202');

  const { data: exams = [] } = useQuery({
    queryKey: ['exams'],
    queryFn: () => apiClient.get<ExamScheduleDto[]>('/api/exams'),
  });
  const { data: courses } = useQuery({
    queryKey: ['courses', 'admin'],
    queryFn: () => apiClient.get<{ data: CourseDto[] }>('/api/courses?page=1&pageSize=100'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/api/exams', {
        courseId: courseId || courses?.data[0]?.id,
        type,
        date: new Date(date).toISOString(),
        startTime,
        endTime,
        room,
      }),
    onSuccess: () => {
      toast.success('Exam scheduled');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to schedule'),
  });

  const columns: ColumnDef<ExamScheduleDto>[] = [
    { key: 'course', header: 'Course', render: (e) => `${e.courseCode} · ${e.courseName}` },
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
      <PageHeader eyebrow="Examinations" title="Exam schedules" />
      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">Schedule Exam</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            {(courses?.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </Select>
          <Select value={type} onChange={(e) => setType(e.target.value as 'INTERNAL' | 'MIDTERM' | 'FINAL')}>
            <option value="INTERNAL">Internal</option>
            <option value="MIDTERM">Midterm</option>
            <option value="FINAL">Final</option>
          </Select>
          <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Input value={startTime} onChange={(e) => setStartTime(e.target.value)} />
          <Input value={endTime} onChange={(e) => setEndTime(e.target.value)} />
          <Input value={room} onChange={(e) => setRoom(e.target.value)} />
        </div>
        <Button onClick={() => createMutation.mutate()} disabled={!date}>
          Add exam
        </Button>
      </Card>
      <DataTable data={exams} columns={columns} keyExtractor={(e) => e.id} />
    </div>
  );
}
