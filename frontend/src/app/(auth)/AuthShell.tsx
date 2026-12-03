'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import './login/login.css';

export function AuthShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="shell">
      <aside className="brand" aria-label="About Campus Portal">
        <div className="brand__inset brand__top">
          <Link className="logo" href="/login" aria-label="Campus Portal home">
            <span className="logo__mark" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="#030712"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
                <path d="M6 12v5c3 3 9 3 12 0v-5" />
              </svg>
            </span>
            <span className="logo__word">Campus Portal</span>
          </Link>
        </div>

        <div className="brand__mid">
          <div className="brand__inset hero">
            <h2 className="hero__title">Your campus, in one clear place.</h2>
            <p className="hero__copy">
              Sign in with your university email or Student ID to check attendance, submit
              coursework, view grades, and manage semester fees.
            </p>
          </div>
        </div>

        <div className="brand__inset brand__bottom">
          <p className="legal">© 2026 Campus Portal · Student Portal &amp; LMS</p>
        </div>
      </aside>

      <main className="auth">
        <div className="auth__main">
          <section className="panel">
            <span className="panel__eyebrow">Campus Portal</span>
            <h1 className="panel__title">{title}</h1>
            <p className="panel__sub">{subtitle}</p>
            {children}
          </section>
        </div>

        <nav className="auth__foot" aria-label="Campus links">
          <Link href="/login">Sign in</Link>
          <Link href="/register">Student registration</Link>
        </nav>
      </main>
    </div>
  );
}
