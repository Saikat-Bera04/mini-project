'use client';

import type { DepartmentDto, SectionDto, UserDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  ConfirmDialog,
  DataTable,
  PageHeader,
  StatusBadge,
  type ColumnDef,
} from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select, Textarea } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [suspendTarget, setSuspendTarget] = useState<UserDto | null>(null);

  // Create user form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('Password@123');
  const [role, setRole] = useState<'STUDENT' | 'INSTRUCTOR' | 'ADMIN'>('STUDENT');
  const [departmentId, setDepartmentId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [rollNumber, setRollNumber] = useState('');

  // CSV import
  const [csvText, setCsvText] = useState('');

  const { data: usersRes } = useQuery({
    queryKey: ['users', search, page],
    queryFn: () =>
      apiClient.get<{ data: UserDto[]; meta: { total: number; page: number; pageSize: number } }>(
        `/api/users?page=${page}&pageSize=20&search=${encodeURIComponent(search)}`,
      ),
  });

  const { data: depts } = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiClient.get<{ data: DepartmentDto[] }>('/api/departments?page=1&pageSize=50'),
  });

  const { data: secs } = useQuery({
    queryKey: ['sections'],
    queryFn: () => apiClient.get<{ data: SectionDto[] }>('/api/sections?page=1&pageSize=100'),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post('/api/users', {
        name,
        email,
        password,
        role,
        departmentId: departmentId || depts?.data[0]?.id || null,
        ...(role === 'STUDENT'
          ? {
              rollNumber,
              sectionId: sectionId || secs?.data[0]?.id,
              semester: 3,
              batchYear: 2024,
            }
          : {}),
      }),
    onSuccess: () => {
      toast.success('User created');
      setName('');
      setEmail('');
      setRollNumber('');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Creation failed'),
  });

  const suspendMutation = useMutation({
    mutationFn: (id: string) => apiClient.post(`/api/users/${id}/suspend`),
    onSuccess: () => {
      toast.success('User suspended');
      setSuspendTarget(null);
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Action failed'),
  });

  const importMutation = useMutation({
    mutationFn: () => apiClient.post<{ created: number; skipped: number }>('/api/users/import-csv', { csv: csvText }),
    onSuccess: (res) => {
      toast.success(`Imported ${res.created} users (${res.skipped} skipped)`);
      setCsvText('');
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Import failed'),
  });

  const columns: ColumnDef<UserDto>[] = [
    {
      key: 'name',
      header: 'User',
      render: (u) => (
        <div>
          <p className="font-[480]">{u.name}</p>
          <p className="text-[12px] opacity-70">{u.email}</p>
        </div>
      ),
    },
    { key: 'role', header: 'Role', render: (u) => <span className="font-eyebrow">{u.role}</span> },
    {
      key: 'id',
      header: 'Roll / Dept',
      render: (u) => u.studentProfile?.rollNumber ?? u.departmentName ?? '—',
    },
    { key: 'status', header: 'Status', render: (u) => <StatusBadge status={u.status} /> },
    {
      key: 'actions',
      header: 'Actions',
      render: (u) =>
        u.status === 'ACTIVE' ? (
          <Button size="sm" variant="secondary" onClick={() => setSuspendTarget(u)}>
            Suspend
          </Button>
        ) : (
          '—'
        ),
    },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Directory"
        title="Users"
        description="Create accounts, import via CSV, or manage user access."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="space-y-4">
          <h3 className="text-[18px] font-[540]">Add User</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Select
              value={role}
              onChange={(e) => setRole(e.target.value as 'STUDENT' | 'INSTRUCTOR' | 'ADMIN')}
            >
              <option value="STUDENT">Student</option>
              <option value="INSTRUCTOR">Instructor</option>
              <option value="ADMIN">Admin</option>
            </Select>
            <Input
              type="password"
              placeholder="Initial password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)}>
              {(depts?.data ?? []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </Select>
            {role === 'STUDENT' && (
              <>
                <Input
                  placeholder="Roll number (e.g. CS24-050)"
                  value={rollNumber}
                  onChange={(e) => setRollNumber(e.target.value)}
                />
                <Select value={sectionId} onChange={(e) => setSectionId(e.target.value)}>
                  {(secs?.data ?? []).map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </Select>
              </>
            )}
          </div>
          <Button
            onClick={() => createMutation.mutate()}
            disabled={!name.trim() || !email.trim() || createMutation.isPending}
          >
            Create user
          </Button>
        </Card>

        <Card className="space-y-4">
          <h3 className="text-[18px] font-[540]">Bulk CSV Import</h3>
          <Textarea
            placeholder="name,email,role,password&#10;Rohan Nair,rohan@campus.test,INSTRUCTOR,Password@123"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
          />
          <Button
            variant="secondary"
            onClick={() => importMutation.mutate()}
            disabled={!csvText.trim() || importMutation.isPending}
          >
            Import CSV
          </Button>
        </Card>
      </div>

      <DataTable
        data={usersRes?.data ?? []}
        columns={columns}
        keyExtractor={(u) => u.id}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        page={page}
        pageSize={20}
        total={usersRes?.meta.total ?? 0}
        onPageChange={setPage}
      />

      <ConfirmDialog
        open={Boolean(suspendTarget)}
        title="Suspend user?"
        description={`This will block ${suspendTarget?.name} from signing in.`}
        confirmLabel="Suspend"
        loading={suspendMutation.isPending}
        onCancel={() => setSuspendTarget(null)}
        onConfirm={() => suspendTarget && suspendMutation.mutate(suspendTarget.id)}
      />
    </div>
  );
}
