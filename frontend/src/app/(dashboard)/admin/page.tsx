'use client';

import { useQuery } from '@tanstack/react-query';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ColorBlock, PageHeader, StatCard } from '@/components/app/AppPrimitives';
import { Button, Card } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';

interface AdminDashboard {
  counts: {
    students: number;
    instructors: number;
    courses: number;
    pendingApprovals: number;
  };
  feeByDepartment: Array<{ department: string; name: string; amountInr: number }>;
  attendanceHealth: {
    trackedStudents: number;
    belowThresholdCount: number;
    belowThresholdPercent: number;
  };
  recentAuditLogs: Array<{
    id: string;
    actorName: string;
    action: string;
    entity: string;
    createdAt: string;
  }>;
}

const CHART_PALETTE = ['#dceeb1', '#c5b0f4', '#f3c9b6', '#c8e6cd', '#f4ecd6', '#efd4d4', '#1f1d3d'];

export default function AdminDashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['dashboard', 'admin'],
    queryFn: () => apiClient.get<AdminDashboard>('/api/dashboard'),
  });

  if (isLoading) {
    return <div className="h-64 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      <ColorBlock color="navy">
        <p className="font-eyebrow mb-2 text-white/75">Administration</p>
        <h1 className="display-page text-white">Campus control center.</h1>
        <p className="mt-3 max-w-2xl text-[18px] font-[330] text-white/85">
          Manage users, academic structures, fee billing, and compliance from one workspace.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/admin/approvals">
            <Button className="bg-white text-black">
              Review approvals ({data?.counts.pendingApprovals ?? 0})
            </Button>
          </Link>
          <Link href="/admin/reports">
            <Button variant="secondary" className="bg-transparent text-white border-white/30">
              View reports
            </Button>
          </Link>
        </div>
      </ColorBlock>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Active Students" value={data?.counts.students ?? 0} />
        <StatCard label="Instructors" value={data?.counts.instructors ?? 0} />
        <StatCard label="Courses" value={data?.counts.courses ?? 0} />
        <StatCard
          label="Below 75% Attendance"
          value={`${data?.attendanceHealth.belowThresholdPercent ?? 0}%`}
          hint={`${data?.attendanceHealth.belowThresholdCount ?? 0} of ${data?.attendanceHealth.trackedStudents ?? 0} students`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <PageHeader eyebrow="Finance" title="Fee collection by department (₹)" />
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data?.feeByDepartment ?? []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--hairline)" />
                <XAxis dataKey="department" />
                <YAxis />
                <Tooltip />
                <Bar dataKey="amountInr" radius={[8, 8, 0, 0]}>
                  {(data?.feeByDepartment ?? []).map((_entry, idx) => (
                    <Cell key={idx} fill={CHART_PALETTE[idx % CHART_PALETTE.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="headline-section">Recent audit log</h2>
            <Link href="/admin/audit" className="text-[14px] font-medium underline">
              View all
            </Link>
          </div>
          <div className="divide-y divide-[var(--hairline-soft)]">
            {data?.recentAuditLogs.map((l) => (
              <div key={l.id} className="flex items-center justify-between py-2.5 text-[14px]">
                <div>
                  <span className="font-eyebrow block">{l.action}</span>
                  <span>
                    {l.actorName} · {l.entity}
                  </span>
                </div>
                <span className="text-[12px] opacity-70">
                  {new Date(l.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
