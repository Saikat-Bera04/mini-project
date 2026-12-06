'use client';

import type { HolidayCategory, HolidayDto } from '@/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { ConfirmDialog, PageHeader } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select } from '@/components/ui/primitives';
import { CATEGORY_LABEL, HolidayList } from '@/features/holidays/HolidayList';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function AdminHolidaysPage() {
  const queryClient = useQueryClient();
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const [category, setCategory] = useState<HolidayCategory>('UNIVERSITY');
  const [description, setDescription] = useState('');
  const [toDelete, setToDelete] = useState<HolidayDto | null>(null);

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['holidays'] });

  const create = useMutation({
    mutationFn: () => apiClient.post('/api/holidays', { date, name, category, description: description || null }),
    onSuccess: () => {
      toast.success('Holiday added. Students can see it now.');
      setName('');
      setDescription('');
      refresh();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Could not add holiday'),
  });

  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`/api/holidays/${id}`),
    onSuccess: () => {
      toast.success('Holiday removed');
      setToDelete(null);
      refresh();
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Could not remove holiday'),
  });

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Calendar"
        title="Holidays"
        description="Manage the holiday list shown to students and teachers. Add college-specific holidays or changes announced later (for example a moved Eid date)."
      />

      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">Add a holiday</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Input type="date" aria-label="Date" value={date} onChange={(e) => setDate(e.target.value)} />
          <Input placeholder="Holiday name" value={name} onChange={(e) => setName(e.target.value)} />
          <Select aria-label="Type" value={category} onChange={(e) => setCategory(e.target.value as HolidayCategory)}>
            {(Object.keys(CATEGORY_LABEL) as HolidayCategory[]).map((c) => (
              <option key={c} value={c}>
                {CATEGORY_LABEL[c]}
              </option>
            ))}
          </Select>
          <Input placeholder="Note (optional)" value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <Button onClick={() => create.mutate()} disabled={!date || name.trim().length < 2 || create.isPending}>
          {create.isPending ? 'Adding…' : 'Add holiday'}
        </Button>
      </Card>

      <HolidayList onDelete={setToDelete} />

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Remove this holiday?"
        description={`${toDelete?.name} (${toDelete?.date}) will disappear from the student holiday list.`}
        confirmLabel="Remove"
        loading={remove.isPending}
        onCancel={() => setToDelete(null)}
        onConfirm={() => toDelete && remove.mutate(toDelete.id)}
      />
    </div>
  );
}
