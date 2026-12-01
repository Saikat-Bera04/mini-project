'use client';

import type { AttendanceStatus } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FileDropzone } from '@/components/app/FileDropzone';
import { Button, Card, Input } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';
import { cn } from '@/lib/utils';

interface RosterRow {
  studentId: string;
  studentName: string;
  rollNumber: string | null;
  status: AttendanceStatus;
  marked: boolean;
}

export function AttendanceGrid({ courseId }: { courseId: string }) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [focusedRow, setFocusedRow] = useState<number>(0);
  const [sheetFile, setSheetFile] = useState<File | null>(null);

  const { data: roster = [], isLoading } = useQuery({
    queryKey: ['attendance', courseId, date],
    queryFn: () => apiClient.get<RosterRow[]>(`/api/attendance/courses/${courseId}/${date}`),
  });

  useEffect(() => {
    const next: Record<string, AttendanceStatus> = {};
    for (const row of roster) {
      next[row.studentId] = row.status;
    }
    setStatuses(next);
  }, [roster]);

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.put<{ saved: number }>(`/api/attendance/courses/${courseId}/${date}`, {
        records: roster.map((r) => ({
          studentId: r.studentId,
          status: statuses[r.studentId] ?? 'PRESENT',
        })),
      }),
    onSuccess: (res) => {
      toast.success(`Saved attendance for ${res.saved} students`);
      queryClient.invalidateQueries({ queryKey: ['attendance', courseId, date] });
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Failed to save attendance');
    },
  });

  const importMutation = useMutation({
    mutationFn: async () => {
      if (!sheetFile) throw new Error('Select an Excel or CSV file first');
      const form = new FormData();
      form.append('file', sheetFile);
      return apiClient.post<{ saved: number; skipped: number; errors: string[] }>(
        `/api/attendance/courses/${courseId}/${date}/import`,
        form,
      );
    },
    onSuccess: (res) => {
      toast.success(`Imported attendance for ${res.saved} students (${res.skipped} skipped)`);
      if (res.errors.length > 0) {
        toast.warning(res.errors[0]);
      }
      setSheetFile(null);
      queryClient.invalidateQueries({ queryKey: ['attendance', courseId, date] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : (err as Error).message),
  });

  const handleKeyDown = (e: React.KeyboardEvent, idx: number, studentId: string) => {
    const key = e.key.toUpperCase();
    if (key === 'P') {
      e.preventDefault();
      setStatuses((s) => ({ ...s, [studentId]: 'PRESENT' }));
    } else if (key === 'A') {
      e.preventDefault();
      setStatuses((s) => ({ ...s, [studentId]: 'ABSENT' }));
    } else if (key === 'L') {
      e.preventDefault();
      setStatuses((s) => ({ ...s, [studentId]: 'LATE' }));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedRow(Math.min(roster.length - 1, idx + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedRow(Math.max(0, idx - 1));
    }
  };

  const markAllPresent = () => {
    const next: Record<string, AttendanceStatus> = {};
    for (const r of roster) next[r.studentId] = 'PRESENT';
    setStatuses(next);
  };

  return (
    <div className="space-y-6">
      <Card color="mint" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[18px] font-[540]">Import Attendance (Excel / CSV)</h3>
            <p className="text-[13px] opacity-80">
              Columns: <code className="font-mono">rollNumber, status</code> (P / A / L or PRESENT / ABSENT / LATE)
            </p>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              const csv = 'rollNumber,status\nCS24-001,PRESENT\nCS24-002,LATE\nCS24-003,ABSENT\n';
              const blob = new Blob([csv], { type: 'text/csv' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'attendance-template.csv';
              a.click();
              URL.revokeObjectURL(url);
            }}
          >
            Download template
          </Button>
        </div>
        <FileDropzone
          accept=".xlsx,.xls,.csv"
          maxMb={5}
          file={sheetFile}
          onFileSelect={setSheetFile}
          label="Drop Excel (.xlsx/.xls) or CSV attendance sheet"
        />
        {sheetFile && (
          <Button onClick={() => importMutation.mutate()} disabled={importMutation.isPending}>
            {importMutation.isPending ? 'Importing…' : `Import attendance for ${date}`}
          </Button>
        )}
      </Card>

      <Card className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <label className="font-eyebrow block mb-2" htmlFor="att-date">
            Session Date
          </label>
          <Input
            id="att-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="w-48"
          />
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary" onClick={markAllPresent} disabled={roster.length === 0}>
            <Check className="h-4 w-4" />
            Mark all present
          </Button>
          <Button
            onClick={() => saveMutation.mutate()}
            disabled={saveMutation.isPending || roster.length === 0}
          >
            {saveMutation.isPending ? 'Saving…' : 'Save attendance'}
          </Button>
        </div>
      </div>

      <p className="text-[13px] opacity-70">
        Tip: Use keys <kbd className="font-mono">P</kbd>, <kbd className="font-mono">A</kbd>,{' '}
        <kbd className="font-mono">L</kbd> and arrow keys on any row.
      </p>

      {isLoading ? (
        <div className="h-40 rounded-[16px] bg-[var(--surface-soft)] animate-pulse" />
      ) : roster.length === 0 ? (
        <p className="py-8 text-center text-[15px]">No active students enrolled.</p>
      ) : (
        <div className="divide-y divide-[var(--hairline-soft)]">
          {roster.map((row, idx) => {
            const current = statuses[row.studentId] ?? 'PRESENT';
            return (
              <div
                key={row.studentId}
                tabIndex={0}
                onFocus={() => setFocusedRow(idx)}
                onKeyDown={(e) => handleKeyDown(e, idx, row.studentId)}
                className={cn(
                  'flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 px-2 rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]/30',
                  focusedRow === idx && 'bg-[var(--surface-soft)]',
                )}
              >
                <div>
                  <p className="text-[15px] font-[480]">{row.studentName}</p>
                  <p className="font-eyebrow opacity-75">{row.rollNumber ?? '—'}</p>
                </div>

                <div className="inline-flex rounded-[50px] border border-[var(--hairline)] bg-[var(--canvas)] p-1 gap-1">
                  {(['PRESENT', 'ABSENT', 'LATE'] as const).map((st) => {
                    const active = current === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStatuses((s) => ({ ...s, [row.studentId]: st }))}
                        className={cn(
                          'rounded-[50px] px-3.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer',
                          active
                            ? 'bg-black text-white dark:bg-white dark:text-black'
                            : 'hover:bg-[var(--surface-soft)]',
                        )}
                      >
                        {st === 'PRESENT' ? 'P' : st === 'ABSENT' ? 'A' : 'L'}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
      </Card>
    </div>
  );
}
