'use client';

import type { AttendanceStatus } from '@/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Sparkles, X } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { FileDropzone } from '@/components/app/FileDropzone';
import { Button, Card, Input } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';
import { cn } from '@/lib/utils';

interface RosterRow {
  studentId: string;
  studentName: string;
  rollNumber: string | null;
  sectionId: string | null;
  sectionName: string | null;
  status: AttendanceStatus;
  marked: boolean;
}

interface ImportResult {
  saved: number;
  skipped: number;
  notMarked: string[];
  errors: string[];
  method: 'columns' | 'gemini';
  notes: string | null;
}

function localToday(): string {
  const d = new Date();
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}

/**
 * Teachers mark attendance here. With `readOnly` (admin view) it only shows what the teacher saved.
 */
export function AttendanceGrid({
  courseId,
  readOnly = false,
}: {
  courseId: string;
  readOnly?: boolean;
}) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(localToday);
  const [group, setGroup] = useState<string>(''); // sectionId, '' = whole class
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>({});
  const [focusedRow, setFocusedRow] = useState<number>(0);
  const [sheetFile, setSheetFile] = useState<File | null>(null);
  const [lastImport, setLastImport] = useState<ImportResult | null>(null);
  const rowRefs = useRef<Array<HTMLDivElement | null>>([]);
  const focusRow = (i: number) => {
    setFocusedRow(i);
    rowRefs.current[i]?.focus();
  };

  const { data: fullRoster = [], isLoading } = useQuery({
    queryKey: ['attendance', courseId, date],
    queryFn: () => apiClient.get<RosterRow[]>(`/api/attendance/courses/${courseId}/${date}`),
  });

  const groups = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of fullRoster) if (r.sectionId) m.set(r.sectionId, r.sectionName ?? r.sectionId);
    return [...m].sort((a, b) => a[1].localeCompare(b[1]));
  }, [fullRoster]);

  useEffect(() => {
    if (group && !groups.some(([id]) => id === group)) setGroup('');
  }, [groups, group]);

  const roster = useMemo(
    () => (group ? fullRoster.filter((r) => r.sectionId === group) : fullRoster),
    [fullRoster, group],
  );

  useEffect(() => {
    const next: Record<string, AttendanceStatus> = {};
    for (const row of fullRoster) next[row.studentId] = row.status;
    setStatuses(next);
  }, [fullRoster]);

  const counts = useMemo(() => {
    const c = { PRESENT: 0, ABSENT: 0, LATE: 0 };
    // read-only: only count what was actually saved
    for (const r of roster) if (!readOnly || r.marked) c[statuses[r.studentId] ?? 'PRESENT']++;
    return c;
  }, [roster, statuses, readOnly]);
  const savedCount = roster.filter((r) => r.marked).length;

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.put<{ saved: number }>(`/api/attendance/courses/${courseId}/${date}`, {
        records: roster.map((r) => ({
          studentId: r.studentId,
          status: statuses[r.studentId] ?? 'PRESENT',
        })),
      }),
    onSuccess: (res) => {
      toast.success(`Saved attendance for ${res.saved} students. Students can see it now.`);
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
      const qs = group ? `?sectionId=${encodeURIComponent(group)}` : '';
      return apiClient.post<ImportResult>(
        `/api/attendance/courses/${courseId}/${date}/import${qs}`,
        form,
      );
    },
    onSuccess: (res) => {
      setLastImport(res);
      toast.success(
        `Imported ${res.saved} students${res.method === 'gemini' ? ' (read by Gemini AI)' : ''}`,
      );
      setSheetFile(null);
      queryClient.invalidateQueries({ queryKey: ['attendance', courseId, date] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : (err as Error).message),
  });

  const handleKeyDown = (e: React.KeyboardEvent, idx: number, studentId: string) => {
    const key = e.key.toUpperCase();
    if (key === 'P' || key === 'A' || key === 'L') {
      e.preventDefault();
      const st: AttendanceStatus = key === 'P' ? 'PRESENT' : key === 'A' ? 'ABSENT' : 'LATE';
      setStatuses((s) => ({ ...s, [studentId]: st }));
      focusRow(Math.min(roster.length - 1, idx + 1));
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      focusRow(Math.min(roster.length - 1, idx + 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      focusRow(Math.max(0, idx - 1));
    }
  };

  const setAll = (st: AttendanceStatus) =>
    setStatuses((s) => {
      const next = { ...s };
      for (const r of roster) next[r.studentId] = st;
      return next;
    });

  const downloadTemplate = () => {
    const lines = [
      'rollNumber,name,status',
      ...roster.map((r) => `${r.rollNumber ?? ''},"${r.studentName}",P`),
    ];
    const blob = new Blob([lines.join('\n') + '\n'], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `attendance-${date}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const counted = readOnly ? savedCount : roster.length;
  const percent = counted ? Math.round(((counts.PRESENT + counts.LATE) / counted) * 100) : 0;

  return (
    <div className="space-y-6">
      <Card className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="font-eyebrow block mb-2" htmlFor="att-date">
                Class date
              </label>
              <Input
                id="att-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-48"
              />
            </div>
            {groups.length > 1 && (
              <div>
                <span className="font-eyebrow block mb-2">Group</span>
                <div className="inline-flex flex-wrap rounded-[50px] border border-[var(--hairline)] bg-[var(--canvas)] p-1 gap-1">
                  {[['', 'Whole class'] as [string, string], ...groups].map(([id, name]) => (
                    <button
                      key={id || 'all'}
                      type="button"
                      onClick={() => setGroup(id)}
                      className={cn(
                        'rounded-[50px] px-3.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer',
                        group === id
                          ? 'bg-black text-white dark:bg-white dark:text-black'
                          : 'hover:bg-[var(--surface-soft)]',
                      )}
                    >
                      {name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          {!readOnly && (
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                onClick={() => setAll('PRESENT')}
                disabled={roster.length === 0}
              >
                <Check className="h-4 w-4" />
                All present
              </Button>
              <Button
                variant="secondary"
                onClick={() => setAll('ABSENT')}
                disabled={roster.length === 0}
              >
                <X className="h-4 w-4" />
                All absent
              </Button>
              <Button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending || roster.length === 0}
              >
                {saveMutation.isPending ? 'Saving…' : `Save ${roster.length} students`}
              </Button>
            </div>
          )}
        </div>

        {readOnly && roster.length > 0 && savedCount === 0 ? (
          <p className="text-[14px] opacity-75">
            The teacher has not taken attendance for this date.
          </p>
        ) : (
          roster.length > 0 && (
            <div className="flex flex-wrap gap-x-6 gap-y-2 text-[14px]">
              <span>
                <strong className="font-[540]">{counts.PRESENT}</strong> present
              </span>
              <span>
                <strong className="font-[540]">{counts.ABSENT}</strong> absent
              </span>
              <span>
                <strong className="font-[540]">{counts.LATE}</strong> late
              </span>
              <span>
                <strong className="font-[540]">{percent}%</strong> attendance
              </span>
              <span className="opacity-70">
                {savedCount === roster.length
                  ? 'Saved for this date'
                  : savedCount > 0
                    ? `${savedCount} of ${roster.length} saved`
                    : 'Not saved yet'}
              </span>
            </div>
          )
        )}

        {!readOnly && (
          <p className="text-[13px] opacity-70">
            Tip: click a row and press <kbd className="font-mono">P</kbd>,{' '}
            <kbd className="font-mono">A</kbd> or <kbd className="font-mono">L</kbd>. It moves to
            the next student automatically.
          </p>
        )}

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
                  ref={(el) => {
                    rowRefs.current[idx] = el;
                  }}
                  tabIndex={readOnly ? undefined : 0}
                  onFocus={readOnly ? undefined : () => setFocusedRow(idx)}
                  onKeyDown={readOnly ? undefined : (e) => handleKeyDown(e, idx, row.studentId)}
                  className={cn(
                    'flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 px-2 rounded-[12px] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)]/30',
                    !readOnly && focusedRow === idx && 'bg-[var(--surface-soft)]',
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 text-right text-[12px] opacity-50 tabular-nums">
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[15px] font-[480] truncate">{row.studentName}</p>
                      <p className="font-mono text-[12px] opacity-70">
                        {row.rollNumber ?? '—'}
                        {row.sectionName ? ` · ${row.sectionName}` : ''}
                      </p>
                    </div>
                  </div>

                  {readOnly ? (
                    <span
                      className={cn(
                        'self-start sm:self-auto rounded-[50px] px-3 py-1 text-[13px] font-medium',
                        !row.marked && 'opacity-60',
                        row.marked && current === 'PRESENT' && 'bg-emerald-600 text-white',
                        row.marked && current === 'ABSENT' && 'bg-red-600 text-white',
                        row.marked && current === 'LATE' && 'bg-amber-500 text-black',
                      )}
                    >
                      {row.marked
                        ? current === 'PRESENT'
                          ? 'Present'
                          : current === 'ABSENT'
                            ? 'Absent'
                            : 'Late'
                        : 'Not marked'}
                    </span>
                  ) : (
                    <div className="inline-flex rounded-[50px] border border-[var(--hairline)] bg-[var(--canvas)] p-1 gap-1 self-start sm:self-auto">
                      {(['PRESENT', 'ABSENT', 'LATE'] as const).map((st) => {
                        const active = current === st;
                        return (
                          <button
                            key={st}
                            type="button"
                            aria-label={`${row.studentName} ${st.toLowerCase()}`}
                            onClick={() => setStatuses((s) => ({ ...s, [row.studentId]: st }))}
                            className={cn(
                              'rounded-[50px] px-3.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer',
                              active && st === 'PRESENT' && 'bg-emerald-600 text-white',
                              active && st === 'ABSENT' && 'bg-red-600 text-white',
                              active && st === 'LATE' && 'bg-amber-500 text-black',
                              !active && 'hover:bg-[var(--surface-soft)]',
                            )}
                          >
                            {st === 'PRESENT' ? 'P' : st === 'ABSENT' ? 'A' : 'L'}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {!readOnly && (
        <Card color="mint" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[18px] font-[540] flex items-center gap-2">
                Upload attendance sheet <Sparkles className="h-4 w-4" aria-hidden />
              </h3>
              <p className="text-[13px] opacity-80 max-w-[60ch]">
                Excel or CSV for {date}
                {group ? ` (${groups.find(([id]) => id === group)?.[1]} only)` : ''}. A sheet with{' '}
                <code className="font-mono">rollNumber</code> and{' '}
                <code className="font-mono">status</code> (P/A/L) columns is read directly. Any
                other layout, such as a register with date columns or a list of absentees, is read
                by Gemini AI and matched to roll numbers.
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={downloadTemplate}
              disabled={roster.length === 0}
            >
              Download class sheet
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
              {importMutation.isPending ? 'Reading sheet…' : `Import attendance for ${date}`}
            </Button>
          )}
          {lastImport && (
            <div className="rounded-[12px] bg-[var(--canvas)] p-4 text-[13px] space-y-1">
              <p>
                <strong className="font-[540]">{lastImport.saved}</strong> students saved ·{' '}
                {lastImport.method === 'gemini' ? 'read by Gemini AI' : 'read from sheet columns'}
              </p>
              {lastImport.notes && <p className="opacity-80">{lastImport.notes}</p>}
              {lastImport.notMarked.length > 0 && (
                <p className="opacity-80">
                  Not in the sheet ({lastImport.notMarked.length}):{' '}
                  {lastImport.notMarked.slice(0, 12).join(', ')}
                  {lastImport.notMarked.length > 12 ? '…' : ''}
                </p>
              )}
              {lastImport.errors.slice(0, 5).map((e) => (
                <p key={e} className="text-red-700 dark:text-red-400">
                  {e}
                </p>
              ))}
            </div>
          )}
        </Card>
      )}
    </div>
  );
}
