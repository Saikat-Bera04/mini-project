'use client';

import { changePasswordSchema } from '@portal/shared';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import type { z } from 'zod';
import { PageHeader } from '@/components/app/AppPrimitives';
import { Button, Card, Input } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

type FormValues = z.infer<typeof changePasswordSchema>;

export default function ChangePasswordPage() {
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(changePasswordSchema),
  });

  const onSubmit = async (values: FormValues) => {
    try {
      const res = await apiClient.post<{ message: string }>('/api/auth/change-password', values);
      toast.success(res.message);
      reset();
    } catch (err) {
      if (err instanceof ApiError) {
        if (err.details) {
          for (const [field, msgs] of Object.entries(err.details)) {
            if (msgs?.[0]) {
              setError(field as keyof FormValues, { message: msgs[0] });
            }
          }
        }
        toast.error(err.message);
      } else {
        toast.error('Failed to change password');
      }
    }
  };

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Account Security"
        title="Change password"
        description="Updating your password will sign out your other active sessions."
      />

      <Card className="max-w-lg">
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
          <div>
            <label className="font-eyebrow block mb-2" htmlFor="currentPassword">
              Current password
            </label>
            <Input id="currentPassword" type="password" {...register('currentPassword')} />
            {errors.currentPassword && (
              <p className="mt-1.5 text-[13px] text-[var(--danger)]">
                {errors.currentPassword.message}
              </p>
            )}
          </div>

          <div>
            <label className="font-eyebrow block mb-2" htmlFor="newPassword">
              New password
            </label>
            <Input id="newPassword" type="password" {...register('newPassword')} />
            {errors.newPassword && (
              <p className="mt-1.5 text-[13px] text-[var(--danger)]">
                {errors.newPassword.message}
              </p>
            )}
          </div>

          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Updating…' : 'Update password'}
          </Button>
        </form>
      </Card>
    </div>
  );
}
