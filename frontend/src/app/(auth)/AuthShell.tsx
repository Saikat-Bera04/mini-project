'use client';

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
      <aside className="brand" aria-label="About Keylight">
        <div className="brand__inset brand__top">
          <a className="logo" href="/login" aria-label="Keylight home">
            <span className="logo__mark" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="9.5" r="5" stroke="#030712" strokeWidth="2.6" />
                <rect x="10.7" y="13" width="2.6" height="8" rx="1.3" fill="#030712" />
              </svg>
            </span>
            <span className="logo__word">keylight.</span>
          </a>
        </div>

        <div className="brand__mid">
          <div className="brand__inset hero">
            <h2 className="hero__title">Unlock calmly. Grow without worry.</h2>
            <p className="hero__copy">
              Sign in with a glance, not a guess. Made to keep every team in flow while each account
              stays sealed.
            </p>
          </div>
        </div>

        <div className="brand__inset brand__bottom">
          <p className="legal">© 2026 Keylight, Inc. All rights reserved.</p>
        </div>
      </aside>

      <main className="auth">
        <div className="auth__main">
          <section className="panel">
            <h1 className="panel__title">{title}</h1>
            <p className="panel__sub">{subtitle}</p>
            {children}
          </section>
        </div>

        <nav className="auth__foot" aria-label="Legal">
          <a href="#">Terms</a>
          <a href="#">Privacy</a>
          <a href="#">Support</a>
        </nav>
      </main>
    </div>
  );
}
