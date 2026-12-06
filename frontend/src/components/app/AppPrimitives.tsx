'use client';

import { AlertTriangle, ChevronLeft, ChevronRight, Search } from 'lucide-react';
import * as React from 'react';
import { Button, Input } from '@/components/ui/primitives';
import { cn } from '@/lib/utils';

export type BlockColor = 'lime' | 'lilac' | 'cream' | 'mint' | 'pink' | 'coral' | 'navy';

const BLOCK_BG: Record<BlockColor, string> = {
  lime: 'bg-[var(--block-lime)] text-[var(--ink)]',
  lilac: 'bg-[var(--block-lilac)] text-[var(--ink)]',
  cream: 'bg-[var(--block-cream)] text-[var(--ink)]',
  mint: 'bg-[var(--block-mint)] text-[var(--ink)]',
  pink: 'bg-[var(--block-pink)] text-[var(--ink)]',
  coral: 'bg-[var(--block-coral)] text-[var(--ink)]',
  navy: 'bg-[var(--block-navy)] text-white',
};

export function ColorBlock({
  color = 'lime',
  className,
  children,
}: {
  color?: BlockColor;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section
      className={cn(
        'rounded-[24px] p-6 md:p-10 transition-colors',
        BLOCK_BG[color],
        className,
      )}
    >
      {children}
    </section>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow && <p className="font-eyebrow mb-2">{eyebrow}</p>}
        <h1 className="display-page">{title}</h1>
        {description && <p className="mt-2 text-[16px] font-[330]">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-3">{actions}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  accent,
  color,
}: {
  label: string;
  value: string | number;
  hint?: string;
  accent?: React.ReactNode;
  color?: BlockColor;
}) {
  return (
    <div
      className={cn(
        'rounded-[24px] border border-[var(--hairline)] p-6 transition-colors',
        color ? BLOCK_BG[color] : 'bg-[var(--canvas)] text-[var(--ink)]',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-eyebrow">{label}</span>
        {accent}
      </div>
      <div className="mt-3 text-[32px] font-[540] leading-none tracking-[-0.5px]">{value}</div>
      {hint && <p className="mt-2 text-[14px] font-[330]">{hint}</p>}
    </div>
  );
}

const STATUS_STYLE: Record<string, string> = {
  PAID: 'bg-[var(--block-mint)] text-[var(--ink)]',
  ACTIVE: 'bg-[var(--block-mint)] text-[var(--ink)]',
  PRESENT: 'bg-[var(--block-mint)] text-[var(--ink)]',
  SUBMITTED: 'bg-[var(--block-mint)] text-[var(--ink)]',
  DUE: 'bg-[var(--block-cream)] text-[var(--ink)]',
  IN_PROGRESS: 'bg-[var(--block-cream)] text-[var(--ink)]',
  OVERDUE: 'bg-[var(--block-coral)] text-[var(--ink)]',
  ABSENT: 'bg-[var(--block-coral)] text-[var(--ink)]',
  SUSPENDED: 'bg-[var(--block-coral)] text-[var(--ink)]',
  FAILED: 'bg-[var(--block-coral)] text-[var(--ink)]',
  LATE: 'bg-[var(--block-pink)] text-[var(--ink)]',
  AUTO_SUBMITTED: 'bg-[var(--block-pink)] text-[var(--ink)]',
  PENDING: 'bg-[var(--block-lilac)] text-[var(--ink)]',
  DROPPED: 'bg-[var(--surface-soft)] text-[var(--ink)]',
  CANCELLED: 'bg-[var(--surface-soft)] text-[var(--ink)]',
  APPROVED: 'bg-[var(--block-mint)] text-[var(--ink)]',
  REJECTED: 'bg-[var(--block-coral)] text-[var(--ink)]',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-[6px] px-2.5 py-1 text-[12px] font-medium uppercase tracking-[0.4px]',
        STATUS_STYLE[status] ?? 'bg-[var(--surface-soft)] text-[var(--ink)]',
      )}
    >
      {label ?? status.replaceAll('_', ' ')}
    </span>
  );
}

export function AttendanceWarningBadge() {
  return (
    <span className="inline-flex items-center gap-1 rounded-[6px] bg-[var(--block-coral)] px-2.5 py-1 text-[12px] font-medium text-[var(--ink)]">
      <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
      Below 75%
    </span>
  );
}

export function EmptyState({
  title,
  description,
  action,
  color = 'cream',
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
  color?: BlockColor;
}) {
  return (
    <div
      className={cn(
        'rounded-[24px] p-8 md:p-12 text-center border border-[var(--hairline)]',
        BLOCK_BG[color],
      )}
    >
      <h3 className="text-[20px] font-[540]">{title}</h3>
      <p className="mx-auto mt-2 max-w-md text-[15px] font-[330]">{description}</p>
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
  loading = false,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  loading?: boolean;
}) {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md rounded-[24px] border border-[var(--hairline)] bg-[var(--canvas)] p-6 shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
        <h2 className="text-[22px] font-[540]">{title}</h2>
        <p className="mt-2 text-[15px] font-[330]">{description}</p>
        <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onCancel} disabled={loading}>
            Cancel
          </Button>
          <Button variant="primary" onClick={onConfirm} disabled={loading}>
            {loading ? 'Working…' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export interface ColumnDef<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
}

export function DataTable<T>({
  data,
  columns,
  keyExtractor,
  search,
  onSearchChange,
  searchPlaceholder = 'Search…',
  page = 1,
  pageSize = 20,
  total = 0,
  onPageChange,
  emptyTitle = 'Nothing here yet',
  emptyDescription = 'No records match your current filter.',
}: {
  data: T[];
  columns: ColumnDef<T>[];
  keyExtractor: (row: T) => string;
  search?: string;
  onSearchChange?: (val: string) => void;
  searchPlaceholder?: string;
  page?: number;
  pageSize?: number;
  total?: number;
  onPageChange?: (nextPage: number) => void;
  emptyTitle?: string;
  emptyDescription?: string;
}) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  return (
    <div className="space-y-4">
      {onSearchChange && (
        <div className="relative max-w-sm">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 opacity-60"
            aria-hidden="true"
          />
          <Input
            value={search ?? ''}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={searchPlaceholder}
            className="pl-10"
          />
        </div>
      )}

      {data.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <>
          <div className="hidden md:block overflow-x-auto rounded-[24px] border border-[var(--hairline)] bg-[var(--canvas)]">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b border-[var(--hairline)]">
                  {columns.map((col) => (
                    <th key={col.key} className="font-eyebrow px-5 py-4">
                      {col.header}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.map((row) => (
                  <tr
                    key={keyExtractor(row)}
                    className="border-b border-[var(--hairline-soft)] last:border-none"
                  >
                    {columns.map((col) => (
                      <td key={col.key} className="px-5 py-3.5 align-middle font-[330]">
                        {col.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-3 md:hidden">
            {data.map((row) => (
              <div
                key={keyExtractor(row)}
                className="rounded-[24px] border border-[var(--hairline)] bg-[var(--canvas)] p-4 space-y-2"
              >
                {columns.map((col) => (
                  <div key={col.key} className="flex items-start justify-between gap-3 text-[14px]">
                    <span className="font-eyebrow pt-1">{col.header}</span>
                    <div className="text-right font-[330]">{col.render(row)}</div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </>
      )}

      {onPageChange && total > pageSize && (
        <div className="flex items-center justify-between pt-2">
          <span className="text-[14px] font-[330]">
            Page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="icon"
              size="sm"
              aria-label="Previous page"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="icon"
              size="sm"
              aria-label="Next page"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
