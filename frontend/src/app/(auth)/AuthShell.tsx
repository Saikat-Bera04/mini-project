'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { LogoMark } from '@/components/app/BrandLogo';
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
              <LogoMark size={40} />
            </span>
            <span className="logo__word">Campus Portal</span>
          </Link>
        </div>

        <div className="brand__mid">
          <div className="brand__inset hero">
            <h2 className="hero__title">Your campus, in one clear place.</h2>
            <p className="hero__copy">
              Students, teachers and the college office: check attendance, marks, timetable,
              holidays and fees in one place.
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
            <span className="panel__logo" aria-hidden="true">
              <LogoMark size={48} />
            </span>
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
