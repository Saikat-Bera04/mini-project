'use client';

import type { DepartmentDto, FeeInvoiceDto, FeeStructureDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { DataTable, PageHeader, StatusBadge, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminFeesPage() {
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [category, setCategory] = useState<'SEMESTER' | 'EXAM' | 'HOSTEL' | 'LIBRARY' | 'OTHER'>('SEMESTER');
  const [amountInr, setAmountInr] = useState('5000');
  const [departmentId, setDepartmentId] = useState('');
  const [dueDate, setDueDate] = useState('');

  const { data: structures } = useQuery({
    queryKey: ['fee-structures'],
    queryFn: () => apiClient.get<{ data: FeeStructureDto[] }>('/api/fees/structures?page=1&pageSize=50'),
  });
  const { data: invoices } = useQuery({
    queryKey: ['fee-invoices'],
    queryFn: () => apiClient.get<{ data: FeeInvoiceDto[] }>('/api/fees/invoices?page=1&pageSize=50'),
  });
  const { data: depts } = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiClient.get<{ data: DepartmentDto[] }>('/api/departments?page=1&pageSize=50'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/api/fees/structures', {
        name,
        category,
        amountPaise: Math.round(Number(amountInr) * 100),
        departmentId: departmentId || null,
        academicYear: '2026-27',
        dueDate: new Date(dueDate).toISOString(),
        lateFinePaisePerDay: 5000,
        lateFineCapPaise: 50000,
      }),
    onSuccess: () => {
      toast.success('Fee structure created');
      setName('');
      queryClient.invalidateQueries({ queryKey: ['fee-structures'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Creation failed'),
  });

  const issueMutation = useMutation({
    mutationFn: (id: string) =>
      apiClient.post<{ issuedCount: number; skippedCount: number }>(`/api/fees/structures/${id}/issue`),
    onSuccess: (res) => {
      toast.success(`Issued ${res.issuedCount} invoices (${res.skippedCount} skipped)`);
      queryClient.invalidateQueries({ queryKey: ['fee-invoices'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Issue failed'),
  });

  const structCols: ColumnDef<FeeStructureDto>[] = [
    { key: 'name', header: 'Fee Name', render: (s) => <span className="font-[480]">{s.name}</span> },
    { key: 'cat', header: 'Category', render: (s) => s.category },
    { key: 'amt', header: 'Amount', render: (s) => `₹${(s.amountPaise / 100).toLocaleString('en-IN')}` },
    { key: 'dept', header: 'Department', render: (s) => s.departmentName ?? 'All' },
    {
      key: 'issue',
      header: 'Action',
      render: (s) => (
        <Button size="sm" onClick={() => issueMutation.mutate(s.id)}>
          Issue invoices
        </Button>
      ),
    },
  ];

  const invCols: ColumnDef<FeeInvoiceDto>[] = [
    { key: 'student', header: 'Student', render: (i) => `${i.studentName} (${i.rollNumber ?? '—'})` },
    { key: 'fee', header: 'Fee', render: (i) => i.feeName ?? '—' },
    { key: 'total', header: 'Total', render: (i) => `₹${(i.totalPaise / 100).toLocaleString('en-IN')}` },
    { key: 'status', header: 'Status', render: (i) => <StatusBadge status={i.status} /> },
  ];

  return (
    <div className="space-y-8">
      <PageHeader eyebrow="Billing" title="Fee structures & invoices" />
      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">New Fee Structure</h3>
        <div className="grid gap-3 sm:grid-cols-3">
          <Input placeholder="Fee name" value={name} onChange={(e) => setName(e.target.value)} />
          <Select
            value={category}
            onChange={(e) =>
              setCategory(e.target.value as 'SEMESTER' | 'EXAM' | 'HOSTEL' | 'LIBRARY' | 'OTHER')
            }
          >
            <option value="SEMESTER">Semester</option>
            <option value="EXAM">Exam</option>
            <option value="HOSTEL">Hostel</option>
            <option value="LIBRARY">Library</option>
            <option value="OTHER">Other</option>
          </Select>
          <Input type="number" placeholder="Amount (₹)" value={amountInr} onChange={(e) => setAmountInr(e.target.value)} />
          <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
            <option value="">All Departments</option>
            {(depts?.data ?? []).map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </Select>
          <Input type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
        </div>
        <Button onClick={() => createMutation.mutate()} disabled={!name.trim() || !dueDate}>
          Create fee structure
        </Button>
      </Card>

      <div className="space-y-3">
        <h2 className="headline-section">Fee Structures</h2>
        <DataTable data={structures?.data ?? []} columns={structCols} keyExtractor={(s) => s.id} />
      </div>

      <div className="space-y-3">
        <h2 className="headline-section">Issued Invoices</h2>
        <DataTable data={invoices?.data ?? []} columns={invCols} keyExtractor={(i) => i.id} />
      </div>
    </div>
  );
}
