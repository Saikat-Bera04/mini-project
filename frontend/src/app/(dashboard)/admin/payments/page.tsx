'use client';

import type { PaymentDto } from '@/shared';
import { useQuery } from '@tanstack/react-query';
import { Download, Plus } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { DataTable, PageHeader, StatusBadge, type ColumnDef } from '@/components/app/AppPrimitives';
import { Button } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';

type AdminPaymentRow = PaymentDto & {
  studentName?: string;
  rollNumber?: string;
  feeName?: string;
};

const METHOD_LABEL: Record<string, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank transfer',
  CHEQUE: 'Cheque',
  DD: 'Demand draft',
  UPI: 'UPI',
};

export default function AdminPaymentsPage() {
  const [page, setPage] = useState(1);

  const { data } = useQuery({
    queryKey: ['admin-payments', page],
    queryFn: () =>
      apiClient.get<{ data: AdminPaymentRow[]; meta: { total: number; page: number; pageSize: number } }>(
        `/api/payments?page=${page}&pageSize=20`,
      ),
  });

  const columns: ColumnDef<AdminPaymentRow>[] = [
    {
      key: 'student',
      header: 'Student',
      render: (p) => `${p.studentName ?? '—'} (${p.rollNumber ?? '—'})`,
    },
    { key: 'fee', header: 'Fee', render: (p) => p.feeName ?? '—' },
    {
      key: 'amount',
      header: 'Amount',
      render: (p) => `₹${(p.amountPaise / 100).toLocaleString('en-IN')}`,
    },
    {
      key: 'mode',
      header: 'Paid via',
      render: (p) =>
        p.verifiedVia === 'OFFLINE' ? `Office · ${METHOD_LABEL[p.method ?? ''] ?? p.method ?? '—'}` : p.status === 'CAPTURED' ? 'Online' : '—',
    },
    { key: 'status', header: 'Status', render: (p) => <StatusBadge status={p.status} /> },
    { key: 'receipt', header: 'Receipt', render: (p) => p.receiptNumber ?? '—' },
    {
      key: 'pdf',
      header: 'PDF',
      render: (p) =>
        p.status === 'CAPTURED' && p.receiptNumber ? (
          <a href={`/api/payments/${p.id}/receipt.pdf`}>
            <Button size="sm" variant="secondary">
              <Download className="h-4 w-4" />
              Receipt
            </Button>
          </a>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <PageHeader
          eyebrow="Finance"
          title="Payments"
          description="Every payment received, online or at the office. To ask students for a new payment, create it here."
        />
        <Link href="/admin/fees?new=1">
          <Button>
            <Plus className="h-4 w-4" />
            New payment
          </Button>
        </Link>
      </div>
      <DataTable
        data={data?.data ?? []}
        columns={columns}
        keyExtractor={(p) => p.id}
        page={page}
        pageSize={20}
        total={data?.meta.total ?? 0}
        onPageChange={setPage}
      />
    </div>
  );
}
