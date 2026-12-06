'use client';

import type { CourseDto, ExamScheduleDto } from '@/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog, DataTable, PageHeader, StatusBadge, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select } from '@/components/ui/primitives';
import { EXAM_STATUS_LABEL, EXAM_TYPE_LABEL, fmtExamDate, sectionOf, subjectCode } from '@/features/exams/examFormat';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

type ExamType = 'INTERNAL' | 'MIDTERM' | 'FINAL';
const today = () => new Date().toISOString().slice(0, 10);

function ProposeForm({ courses, onDone }: { courses: CourseDto[]; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [courseId, setCourseId] = useState(courses[0]?.id ?? '');
  const [type, setType] = useState<ExamType>('INTERNAL');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('10:00');
  const [endTime, setEndTime] = useState('11:30');
  const [room, setRoom] = useState('');

  const propose = useMutation({
    mutationFn: () =>
      apiClient.post('/api/exams', {
        courseId,
        type,
        // noon IST keeps the calendar day stable in every timezone
        date: new Date(`${date}T12:00:00+05:30`).toISOString(),
        startTime,
        endTime,
        room: room.trim(),
      }),
    onSuccess: () => {
      toast.success('Sent to the admin for approval. Students see it once it’s approved.');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      onDone();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Could not send'),
  });

  const missing = [!courseId && 'a subject', !date && 'a date', !room.trim() && 'a room', endTime <= startTime && 'an end time after the start'].filter(
    Boolean,
  ) as string[];

  return (
    <Card className="space-y-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[20px] font-[540]">Propose an exam date</h3>
          <p className="text-[14px] opacity-70">The admin approves it first, then it’s published to the section’s students.</p>
        </div>
        <Button variant="icon" size="sm" onClick={onDone} aria-label="Close">
          <X className="h-4 w-4" />
        </Button>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <label className="space-y-1.5 sm:col-span-2 lg:col-span-1">
          <span className="text-[13px] font-[500]">Subject</span>
          <Select value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({subjectCode(c.code)}
                {sectionOf({ courseCode: c.code }) ? ` · ${sectionOf({ courseCode: c.code })}` : ''})
              </option>
            ))}
          </Select>
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Exam</span>
          <Select value={type} onChange={(e) => setType(e.target.value as ExamType)}>
            <option value="INTERNAL">Internal</option>
            <option value="MIDTERM">Mid-term</option>
            <option value="FINAL">Final</option>
          </Select>
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Date</span>
          <Input type="date" min={today()} value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Starts</span>
          <Input type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Ends</span>
          <Input type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Room</span>
          <Input placeholder="e.g. Room 304" value={room} onChange={(e) => setRoom(e.target.value)} maxLength={40} />
        </label>
      </div>
      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-[var(--hairline-soft)] pt-5">
        {missing.length > 0 && <span className="text-[13px] opacity-60">Add {missing.join(', ')}</span>}
        <Button onClick={() => propose.mutate()} disabled={missing.length > 0 || propose.isPending}>
          {propose.isPending ? 'Sending…' : 'Send for approval'}
        </Button>
      </div>
    </Card>
  );
}

export default function InstructorExamsPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [withdrawing, setWithdrawing] = useState<ExamScheduleDto | null>(null);

  const { data: exams = [], isLoading } = useQuery({
    queryKey: ['exams', 'mine'],
    queryFn: () => apiClient.get<ExamScheduleDto[]>('/api/exams'),
  });
  const { data: coursesRes } = useQuery({
    queryKey: ['courses', 'mine'],
    queryFn: () => apiClient.get<{ data: CourseDto[] }>('/api/courses?page=1&pageSize=100'),
  });
  const courses = useMemo(
    () => [...(coursesRes?.data ?? [])].sort((a, b) => a.code.localeCompare(b.code)),
    [coursesRes],
  );
  const pending = exams.filter((e) => e.status === 'PENDING').length;

  const withdraw = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/exams/${id}`),
    onSuccess: () => {
      toast.success('Proposal withdrawn');
      setWithdrawing(null);
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Could not withdraw'),
  });

  const columns: ColumnDef<ExamScheduleDto>[] = [
    {
      key: 'subject',
      header: 'Subject',
      render: (e) => (
        <div className="min-w-[180px]">
          <p className="font-[500]">{e.courseName}</p>
          <p className="font-mono text-[12px] opacity-60">
            {subjectCode(e.courseCode)}
            {sectionOf(e) ? ` · Section ${sectionOf(e)}` : ''}
          </p>
        </div>
      ),
    },
    { key: 'type', header: 'Exam', render: (e) => EXAM_TYPE_LABEL[e.type] ?? e.type },
    {
      key: 'when',
      header: 'Date & time',
      render: (e) => (
        <div className="whitespace-nowrap">
          <p>{fmtExamDate(e.date)}</p>
          <p className="text-[12px] opacity-70 tabular-nums">
            {e.startTime}–{e.endTime} · {e.room}
          </p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (e) => (
        <div className="max-w-[260px]">
          <StatusBadge status={e.status} label={EXAM_STATUS_LABEL[e.status]} />
          {e.status === 'REJECTED' && e.reviewNote && (
            <p className="mt-1 text-[12px] opacity-75">Admin: “{e.reviewNote}”</p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (e) =>
        e.status === 'APPROVED' ? (
          <span className="text-[12px] opacity-60">Published</span>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setWithdrawing(e)}>
            {e.status === 'REJECTED' ? 'Remove' : 'Withdraw'}
          </Button>
        ),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow="Examinations"
          title="Exam dates"
          description={`Propose exam dates for your subjects. The admin approves them before students can see them.${pending ? ` ${pending} waiting for approval.` : ''}`}
        />
        {!showForm && (
          <Button onClick={() => setShowForm(true)} disabled={courses.length === 0}>
            <Plus className="h-4 w-4" />
            Propose exam date
          </Button>
        )}
      </div>

      {showForm && courses.length > 0 && <ProposeForm courses={courses} onDone={() => setShowForm(false)} />}

      {isLoading ? (
        <div className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
      ) : (
        <DataTable
          data={exams}
          columns={columns}
          keyExtractor={(e) => e.id}
          emptyTitle="No exam dates yet"
          emptyDescription="Press Propose exam date to send one to the admin."
        />
      )}

      <ConfirmDialog
        open={!!withdrawing}
        title={withdrawing?.status === 'REJECTED' ? 'Remove this proposal?' : 'Withdraw this proposal?'}
        description={`${withdrawing?.courseName ?? ''} on ${withdrawing ? fmtExamDate(withdrawing.date) : ''}.`}
        confirmLabel={withdrawing?.status === 'REJECTED' ? 'Remove' : 'Withdraw'}
        loading={withdraw.isPending}
        onConfirm={() => withdrawing && withdraw.mutate(withdrawing.id)}
        onCancel={() => setWithdrawing(null)}
      />
    </div>
  );
}
