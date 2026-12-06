'use client';

import type { DepartmentDto, FeeInvoiceDto, FeeStructureDto, SectionDto } from '@/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Plus, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog, DataTable, PageHeader, StatusBadge, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select, Textarea } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';
import { cn } from '@/lib/utils';

type Category = 'SEMESTER' | 'EXAM' | 'HOSTEL' | 'LIBRARY' | 'OTHER';
type Audience = 'ALL' | 'SECTIONS' | 'STUDENTS';
type OfflineMethod = 'CASH' | 'BANK_TRANSFER' | 'CHEQUE' | 'DD' | 'UPI';

const CATEGORY_LABEL: Record<Category, string> = {
  SEMESTER: 'Semester fee',
  EXAM: 'Exam fee',
  HOSTEL: 'Hostel',
  LIBRARY: 'Library',
  OTHER: 'Other',
};
const METHOD_LABEL: Record<OfflineMethod, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank transfer / NEFT',
  CHEQUE: 'Cheque',
  DD: 'Demand draft',
  UPI: 'UPI (to college account)',
};

const inr = (paise: number) => `₹${(paise / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const today = () => new Date().toISOString().slice(0, 10);
const parseRolls = (text: string) => [...new Set(text.split(/[\s,;]+/).map((r) => r.trim()).filter(Boolean))];
const errMsg = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

function academicYear(d = new Date()) {
  const y = d.getFullYear();
  return d.getMonth() >= 6 ? `${y}-${y + 1}` : `${y - 1}-${y}`;
}

// ---------------------------------------------------------------- New payment form

function NewPaymentForm({ onDone }: { onDone: () => void }) {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<Category>('SEMESTER');
  const [amountInr, setAmountInr] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [fineInr, setFineInr] = useState('');
  const [fineCapInr, setFineCapInr] = useState('');
  const [description, setDescription] = useState('');
  const [departmentId, setDepartmentId] = useState('');
  const [audience, setAudience] = useState<Audience>('SECTIONS');
  const [sectionIds, setSectionIds] = useState<string[]>([]);
  const [rollText, setRollText] = useState('');
  const [issueNow, setIssueNow] = useState(true);

  const { data: depts } = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiClient.get<{ data: DepartmentDto[] }>('/api/departments?page=1&pageSize=50'),
  });
  const { data: sectionsRes } = useQuery({
    queryKey: ['sections'],
    queryFn: () => apiClient.get<{ data: SectionDto[] }>('/api/sections?page=1&pageSize=100'),
  });
  const sections = useMemo(
    () => [...(sectionsRes?.data ?? [])].sort((a, b) => a.name.localeCompare(b.name)),
    [sectionsRes],
  );
  // "A1", "A2" → section "A": quick-select both lab groups at once
  const letters = useMemo(() => [...new Set(sections.map((s) => s.name.replace(/\d+$/, '')))], [sections]);
  const rolls = parseRolls(rollText);

  const toggleSection = (id: string) =>
    setSectionIds((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const toggleLetter = (letter: string) => {
    const ids = sections.filter((s) => s.name.replace(/\d+$/, '') === letter).map((s) => s.id);
    const allOn = ids.every((id) => sectionIds.includes(id));
    setSectionIds((cur) => (allOn ? cur.filter((x) => !ids.includes(x)) : [...new Set([...cur, ...ids])]));
  };

  const amountPaise = Math.round(Number(amountInr) * 100);
  const problems = [
    !name.trim() && 'a name',
    !(amountPaise > 0) && 'an amount',
    !dueDate && 'a due date',
    audience === 'SECTIONS' && sectionIds.length === 0 && 'at least one section',
    audience === 'STUDENTS' && rolls.length === 0 && 'roll numbers',
  ].filter(Boolean) as string[];

  const create = useMutation({
    mutationFn: () =>
      apiClient.post<FeeStructureDto & { issue: { issuedCount: number } | null }>('/api/fees/structures', {
        name: name.trim(),
        category,
        amountPaise,
        departmentId: departmentId || null,
        academicYear: academicYear(),
        // end of the due day, local time
        dueDate: new Date(`${dueDate}T23:59:59`).toISOString(),
        lateFinePaisePerDay: fineInr ? Math.round(Number(fineInr) * 100) : null,
        lateFineCapPaise: fineCapInr ? Math.round(Number(fineCapInr) * 100) : null,
        description: description.trim() || null,
        sectionIds: audience === 'SECTIONS' ? sectionIds : [],
        rollNumbers: audience === 'STUDENTS' ? rolls : [],
        issueNow,
      }),
    onSuccess: (res) => {
      toast.success(
        res.issue
          ? `“${res.name}” created and sent to ${res.issue.issuedCount} student${res.issue.issuedCount === 1 ? '' : 's'}`
          : `“${res.name}” created. Press Send when you want students to see it.`,
      );
      queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
      queryClient.invalidateQueries({ queryKey: ['fee-invoices'] });
      onDone();
    },
    onError: (err) => toast.error(errMsg(err, 'Could not create the payment')),
  });

  return (
    <Card className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h3 className="text-[20px] font-[540]">New payment</h3>
          <p className="text-[14px] opacity-70">Students see it under Fees and can pay online.</p>
        </div>
        <Button variant="icon" size="sm" onClick={onDone} aria-label="Close">
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <label className="space-y-1.5 sm:col-span-2">
          <span className="text-[13px] font-[500]">What is it for?</span>
          <Input placeholder="e.g. Semester 5 tuition fee" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Type</span>
          <Select value={category} onChange={(e) => setCategory(e.target.value as Category)}>
            {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </Select>
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Amount (₹)</span>
          <Input type="number" min={1} step="0.01" placeholder="5000" value={amountInr} onChange={(e) => setAmountInr(e.target.value)} />
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Due date</span>
          <Input type="date" min={today()} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Late fine per day (₹, optional)</span>
          <Input type="number" min={0} placeholder="0" value={fineInr} onChange={(e) => setFineInr(e.target.value)} />
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Maximum fine (₹, optional)</span>
          <Input
            type="number"
            min={0}
            placeholder="No limit"
            value={fineCapInr}
            onChange={(e) => setFineCapInr(e.target.value)}
            disabled={!fineInr}
          />
        </label>
        <label className="space-y-1.5">
          <span className="text-[13px] font-[500]">Department</span>
          <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
            <option value="">All departments</option>
            {(depts?.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
        </label>
        <label className="space-y-1.5 sm:col-span-2 lg:col-span-4">
          <span className="text-[13px] font-[500]">Note for students (optional)</span>
          <Textarea
            rows={2}
            placeholder="e.g. Includes lab and library charges"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
      </div>

      <fieldset className="space-y-3">
        <legend className="text-[13px] font-[500]">Who has to pay?</legend>
        <div className="flex flex-wrap gap-2">
          {(
            [
              ['SECTIONS', 'Selected sections'],
              ['STUDENTS', 'Specific students'],
              ['ALL', 'All students'],
            ] as [Audience, string][]
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setAudience(value)}
              className={cn(
                'rounded-full border px-4 py-1.5 text-[14px] transition',
                audience === value
                  ? 'border-[var(--ink)] bg-[var(--ink)] text-[var(--canvas)]'
                  : 'border-[var(--hairline)] hover:bg-[var(--surface-soft)]',
              )}
            >
              {label}
            </button>
          ))}
        </div>

        {audience === 'SECTIONS' && (
          <div className="space-y-2 rounded-[16px] bg-[var(--surface-soft)] p-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] opacity-70">Whole section:</span>
              {letters.map((l) => (
                <Button key={l} size="sm" variant="secondary" onClick={() => toggleLetter(l)}>
                  Section {l}
                </Button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {sections.map((s) => {
                const on = sectionIds.includes(s.id);
                return (
                  <button
                    key={s.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => toggleSection(s.id)}
                    className={cn(
                      'min-w-[56px] rounded-full border px-3 py-1 text-[14px] font-mono transition',
                      on
                        ? 'border-emerald-700 bg-emerald-600 text-white'
                        : 'border-[var(--hairline)] bg-[var(--canvas)] hover:border-[var(--ink)]',
                    )}
                  >
                    {s.name}
                  </button>
                );
              })}
            </div>
            <p className="text-[13px] opacity-70">
              {sectionIds.length
                ? `${sectionIds.length} selected: ${sections
                    .filter((s) => sectionIds.includes(s.id))
                    .map((s) => s.name)
                    .join(', ')}`
                : 'Pick one or more sections (A1 and A2 are the two groups of Section A).'}
            </p>
          </div>
        )}

        {audience === 'STUDENTS' && (
          <div className="space-y-2">
            <Textarea
              rows={3}
              placeholder="Roll numbers, separated by commas, spaces or new lines, e.g. 13000124039, 13000124040"
              value={rollText}
              onChange={(e) => setRollText(e.target.value)}
              className="font-mono"
            />
            <p className="text-[13px] opacity-70">{rolls.length} roll number{rolls.length === 1 ? '' : 's'}</p>
          </div>
        )}

        {audience === 'ALL' && (
          <p className="text-[13px] opacity-70">
            Every active student{departmentId ? ' in the chosen department' : ''} gets this fee.
          </p>
        )}
      </fieldset>

      <div className="flex flex-col gap-3 border-t border-[var(--hairline-soft)] pt-5 sm:flex-row sm:items-center sm:justify-between">
        <label className="flex items-center gap-2 text-[14px]">
          <input type="checkbox" checked={issueNow} onChange={(e) => setIssueNow(e.target.checked)} className="h-4 w-4" />
          Send to students now
        </label>
        <div className="flex items-center gap-3">
          {problems.length > 0 && <span className="text-[13px] opacity-60">Add {problems.join(', ')}</span>}
          <Button onClick={() => create.mutate()} disabled={problems.length > 0 || create.isPending}>
            {create.isPending ? 'Creating…' : issueNow ? 'Create and send' : 'Create'}
          </Button>
        </div>
      </div>
    </Card>
  );
}

// ---------------------------------------------------------------- Record offline payment dialog

function RecordPaymentDialog({ invoice, onClose }: { invoice: FeeInvoiceDto; onClose: () => void }) {
  const queryClient = useQueryClient();
  const [method, setMethod] = useState<OfflineMethod>('CASH');
  const [reference, setReference] = useState('');
  const [paidOn, setPaidOn] = useState(today());

  const record = useMutation({
    mutationFn: () =>
      apiClient.post<{ receiptNumber: string | null }>(`/api/payments/offline/${invoice.id}`, {
        method,
        reference: reference.trim() || undefined,
        paidOn: new Date(`${paidOn}T12:00:00`).toISOString(),
      }),
    onSuccess: (res) => {
      toast.success(`Payment recorded. Receipt ${res.receiptNumber ?? ''}`.trim());
      queryClient.invalidateQueries({ queryKey: ['fee-invoices'] });
      queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] });
      onClose();
    },
    onError: (err) => toast.error(errMsg(err, 'Could not record the payment')),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" role="dialog" aria-modal="true">
      <div className="w-full max-w-md space-y-5 rounded-[24px] border border-[var(--hairline)] bg-[var(--canvas)] p-6 shadow-[0_4px_16px_rgba(0,0,0,0.12)]">
        <div>
          <h2 className="text-[22px] font-[540]">Record payment</h2>
          <p className="mt-1 text-[14px] opacity-75">
            {invoice.studentName} ({invoice.rollNumber ?? '—'}) paid {invoice.feeName} at the office.
          </p>
        </div>
        <div className="rounded-[16px] bg-[var(--surface-soft)] p-4 text-[14px]">
          <div className="flex justify-between">
            <span>Fee</span>
            <span className="tabular-nums">{inr(invoice.amountPaise)}</span>
          </div>
          {invoice.lateFinePaise > 0 && (
            <div className="flex justify-between">
              <span>Late fine (as of today)</span>
              <span className="tabular-nums">{inr(invoice.lateFinePaise)}</span>
            </div>
          )}
          <div className="mt-1 flex justify-between font-[560]">
            <span>Total</span>
            <span className="tabular-nums">{inr(invoice.totalPaise)}</span>
          </div>
          <p className="mt-2 text-[12px] opacity-60">Any late fine is worked out from the payment date below.</p>
        </div>
        <label className="block space-y-1.5">
          <span className="text-[13px] font-[500]">Paid by</span>
          <Select value={method} onChange={(e) => setMethod(e.target.value as OfflineMethod)}>
            {(Object.keys(METHOD_LABEL) as OfflineMethod[]).map((m) => (
              <option key={m} value={m}>
                {METHOD_LABEL[m]}
              </option>
            ))}
          </Select>
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] font-[500]">
            {method === 'CASH' ? 'Office receipt no. (optional)' : 'Transaction / cheque no. (optional)'}
          </span>
          <Input value={reference} onChange={(e) => setReference(e.target.value)} maxLength={100} />
        </label>
        <label className="block space-y-1.5">
          <span className="text-[13px] font-[500]">Paid on</span>
          <Input type="date" max={today()} value={paidOn} onChange={(e) => setPaidOn(e.target.value)} />
        </label>
        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={record.isPending}>
            Cancel
          </Button>
          <Button onClick={() => record.mutate()} disabled={record.isPending || !paidOn}>
            {record.isPending ? 'Saving…' : 'Mark as paid'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- Page

const STATUS_FILTERS = [
  ['', 'Any status'],
  ['DUE', 'Due'],
  ['OVERDUE', 'Overdue'],
  ['PAID', 'Paid'],
  ['CANCELLED', 'Cancelled'],
] as const;

export default function AdminFeesPage() {
  const queryClient = useQueryClient();
  const [showForm, setShowForm] = useState(false);
  const [toDelete, setToDelete] = useState<FeeStructureDto | null>(null);
  const [recording, setRecording] = useState<FeeInvoiceDto | null>(null);

  const [feeFilter, setFeeFilter] = useState('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  // /admin/fees?new=1 (from the Payments page) opens the form straight away
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('new')) setShowForm(true);
  }, []);
  useEffect(() => setPage(1), [feeFilter, sectionFilter, statusFilter, search]);

  const { data: structures } = useQuery({
    queryKey: ['fee-structures'],
    queryFn: () => apiClient.get<{ data: FeeStructureDto[] }>('/api/fees/structures?page=1&pageSize=100'),
  });
  const { data: sectionsRes } = useQuery({
    queryKey: ['sections'],
    queryFn: () => apiClient.get<{ data: SectionDto[] }>('/api/sections?page=1&pageSize=100'),
  });
  const invoiceQs = new URLSearchParams({
    page: String(page),
    pageSize: '25',
    ...(feeFilter && { feeStructureId: feeFilter }),
    ...(sectionFilter && { sectionId: sectionFilter }),
    ...(statusFilter && { status: statusFilter }),
    ...(search.trim() && { search: search.trim() }),
  });
  const { data: invoices } = useQuery({
    queryKey: ['fee-invoices', invoiceQs.toString()],
    queryFn: () =>
      apiClient.get<{ data: FeeInvoiceDto[]; meta: { total: number } }>(`/api/fees/invoices?${invoiceQs}`),
    placeholderData: keepPreviousData,
  });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
    queryClient.invalidateQueries({ queryKey: ['fee-invoices'] });
  };

  const issue = useMutation({
    mutationFn: (id: string) =>
      apiClient.post<{ issuedCount: number; skippedCount: number }>(`/api/fees/structures/${id}/issue`),
    onSuccess: (res) => {
      toast.success(
        res.issuedCount
          ? `Sent to ${res.issuedCount} more student${res.issuedCount === 1 ? '' : 's'}`
          : 'Everyone already has this fee',
      );
      refresh();
    },
    onError: (err) => toast.error(errMsg(err, 'Could not send')),
  });
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/fees/structures/${id}`),
    onSuccess: () => {
      toast.success('Payment deleted');
      setToDelete(null);
      if (toDelete?.id === feeFilter) setFeeFilter('');
      refresh();
    },
    onError: (err) => {
      toast.error(errMsg(err, 'Could not delete'));
      setToDelete(null);
    },
  });
  const setCancelled = useMutation({
    mutationFn: ({ id, cancel }: { id: string; cancel: boolean }) =>
      apiClient.post(`/api/fees/invoices/${id}/${cancel ? 'cancel' : 'reopen'}`),
    onSuccess: (_r, v) => {
      toast.success(v.cancel ? 'Invoice cancelled, so the student no longer has to pay it' : 'Invoice re-opened');
      refresh();
    },
    onError: (err) => toast.error(errMsg(err, 'Could not update the invoice')),
  });

  const structCols: ColumnDef<FeeStructureDto>[] = [
    {
      key: 'name',
      header: 'Payment',
      render: (s) => (
        <div className="min-w-[180px]">
          <p className="font-[500]">{s.name}</p>
          <p className="text-[12px] opacity-60">
            {CATEGORY_LABEL[s.category as Category] ?? s.category}
            {s.description ? ` · ${s.description}` : ''}
          </p>
        </div>
      ),
    },
    { key: 'who', header: 'Who pays', render: (s) => s.audience ?? s.departmentName ?? 'All' },
    { key: 'amt', header: 'Amount', render: (s) => <span className="tabular-nums">{inr(s.amountPaise)}</span> },
    { key: 'due', header: 'Due', render: (s) => fmtDate(s.dueDate) },
    {
      key: 'progress',
      header: 'Paid',
      render: (s) => {
        const st = s.stats;
        if (!st || st.issued === 0) return <span className="opacity-60">Not sent yet</span>;
        const payable = st.issued - st.cancelled;
        return (
          <div className="min-w-[120px] space-y-1">
            <span className="tabular-nums">
              {st.paid}/{payable}
            </span>
            <span className="ml-2 text-[12px] opacity-60 tabular-nums">{inr(st.collectedPaise)}</span>
            <div className="h-1.5 rounded-full bg-[var(--surface-soft)]">
              <div
                className="h-full rounded-full bg-emerald-600"
                style={{ width: `${payable ? Math.round((st.paid / payable) * 100) : 0}%` }}
              />
            </div>
          </div>
        );
      },
    },
    {
      key: 'actions',
      header: '',
      render: (s) => (
        <div className="flex flex-wrap justify-end gap-2">
          <Button size="sm" onClick={() => issue.mutate(s.id)} disabled={issue.isPending}>
            {s.stats?.issued ? 'Send to new students' : 'Send'}
          </Button>
          <Button size="sm" variant="secondary" onClick={() => setFeeFilter(s.id)}>
            Invoices
          </Button>
          <Button size="sm" variant="ghost" onClick={() => setToDelete(s)} disabled={(s.stats?.paid ?? 0) > 0}>
            Delete
          </Button>
        </div>
      ),
    },
  ];

  const invCols: ColumnDef<FeeInvoiceDto>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (i) => (
        <div>
          <p className="font-[480]">{i.studentName ?? '—'}</p>
          <p className="font-mono text-[12px] opacity-60">{i.rollNumber ?? '—'}</p>
        </div>
      ),
    },
    { key: 'sec', header: 'Section', render: (i) => i.sectionName ?? '—' },
    { key: 'fee', header: 'Fee', render: (i) => i.feeName ?? '—' },
    {
      key: 'total',
      header: 'Amount',
      render: (i) => (
        <span className="tabular-nums">
          {inr(i.totalPaise)}
          {i.lateFinePaise > 0 && <span className="block text-[12px] text-red-600">incl. {inr(i.lateFinePaise)} fine</span>}
        </span>
      ),
    },
    { key: 'due', header: 'Due', render: (i) => fmtDate(i.dueDate) },
    {
      key: 'status',
      header: 'Status',
      render: (i) => (
        <div>
          <StatusBadge status={i.status} />
          {i.status === 'PAID' && i.payment && (
            <p className="mt-1 text-[12px] opacity-60">
              {i.payment.verifiedVia === 'OFFLINE' ? 'At office' : 'Online'}
              {i.paidAt ? ` · ${fmtDate(i.paidAt)}` : ''}
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'actions',
      header: '',
      render: (i) => (
        <div className="flex flex-wrap justify-end gap-2">
          {i.status === 'PAID' ? (
            i.payment?.receiptNumber && (
              <a href={`/api/payments/${i.payment.id}/receipt.pdf`}>
                <Button size="sm" variant="secondary">
                  <Download className="h-4 w-4" />
                  Receipt
                </Button>
              </a>
            )
          ) : i.status === 'CANCELLED' ? (
            <Button size="sm" variant="ghost" onClick={() => setCancelled.mutate({ id: i.id, cancel: false })}>
              Re-open
            </Button>
          ) : (
            <>
              <Button size="sm" onClick={() => setRecording(i)}>
                Record payment
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setCancelled.mutate({ id: i.id, cancel: true })}>
                Cancel
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  const structureList = structures?.data ?? [];
  const sections = [...(sectionsRes?.data ?? [])].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow="Billing"
          title="Fees & payments"
          description="Create a payment, choose which students pay it, and track who has paid. Record cash or bank payments made at the office."
        />
        {!showForm && (
          <Button onClick={() => setShowForm(true)}>
            <Plus className="h-4 w-4" />
            New payment
          </Button>
        )}
      </div>

      {showForm && <NewPaymentForm onDone={() => setShowForm(false)} />}

      <div className="space-y-3">
        <h2 className="headline-section">Payments created</h2>
        <DataTable
          data={structureList}
          columns={structCols}
          keyExtractor={(s) => s.id}
          emptyTitle="No payments yet"
          emptyDescription="Press New payment to create the first one."
        />
      </div>

      <div className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="headline-section">Student invoices</h2>
          <div className="flex flex-wrap gap-2">
            <Select value={feeFilter} onChange={(e) => setFeeFilter(e.target.value)} aria-label="Filter by payment">
              <option value="">All payments</option>
              {structureList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select value={sectionFilter} onChange={(e) => setSectionFilter(e.target.value)} aria-label="Filter by section">
              <option value="">All sections</option>
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} aria-label="Filter by status">
              {STATUS_FILTERS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </Select>
          </div>
        </div>
        <DataTable
          data={invoices?.data ?? []}
          columns={invCols}
          keyExtractor={(i) => i.id}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search name, roll number or fee…"
          page={page}
          pageSize={25}
          total={invoices?.meta.total ?? 0}
          onPageChange={setPage}
        />
      </div>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete this payment?"
        description={`“${toDelete?.name ?? ''}” and all its unpaid invoices will be removed. Students will no longer see it.`}
        confirmLabel="Delete"
        loading={remove.isPending}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
        onCancel={() => setToDelete(null)}
      />
      {recording && <RecordPaymentDialog invoice={recording} onClose={() => setRecording(null)} />}
    </div>
  );
}
