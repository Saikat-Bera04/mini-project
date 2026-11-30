'use client';

import { updateProfileSchema, type StudentProfileDto } from '@portal/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { PageHeader } from '@/components/app/AppPrimitives';
import { FileDropzone } from '@/components/app/FileDropzone';
import { Button, Card, Input } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

type FormValues = z.infer<typeof updateProfileSchema>;
type ProfileResponse = StudentProfileDto & { name: string; email: string };

export default function StudentProfilePage() {
  const queryClient = useQueryClient();
  const [photo, setPhoto] = useState<File | null>(null);

  const { data: profile, isLoading } = useQuery({
    queryKey: ['profile', 'me'],
    queryFn: () => apiClient.get<ProfileResponse>('/api/profiles/me'),
  });

  const {
    register,
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(updateProfileSchema),
  });

  useEffect(() => {
    if (profile) {
      reset({
        phone: profile.phone ?? '',
        dob: profile.dob ?? '',
        address: profile.address ?? '',
        guardianName: profile.guardianName ?? '',
        guardianPhone: profile.guardianPhone ?? '',
        guardianRelation: profile.guardianRelation ?? '',
      });
    }
  }, [profile, reset]);

  const updateMutation = useMutation({
    mutationFn: (values: FormValues) => apiClient.patch('/api/profiles/me', values),
    onSuccess: () => {
      toast.success('Profile updated');
      queryClient.invalidateQueries({ queryKey: ['profile', 'me'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Update failed'),
  });

  const photoMutation = useMutation({
    mutationFn: async () => {
      if (!photo) return;
      const form = new FormData();
      form.append('photo', photo);
      return apiClient.post('/api/profiles/me/photo', form);
    },
    onSuccess: () => {
      toast.success('Photo updated');
      setPhoto(null);
      queryClient.invalidateQueries({ queryKey: ['profile', 'me'] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Upload failed'),
  });

  if (isLoading) {
    return <div className="h-64 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />;
  }

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Student Record"
        title="My profile"
        description="Academic identifiers are managed by the registrar. You may update your contact details."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card color="lilac" className="space-y-4">
          <h2 className="text-[18px] font-[540]">Academic Details (Read-only)</h2>
          <div className="space-y-2 text-[14px]">
            <p>
              <span className="font-eyebrow block">Name</span>
              {profile?.name}
            </p>
            <p>
              <span className="font-eyebrow block">Student ID</span>
              {profile?.rollNumber}
            </p>
            <p>
              <span className="font-eyebrow block">Department</span>
              {profile?.departmentName}
            </p>
            <p>
              <span className="font-eyebrow block">Section & Semester</span>
              {profile?.sectionName} · Sem {profile?.semester} (Batch {profile?.batchYear})
            </p>
          </div>

          <div className="pt-4 border-t border-[var(--hairline-soft)] space-y-3">
            <span className="font-eyebrow block">Profile Photo</span>
            <FileDropzone
              accept="image/jpeg,image/png,image/webp"
              maxMb={2}
              file={photo}
              onFileSelect={setPhoto}
              label="Upload JPG, PNG, or WEBP"
            />
            {photo && (
              <Button
                size="sm"
                onClick={() => photoMutation.mutate()}
                disabled={photoMutation.isPending}
              >
                Save photo
              </Button>
            )}
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <form
            onSubmit={handleSubmit((vals) => updateMutation.mutate(vals))}
            className="grid gap-4 sm:grid-cols-2"
          >
            <div>
              <label className="font-eyebrow block mb-1.5">Phone</label>
              <Input {...register('phone')} />
            </div>
            <div>
              <label className="font-eyebrow block mb-1.5">Date of Birth</label>
              <Input type="date" {...register('dob')} />
            </div>
            <div className="sm:col-span-2">
              <label className="font-eyebrow block mb-1.5">Address</label>
              <Input {...register('address')} />
            </div>
            <div>
              <label className="font-eyebrow block mb-1.5">Guardian Name</label>
              <Input {...register('guardianName')} />
            </div>
            <div>
              <label className="font-eyebrow block mb-1.5">Guardian Phone</label>
              <Input {...register('guardianPhone')} />
            </div>
            <div>
              <label className="font-eyebrow block mb-1.5">Relation</label>
              <Input {...register('guardianRelation')} />
            </div>
            <div className="sm:col-span-2 pt-2">
              <Button type="submit" disabled={isSubmitting || updateMutation.isPending}>
                Save changes
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </div>
  );
}
