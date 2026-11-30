'use client';

import type { FeeInvoiceDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import {
  DataTable,
  PageHeader,
  StatusBadge,
  type ColumnDef,
} from '@/components/app/AppPrimitives';
import { Button } from '@/components/ui/primitives';
import { PayButton } from '@/features/payments/PayButton';
import { apiClient } from '@/lib/api/ApiClient';

export default function StudentFeesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['my-invoices'],
    queryFn: () =>
      apiClient.get<{ data: FeeInvoiceDto[] }>('/api/fees/invoices/me?page=1&pageSize=50'),
  });

  const invoices = data?.data ?? [];

  const columns: ColumnDef<FeeInvoiceDto>[] = [
    {
      key: 'name',
      header: 'Fee',
      render: (inv) => (
        <div>
          <p className="font-[480]">{inv.feeName}</p>
          <span className="font-eyebrow opacity-70">{inv.category}</span>
        </div>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      render: (inv) => (
        <div>
          <p className="font-[540]">₹{(inv.totalPaise / 100).toLocaleString('en-IN')}</p>
          {inv.lateFinePaise > 0 && (
            <p className="text-[12px] text-[var(--danger)]">
              Includes ₹{(inv.lateFinePaise / 100).toFixed(0)} late fine
            </p>
          )}
        </div>
      ),
    },
    {
      key: 'due',
      header: 'Due Date',
      render: (inv) =>
        new Date(inv.dueDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }),
    },
    {
      key: 'status',
      header: 'Status',
      render: (inv) => <StatusBadge status={inv.status} />,
    },
    {
      key: 'action',
      header: 'Action',
      render: (inv) =>
        inv.status === 'PAID' && inv.payment ? (
          <a href={`/api/payments/${inv.payment.id}/receipt.pdf`}>
            <Button variant="secondary" size="sm">
              <Download className="h-4 w-4" />
              Receipt ({inv.payment.receiptNumber})
            </Button>
          </a>
        ) : inv.status === 'DUE' || inv.status === 'OVERDUE' ? (
          <PayButton invoiceId={inv.id} feeName={inv.feeName ?? 'Campus Fee'} />
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Finance"
        title="Fees & payments"
        description="Pay pending tuition or exam fees via Razorpay (Test Mode) and download receipts."
      />
      {isLoading ? (
        <div className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
      ) : (
        <DataTable data={invoices} columns={columns} keyExtractor={(i) => i.id} />
      )}
    </div>
  );
}
