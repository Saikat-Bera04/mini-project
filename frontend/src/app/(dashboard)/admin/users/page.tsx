'use client';

import type { DepartmentDto, SectionDto, UserDto } from '@/shared';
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
import { FileDropzone } from '@/components/app/FileDropzone';
import { Button, Card, Input, Select, Textarea } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminUsersPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [roleFilter, setRoleFilter] = useState<'' | 'STUDENT' | 'INSTRUCTOR' | 'ADMIN'>('');
  const [sectionFilter, setSectionFilter] = useState('');
  const [suspendTarget, setSuspendTarget] = useState<UserDto | null>(null);

  // Create user form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('Password@123');
  const [role, setRole] = useState<'STUDENT' | 'INSTRUCTOR' | 'ADMIN'>('STUDENT');
  const [departmentId, setDepartmentId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [rollNumber, setRollNumber] = useState('');

  // CSV / Excel import
  const [csvText, setCsvText] = useState('');
  const [userSheet, setUserSheet] = useState<File | null>(null);

  const { data: usersRes } = useQuery({
    queryKey: ['users', search, page, roleFilter, sectionFilter],
    queryFn: () => {
      const params = new URLSearchParams({ page: String(page), pageSize: '20', search });
      if (roleFilter) params.set('role', roleFilter);
      if (sectionFilter) params.set('sectionId', sectionFilter);
      return apiClient.get<{
        data: UserDto[];
        meta: { total: number; page: number; pageSize: number };
      }>(`/api/users?${params.toString()}`);
    },
  });

  const { data: depts } = useQuery({
    queryKey: ['departments'],
    queryFn: () => apiClient.get<{ data: DepartmentDto[] }>('/api/departments?page=1&pageSize=50'),
  });

  const { data: secs } = useQuery({
    queryKey: ['sections'],
    queryFn: () => apiClient.get<{ data: SectionDto[] }>('/api/sections?page=1&pageSize=100'),
  });

  const chosenSection = (secs?.data ?? []).find((x) => x.id === sectionId) ?? secs?.data[0];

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
              sectionId: chosenSection?.id,
              // semester comes from the section; batch = year the student joined
              semester: chosenSection?.semester ?? 1,
              batchYear: new Date().getFullYear() - Math.floor(((chosenSection?.semester ?? 1) - 1) / 2),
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

  const importFileMutation = useMutation({
    mutationFn: async () => {
      if (!userSheet) throw new Error('Select an Excel or CSV file first');
      const form = new FormData();
      form.append('file', userSheet);
      return apiClient.post<{ created: number; skipped: number; errors: string[] }>(
        '/api/users/import-file',
        form,
      );
    },
    onSuccess: (res) => {
      toast.success(`Imported ${res.created} users (${res.skipped} skipped)`);
      if (res.errors.length > 0) toast.warning(res.errors[0]);
      setUserSheet(null);
      queryClient.invalidateQueries({ queryKey: ['users'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : (err as Error).message),
  });

  const columns: ColumnDef<UserDto>[] = [
    {
      key: 'name',
      header: 'Name',
      render: (u) => (
        <div>
          <p className="font-[480]">{u.name}</p>
          <p className="text-[12px] opacity-70">{u.email}</p>
        </div>
      ),
    },
    {
      key: 'rollNumber',
      header: 'Roll No.',
      render: (u) => (
        <span className="font-mono text-[13px]">{u.studentProfile?.rollNumber ?? '—'}</span>
      ),
    },
    {
      key: 'section',
      header: 'Section',
      render: (u) =>
        u.studentProfile ? (
          <div>
            <p className="font-[480]">{u.studentProfile.sectionName ?? '—'}</p>
            <p className="text-[12px] opacity-70">
              {[u.departmentName, `Sem ${u.studentProfile.semester}`].filter(Boolean).join(' · ')}
            </p>
          </div>
        ) : (
          <span className="opacity-70">{u.departmentName ?? '—'}</span>
        ),
    },
    { key: 'role', header: 'Role', render: (u) => <span className="font-eyebrow">{u.role}</span> },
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
              <option value="INSTRUCTOR">Teacher</option>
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
                  placeholder="Roll number (e.g. 13000124039)"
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

        <Card color="lilac" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[18px] font-[540]">Bulk Excel / CSV Import</h3>
              <p className="text-[12px] opacity-80">
                Columns: <code className="font-mono">name, email, role, department, section, rollNumber, semester, password</code>
              </p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                const csv =
                  'name,email,role,department,section,rollNumber,semester,password\nKiran Rao,kiran@campus.test,STUDENT,CS,CS-A,CS24-091,3,Password@123\n';
                const blob = new Blob([csv], { type: 'text/csv' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = 'students-template.csv';
                a.click();
                URL.revokeObjectURL(url);
              }}
            >
              Template
            </Button>
          </div>
          <FileDropzone
            accept=".xlsx,.xls,.csv"
            maxMb={5}
            file={userSheet}
            onFileSelect={setUserSheet}
            label="Drop Excel (.xlsx/.xls) or CSV student sheet"
          />
          {userSheet && (
            <Button
              onClick={() => importFileMutation.mutate()}
              disabled={importFileMutation.isPending}
            >
              {importFileMutation.isPending ? 'Importing…' : 'Upload & import sheet'}
            </Button>
          )}
          <Textarea
            placeholder="Or paste CSV:&#10;name,email,role,password&#10;Rohan Nair,rohan@campus.test,INSTRUCTOR,Password@123"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
          />
          <Button
            variant="secondary"
            onClick={() => importMutation.mutate()}
            disabled={!csvText.trim() || importMutation.isPending}
          >
            Import pasted CSV
          </Button>
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Select
          aria-label="Filter by role"
          className="w-auto"
          value={roleFilter}
          onChange={(e) => {
            setRoleFilter(e.target.value as typeof roleFilter);
            setPage(1);
          }}
        >
          <option value="">All roles</option>
          <option value="STUDENT">Students</option>
          <option value="INSTRUCTOR">Instructors</option>
          <option value="ADMIN">Admins</option>
        </Select>
        <Select
          aria-label="Filter by section"
          className="w-auto"
          value={sectionFilter}
          onChange={(e) => {
            setSectionFilter(e.target.value);
            setPage(1);
          }}
        >
          <option value="">All sections</option>
          {[...(secs?.data ?? [])]
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
                {s.departmentName ? ` · ${s.departmentName}` : ''}
              </option>
            ))}
        </Select>
        <span className="text-[13px] opacity-70">
          {usersRes?.meta.total ?? 0} {roleFilter === 'STUDENT' || sectionFilter ? 'students' : 'users'}
        </span>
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
