'use client';

import type { HolidayCategory, HolidayDto } from '@/shared';
import { useQuery } from '@tanstack/react-query';
import { Trash2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { EmptyState } from '@/components/app/AppPrimitives';
import { Button, Card, Select } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';
import { cn } from '@/lib/utils';

export const CATEGORY_LABEL: Record<HolidayCategory, string> = {
  NATIONAL: 'National',
  STATE: 'West Bengal',
  UNIVERSITY: 'MAKAUT',
  SECTIONAL: 'Sectional',
};

const CATEGORY_STYLE: Record<HolidayCategory, string> = {
  NATIONAL: 'bg-orange-100 text-orange-900 dark:bg-orange-950 dark:text-orange-200',
  STATE: 'bg-sky-100 text-sky-900 dark:bg-sky-950 dark:text-sky-200',
  UNIVERSITY: 'bg-violet-100 text-violet-900 dark:bg-violet-950 dark:text-violet-200',
  SECTIONAL: 'bg-stone-200 text-stone-800 dark:bg-stone-800 dark:text-stone-200',
};

function parse(d: string) {
  return new Date(`${d}T00:00:00`);
}

export function HolidayList({
  defaultYear = 2027,
  onDelete,
}: {
  defaultYear?: number;
  onDelete?: (h: HolidayDto) => void;
}) {
  const [year, setYear] = useState(defaultYear);
  const [category, setCategory] = useState<HolidayCategory | ''>('');

  const { data, isLoading } = useQuery({
    queryKey: ['holidays', year],
    queryFn: () => apiClient.get<{ items: HolidayDto[]; years: number[] }>(`/api/holidays?year=${year}`),
  });
  const all = data?.items ?? [];
  const years = [...new Set([...(data?.years ?? []), defaultYear, year])].sort();
  const items = category ? all.filter((h) => h.category === category) : all;

  const todayStr = new Date().toLocaleDateString('en-CA');
  const next = all.find((h) => h.date >= todayStr);

  const byMonth = useMemo(() => {
    const m = new Map<string, HolidayDto[]>();
    for (const h of items) {
      const key = parse(h.date).toLocaleDateString('en-IN', { month: 'long' });
      m.set(key, [...(m.get(key) ?? []), h]);
    }
    return [...m];
  }, [items]);

  const weekdayCount = all.filter((h) => {
    const d = parse(h.date).getDay();
    return d !== 0 && d !== 6 && h.category !== 'SECTIONAL';
  }).length;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <Card color="lime" className="sm:col-span-2">
          <p className="font-eyebrow">Next holiday</p>
          {next ? (
            <>
              <p className="mt-2 text-[26px] font-[560] leading-tight">{next.name}</p>
              <p className="mt-1 text-[14px] opacity-80">
                {parse(next.date).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}
                {' · '}
                {(() => {
                  const days = Math.round((parse(next.date).getTime() - parse(todayStr).getTime()) / 86_400_000);
                  return days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`;
                })()}
              </p>
            </>
          ) : (
            <p className="mt-2 text-[15px] opacity-80">No upcoming holidays in {year}.</p>
          )}
        </Card>
        <Card>
          <p className="font-eyebrow">{year} at a glance</p>
          <p className="mt-2 text-[40px] leading-none font-[560] tabular-nums">{all.length}</p>
          <p className="mt-2 text-[13px] opacity-80">{weekdayCount} fall on weekdays</p>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select aria-label="Year" className="w-auto" value={year} onChange={(e) => setYear(Number(e.target.value))}>
          {years.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </Select>
        <div className="inline-flex flex-wrap rounded-[50px] border border-[var(--hairline)] bg-[var(--canvas)] p-1 gap-1">
          {(['', 'NATIONAL', 'STATE', 'UNIVERSITY', 'SECTIONAL'] as const).map((c) => (
            <button
              key={c || 'all'}
              type="button"
              onClick={() => setCategory(c)}
              className={cn(
                'rounded-[50px] px-3.5 py-1.5 text-[13px] font-medium transition-colors cursor-pointer',
                category === c ? 'bg-black text-white dark:bg-white dark:text-black' : 'hover:bg-[var(--surface-soft)]',
              )}
            >
              {c ? CATEGORY_LABEL[c] : 'All'}
            </button>
          ))}
        </div>
      </div>

      {isLoading ? (
        <div className="h-64 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
      ) : items.length === 0 ? (
        <EmptyState title="No holidays listed" description={`No holidays have been added for ${year} yet.`} />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {byMonth.map(([month, list]) => (
            <Card key={month} className="p-0 sm:p-0 overflow-hidden">
              <h3 className="px-5 pt-4 pb-2 font-eyebrow">{month}</h3>
              <ul className="divide-y divide-[var(--hairline-soft)]">
                {list.map((h) => {
                  const d = parse(h.date);
                  const past = h.date < todayStr;
                  const weekend = d.getDay() === 0 || d.getDay() === 6;
                  return (
                    <li key={h.id} className={cn('flex items-start gap-4 px-5 py-3', past && 'opacity-55')}>
                      <div className="w-12 shrink-0 text-center">
                        <p className="text-[22px] font-[560] leading-none tabular-nums">{d.getDate()}</p>
                        <p className="text-[11px] uppercase tracking-wide opacity-70">
                          {d.toLocaleDateString('en-IN', { weekday: 'short' })}
                        </p>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-[500]">{h.name}</p>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
                          <span className={cn('rounded-full px-2 py-0.5 font-medium', CATEGORY_STYLE[h.category])}>
                            {CATEGORY_LABEL[h.category]}
                          </span>
                          {weekend && <span className="opacity-70">Weekend</span>}
                          {h.description && <span className="opacity-70">{h.description}</span>}
                        </div>
                      </div>
                      {onDelete && (
                        <Button size="sm" variant="secondary" aria-label={`Delete ${h.name}`} onClick={() => onDelete(h)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </Card>
          ))}
        </div>
      )}

      <p className="text-[12px] opacity-60 max-w-[80ch]">
        Sources: Govt. of India DoPT gazetted holidays 2027 (OM dated 16.07.2026) and Govt. of West Bengal Finance
        Dept. order No. 4418-F(P2) dated 03.12.2026, which MAKAUT follows. Moon-dependent dates (Eid, Muharram,
        Shab-e-Barat) may change. Sectional holidays apply only to the groups mentioned.
      </p>
    </div>
  );
}
