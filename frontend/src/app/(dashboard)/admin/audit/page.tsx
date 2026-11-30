'use client';

import type { AuditLogDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { DataTable, PageHeader, type ColumnDef } from '@/components/app/AppPrimitives';
import { apiClient } from '@/lib/api/ApiClient';

export default function AdminAuditPage() {
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const { data } = useQuery({
    queryKey: ['audit-logs', search, page],
    queryFn: () =>
      apiClient.get<{ data: AuditLogDto[]; meta: { total: number; page: number; pageSize: number } }>(
        `/api/users/audit-logs?page=${page}&pageSize=25&search=${encodeURIComponent(search)}`,
      ),
  });

  const columns: ColumnDef<AuditLogDto>[] = [
    { key: 'action', header: 'Action', render: (l) => <span className="font-eyebrow">{l.action}</span> },
    { key: 'actor', header: 'Actor', render: (l) => l.actorName ?? l.actorId },
    { key: 'entity', header: 'Entity', render: (l) => `${l.entity} (${l.entityId.slice(0, 8)}…)` },
    {
      key: 'time',
      header: 'Timestamp',
      render: (l) => new Date(l.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Compliance"
        title="Audit logs"
        description="Immutable record of administrative actions, grade changes, and payment state transitions."
      />
      <DataTable
        data={data?.data ?? []}
        columns={columns}
        keyExtractor={(l) => l.id}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        page={page}
        pageSize={25}
        total={data?.meta.total ?? 0}
        onPageChange={setPage}
      />
    </div>
  );
}
