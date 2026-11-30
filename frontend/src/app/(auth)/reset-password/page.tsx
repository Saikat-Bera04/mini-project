'use client';

import { resetPasswordSchema } from '@portal/shared';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { apiClient, ApiError } from '@/lib/api/ApiClient';
import { AuthShell } from '../AuthShell';

function ResetPasswordForm() {
  const params = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [doneMsg, setDoneMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Reset password · Keylight';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const parsed = resetPasswordSchema.safeParse({ token, password });
    if (!parsed.success) {
      setErrorMsg(
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] ||
          'Invalid token or password',
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post<{ message: string }>(
        '/api/auth/reset-password',
        parsed.data,
      );
      setDoneMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to reset password');
    } finally {
      setSubmitting(false);
    }
  };

  if (doneMsg) {
    return (
      <div className="form">
        <p className="label" style={{ color: '#030712' }}>
          {doneMsg}
        </p>
        <div className="cta-slot" style={{ marginTop: '20px' }}>
          <Link className="cta" href="/login">
            Sign in now
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <div className="field">
        <label className="label" htmlFor="reset-password">
          New password
        </label>
        <div className="control">
          <input
            id="reset-password"
            type="password"
            className="input"
            style={{ paddingLeft: 'calc(12 * var(--u))' }}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters"
            required
          />
        </div>
        {errorMsg && (
          <p className="label login-alert" role="alert">
            {errorMsg}
          </p>
        )}
      </div>

      <div className="cta-slot">
        <button className="cta" type="submit" disabled={submitting}>
          {submitting ? 'Updating…' : 'Update password'}
        </button>
      </div>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Set a new key" subtitle="Choose a strong password for your account.">
      <Suspense fallback={<p className="label">Loading…</p>}>
        <ResetPasswordForm />
      </Suspense>
      <p className="switch">
        Back to <Link href="/login">Sign in</Link>
      </p>
    </AuthShell>
  );
}
