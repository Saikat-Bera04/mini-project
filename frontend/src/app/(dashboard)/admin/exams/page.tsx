'use client';

import type { ExamScheduleDto, ExamStatus } from '@/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog, DataTable, PageHeader, StatusBadge, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button, Textarea } from '@/components/ui/primitives';
import { EXAM_STATUS_LABEL, EXAM_TYPE_LABEL, fmtExamDate, sectionOf, subjectCode } from '@/features/exams/examFormat';
import { apiClient, ApiError } from '@/lib/api/ApiClient';
import { cn } from '@/lib/utils';

const TABS: Array<[ExamStatus | '', string]> = [
  ['PENDING', 'Waiting for approval'],
  ['APPROVED', 'Approved'],
  ['REJECTED', 'Not approved'],
  ['', 'All'],
];

function RejectDialog({ exam, onClose }: { exam: ExamScheduleDto; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [note, setNote] = useState('');
  const reject = useMutation({
    mutationFn: () => apiClient.post(`/api/exams/${exam.id}/reject`, { note: note.trim() }),
    onSuccess: () => {
      toast.success('Sent back to the teacher with your reason');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
      onClose();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Could not reject'),
  });
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md space-y-4 rounded-[24px] border border-[var(--hairline)] bg-[var(--canvas)] p-6 shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
        <div>
          <h2 className="text-[22px] font-[540]">Don’t approve this date?</h2>
          <p className="mt-1 text-[14px] opacity-75">
            {exam.courseName} ({sectionOf(exam) ?? exam.courseCode}) · {fmtExamDate(exam.date)}, {exam.startTime}–
            {exam.endTime}. The teacher will see your reason and can propose a new date.
          </p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-[13px] font-[500]">Reason</span>
          <Textarea
            rows={3}
            autoFocus
            placeholder="e.g. Clashes with the university practical exam, please move to the next week"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={300}
          />
        </label>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={reject.isPending}>
            Cancel
          </Button>
          <Button onClick={() => reject.mutate()} disabled={!note.trim() || reject.isPending}>
            {reject.isPending ? 'Sending…' : 'Send back to teacher'}
          </Button>
        </div>
      </div>
    </div>
  );
}

export default function AdminExamsPage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<ExamStatus | ''>('PENDING');
  const [rejecting, setRejecting] = useState<ExamScheduleDto | null>(null);
  const [removing, setRemoving] = useState<ExamScheduleDto | null>(null);

  // One request for everything; tabs filter on the client so the counts stay in sync
  const { data: exams = [], isLoading } = useQuery({
    queryKey: ['exams', 'admin'],
    queryFn: () => apiClient.get<ExamScheduleDto[]>('/api/exams'),
  });
  const counts = exams.reduce<Record<string, number>>((acc, e) => ({ ...acc, [e.status]: (acc[e.status] ?? 0) + 1 }), {});
  const rows = tab ? exams.filter((e) => e.status === tab) : exams;

  const approve = useMutation({
    mutationFn: (id: string) => apiClient.post(`/api/exams/${id}/approve`, {}),
    onSuccess: () => {
      toast.success('Approved. Students can see this exam now.');
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Could not approve'),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/exams/${id}`),
    onSuccess: () => {
      toast.success('Exam cancelled');
      setRemoving(null);
      queryClient.invalidateQueries({ queryKey: ['exams'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Could not cancel'),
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
    { key: 'by', header: 'Proposed by', render: (e) => e.requestedByName ?? e.teacherName ?? '—' },
    {
      key: 'status',
      header: 'Status',
      render: (e) => (
        <div className="max-w-[240px]">
          <StatusBadge status={e.status} label={EXAM_STATUS_LABEL[e.status]} />
          {e.status === 'REJECTED' && e.reviewNote && <p className="mt-1 text-[12px] opacity-70">“{e.reviewNote}”</p>}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (e) => (
        <div className="flex flex-wrap justify-end gap-2">
          {e.status !== 'APPROVED' && (
            <Button size="sm" onClick={() => approve.mutate(e.id)} disabled={approve.isPending}>
              <Check className="h-4 w-4" />
              Approve
            </Button>
          )}
          {e.status === 'PENDING' && (
            <Button size="sm" variant="secondary" onClick={() => setRejecting(e)}>
              <X className="h-4 w-4" />
              Reject
            </Button>
          )}
          {e.status === 'APPROVED' && (
            <Button size="sm" variant="ghost" onClick={() => setRemoving(e)}>
              Cancel exam
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Examinations"
        title="Exam approvals"
        description="Teachers propose exam dates for their subjects. Approve a date to publish it to the students of that section, or send it back with a reason."
      />

      <div className="inline-flex flex-wrap gap-1 rounded-[50px] border border-[var(--hairline)] bg-[var(--canvas)] p-1">
        {TABS.map(([value, label]) => (
          <button
            key={value || 'all'}
            type="button"
            onClick={() => setTab(value)}
            className={cn(
              'rounded-[50px] px-4 py-1.5 text-[14px] font-medium transition-colors cursor-pointer',
              tab === value ? 'bg-black text-white dark:bg-white dark:text-black' : 'hover:bg-[var(--surface-soft)]',
            )}
          >
            {label}
            <span className="ml-1.5 tabular-nums opacity-70">{value ? (counts[value] ?? 0) : exams.length}</span>
          </button>
        ))}
      </div>

      {isLoading ? (
        <div className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
      ) : (
        <DataTable
          data={rows}
          columns={columns}
          keyExtractor={(e) => e.id}
          emptyTitle={tab === 'PENDING' ? 'Nothing waiting for approval' : 'No exams here'}
          emptyDescription={
            tab === 'PENDING'
              ? 'When a teacher proposes an exam date it shows up here.'
              : 'Exams will appear here once teachers propose them.'
          }
        />
      )}

      {rejecting && <RejectDialog exam={rejecting} onClose={() => setRejecting(null)} />}
      <ConfirmDialog
        open={!!removing}
        title="Cancel this exam?"
        description={`${removing?.courseName ?? ''} on ${removing ? fmtExamDate(removing.date) : ''} will be removed from the students' exam schedule.`}
        confirmLabel="Cancel exam"
        loading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
        onCancel={() => setRemoving(null)}
      />
    </div>
  );
}
