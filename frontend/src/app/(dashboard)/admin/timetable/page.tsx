'use client';

import type { CourseDto, SectionDto, TimetableSlotDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { PageHeader } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select } from '@/components/ui/primitives';
import { TimetableGrid } from '@/features/timetable/TimetableGrid';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminTimetablePage() {
  const queryClient = useQueryClient();
  const [sectionId, setSectionId] = useState('');
  const [courseId, setCourseId] = useState('');
  const [dayOfWeek, setDayOfWeek] = useState('1');
  const [startTime, setStartTime] = useState('14:00');
  const [endTime, setEndTime] = useState('15:00');
  const [room, setRoom] = useState('LH-201');

  const { data: slots = [] } = useQuery({
    queryKey: ['timetable', sectionId],
    queryFn: () =>
      apiClient.get<TimetableSlotDto[]>(
        sectionId ? `/api/timetable?sectionId=${sectionId}` : '/api/timetable',
      ),
  });
  const { data: secs } = useQuery({
    queryKey: ['sections'],
    queryFn: () => apiClient.get<{ data: SectionDto[] }>('/api/sections?page=1&pageSize=100'),
  });
  const { data: courses } = useQuery({
    queryKey: ['courses', 'admin'],
    queryFn: () => apiClient.get<{ data: CourseDto[] }>('/api/courses?page=1&pageSize=100'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/api/timetable', {
        sectionId: sectionId || secs?.data[0]?.id,
        courseId: courseId || courses?.data[0]?.id,
        dayOfWeek: Number(dayOfWeek),
        startTime,
        endTime,
        room,
      }),
    onSuccess: () => {
      toast.success('Timetable slot added');
      queryClient.invalidateQueries({ queryKey: ['timetable'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to add slot'),
  });

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Scheduling" title="Timetable" />
      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">Add Slot</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
            {(secs?.data ?? []).map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            {(courses?.data ?? []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.code} — {c.name}
              </option>
            ))}
          </Select>
          <Select value={dayOfWeek} onChange={(e) => setDayOfWeek(e.target.value)}>
            <option value="1">Monday</option>
            <option value="2">Tuesday</option>
            <option value="3">Wednesday</option>
            <option value="4">Thursday</option>
            <option value="5">Friday</option>
            <option value="6">Saturday</option>
          </Select>
          <Input value={startTime} onChange={(e) => setStartTime(e.target.value)} placeholder="09:00" />
          <Input value={endTime} onChange={(e) => setEndTime(e.target.value)} placeholder="10:00" />
          <Input value={room} onChange={(e) => setRoom(e.target.value)} placeholder="Room" />
        </div>
        <Button onClick={() => createMutation.mutate()}>Add slot</Button>
      </Card>
      <TimetableGrid slots={slots} />
    </div>
  );
}
