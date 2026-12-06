'use client';

import { forgotPasswordSchema } from '@/shared';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { apiClient, ApiError } from '@/lib/api/ApiClient';
import { AuthShell } from '../AuthShell';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    document.title = 'Forgot password · Campus Portal';
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    const parsed = forgotPasswordSchema.safeParse({ email });
    if (!parsed.success) {
      setErrorMsg('Please enter a valid email address');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.post<{ message: string }>(
        '/api/auth/forgot-password',
        parsed.data,
      );
      setMessage(res.message);
    } catch (err) {
      setErrorMsg(err instanceof ApiError ? err.message : 'Unable to send reset link');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="Enter your email and we will send a 30-minute reset link."
    >
      {message ? (
        <div className="form">
          <p className="label" style={{ color: '#030712' }}>
            {message}
          </p>
          <div className="cta-slot" style={{ marginTop: '20px' }}>
            <Link className="cta" href="/login">
              Back to sign in
            </Link>
          </div>
        </div>
      ) : (
        <form className="form" onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label className="label" htmlFor="forgot-email">
              Email
            </label>
            <div className="control">
              <input
                id="forgot-email"
                type="email"
                className="input"
                style={{ paddingLeft: 'calc(12 * var(--u))' }}
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.test"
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
              {submitting ? 'Sending…' : 'Send reset link'}
            </button>
          </div>
        </form>
      )}

      <p className="switch">
        Remembered your password? <Link href="/login">Sign in</Link>
      </p>
    </AuthShell>
  );
}
