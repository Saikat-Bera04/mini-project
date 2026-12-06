'use client';

import type { AttendanceSummaryDto } from '@/shared';
import { useQuery } from '@tanstack/react-query';
import { EmptyState, PageHeader } from '@/components/app/AppPrimitives';
import { Card } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';
import { cn } from '@/lib/utils';

const THRESHOLD = 75;

/** Classes a student can still skip and stay ≥ 75%, or must attend in a row to get back to 75%. */
function guidance(attended: number, total: number): string {
  if (total === 0) return 'No classes recorded yet';
  const pct = (attended / total) * 100;
  if (pct >= THRESHOLD) {
    const canMiss = Math.floor(attended / (THRESHOLD / 100) - total);
    return canMiss > 0 ? `You can miss ${canMiss} more class${canMiss === 1 ? '' : 'es'} and stay above 75%` : 'Right at the limit, so don’t miss the next class';
  }
  const need = Math.ceil((THRESHOLD / 100 * total - attended) / (1 - THRESHOLD / 100));
  return `Attend the next ${need} class${need === 1 ? '' : 'es'} in a row to reach 75%`;
}

function tone(pct: number, total: number) {
  if (total === 0) return 'bg-[var(--hairline)]';
  if (pct >= THRESHOLD) return 'bg-emerald-600';
  if (pct >= 60) return 'bg-amber-500';
  return 'bg-red-600';
}

export default function StudentAttendancePage() {
  const { data = [], isLoading } = useQuery({
    queryKey: ['attendance', 'me'],
    queryFn: () => apiClient.get<AttendanceSummaryDto[]>('/api/attendance/me'),
  });

  const totals = data.reduce(
    (acc, r) => ({ attended: acc.attended + r.present + r.late, total: acc.total + r.total }),
    { attended: 0, total: 0 },
  );
  const overall = totals.total ? (totals.attended / totals.total) * 100 : 0;
  const lowCount = data.filter((r) => r.total > 0 && r.percent < THRESHOLD).length;
  const rows = [...data].sort((a, b) => a.courseCode.localeCompare(b.courseCode));

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Attendance"
        title="My attendance"
        description="Updated as soon as your teacher or the office saves attendance. Late counts as present. You need at least 75% in every subject."
      />

      {isLoading ? (
        <div className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
      ) : data.length === 0 ? (
        <EmptyState title="No subjects yet" description="You are not enrolled in any subjects yet." />
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card color={overall >= THRESHOLD || totals.total === 0 ? 'mint' : 'lilac'} className="sm:col-span-1">
              <p className="font-eyebrow">Overall</p>
              <p className="mt-2 text-[44px] leading-none font-[560] tabular-nums">
                {totals.total ? `${overall.toFixed(1)}%` : '—'}
              </p>
              <p className="mt-2 text-[13px] opacity-80">
                {totals.attended} of {totals.total} classes attended
              </p>
            </Card>
            <Card>
              <p className="font-eyebrow">Subjects</p>
              <p className="mt-2 text-[44px] leading-none font-[560] tabular-nums">{data.length}</p>
              <p className="mt-2 text-[13px] opacity-80">this semester</p>
            </Card>
            <Card>
              <p className="font-eyebrow">Below 75%</p>
              <p className={cn('mt-2 text-[44px] leading-none font-[560] tabular-nums', lowCount > 0 && 'text-red-600')}>
                {lowCount}
              </p>
              <p className="mt-2 text-[13px] opacity-80">{lowCount ? 'subjects need attention' : 'all subjects on track'}</p>
            </Card>
          </div>

          <Card className="divide-y divide-[var(--hairline-soft)] p-0 sm:p-0">
            {rows.map((r) => {
              const attended = r.present + r.late;
              return (
                <div key={r.courseId} className="px-5 py-4 sm:px-6">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-[500]">{r.courseName}</p>
                      <p className="font-mono text-[12px] opacity-60">{r.courseCode.replace(/-\d[A-Z]$/, '')}</p>
                    </div>
                    <p className={cn('text-[20px] font-[560] tabular-nums', r.total > 0 && r.percent < THRESHOLD && 'text-red-600')}>
                      {r.total ? `${r.percent.toFixed(1)}%` : '—'}
                    </p>
                  </div>
                  <div
                    className="relative mt-3 h-2.5 rounded-full bg-[var(--surface-soft)] overflow-hidden"
                    role="progressbar"
                    aria-label={`${r.courseName} attendance`}
                    aria-valuenow={Math.round(r.percent)}
                    aria-valuemin={0}
                    aria-valuemax={100}
                  >
                    <div className={cn('h-full rounded-full', tone(r.percent, r.total))} style={{ width: `${Math.min(100, r.percent)}%` }} />
                    <div className="absolute inset-y-0 w-px bg-[var(--ink)] opacity-40" style={{ left: `${THRESHOLD}%` }} aria-hidden />
                  </div>
                  <div className="mt-2 flex flex-wrap justify-between gap-2 text-[13px] opacity-80">
                    <span>
                      {attended}/{r.total} attended · {r.absent} absent{r.late ? ` · ${r.late} late` : ''}
                    </span>
                    <span>{guidance(attended, r.total)}</span>
                  </div>
                </div>
              );
            })}
          </Card>
        </>
      )}
    </div>
  );
}
