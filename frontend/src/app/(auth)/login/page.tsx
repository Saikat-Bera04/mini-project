'use client';

import { loginSchema, type SessionUser } from '@/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LogoMark } from '@/components/app/BrandLogo';
import { apiClient, ApiError } from '@/lib/api/ApiClient';
import './login.css';

type LoginRole = 'student' | 'instructor' | 'admin';

const ROLES: Record<
  LoginRole,
  {
    title: string;
    blurb: string;
    heading: string;
    idLabel: string;
    placeholder: string;
    inputMode: 'numeric' | 'email';
    hint: string;
  }
> = {
  student: {
    title: 'Student',
    blurb: 'Attendance, marks, timetable and fees',
    heading: 'Student sign in',
    idLabel: 'Roll number',
    placeholder: 'e.g. 13000124039',
    inputMode: 'numeric',
    hint: 'Use your university roll number and the password given by the college.',
  },
  instructor: {
    title: 'Teacher',
    blurb: 'Your classes, attendance and marks',
    heading: 'Teacher sign in',
    idLabel: 'Teacher email',
    placeholder: 'e.g. pdcse@tmsl.com',
    inputMode: 'email',
    hint: 'Use the email the college office created for you.',
  },
  admin: {
    title: 'Admin',
    blurb: 'College office: students, fees and records',
    heading: 'Admin sign in',
    idLabel: 'Admin email',
    placeholder: 'e.g. admin@college.edu',
    inputMode: 'email',
    hint: 'For college office staff only.',
  },
};

const isRole = (v: string | null): v is LoginRole => v === 'student' || v === 'instructor' || v === 'admin';

function RoleIcon({ role }: { role: LoginRole }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };
  if (role === 'student')
    return (
      <svg {...common}>
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" />
        <path d="M6 12v5c3 3 9 3 12 0v-5" />
      </svg>
    );
  if (role === 'instructor')
    return (
      <svg {...common}>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M7 20h10M12 16v4M7 9h6M7 12h4" />
      </svg>
    );
  return (
    <svg {...common}>
      <path d="M12 3 4 6v6c0 5 3.4 8.4 8 9 4.6-.6 8-4 8-9V6z" />
      <path d="m9 12 2 2 4-4" />
    </svg>
  );
}

declare global {
  interface Window {
    grecaptcha?: {
      render: (
        container: HTMLElement,
        params: { sitekey: string; callback: (token: string) => void },
      ) => number;
    };
  }
}

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState<LoginRole | null>(null);
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [captchaToken, setCaptchaToken] = useState<string | undefined>(undefined);

  const identityRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const recaptchaRef = useRef<HTMLDivElement>(null);
  const recaptchaSiteKey = process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY || '';

  useEffect(() => {
    document.title = 'Sign in · Campus Portal';
    // /login?as=student opens that form directly
    const as = new URLSearchParams(window.location.search).get('as');
    if (isRole(as)) setRole(as);
  }, []);

  const chooseRole = (next: LoginRole | null) => {
    setRole(next);
    setErrorMsg(null);
    setIdentifier('');
    setPassword('');
    const url = new URL(window.location.href);
    if (next) url.searchParams.set('as', next);
    else url.searchParams.delete('as');
    window.history.replaceState(null, '', url);
    if (next) setTimeout(() => identityRef.current?.focus(), 0);
  };

  useEffect(() => {
    if (!recaptchaSiteKey || !recaptchaRef.current) return;
    const script = document.createElement('script');
    script.src = 'https://www.google.com/recaptcha/api.js?render=explicit';
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.grecaptcha && recaptchaRef.current) {
        window.grecaptcha.render(recaptchaRef.current, {
          sitekey: recaptchaSiteKey,
          callback: (token: string) => setCaptchaToken(token),
        });
      }
    };
    document.body.appendChild(script);
    return () => {
      script.remove();
    };
  }, [recaptchaSiteKey, role]);


  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    const cfg = role ? ROLES[role] : null;
    const id = identifier.trim();
    if (!id) {
      setErrorMsg(`Enter your ${cfg?.idLabel.toLowerCase() ?? 'email or roll number'}.`);
      identityRef.current?.focus();
      return;
    }
    if (role === 'student' && id.includes('@')) {
      setErrorMsg('Students sign in with their roll number, not an email. Teachers and admins: go back and pick your role.');
      identityRef.current?.focus();
      return;
    }
    if (role && role !== 'student' && !id.includes('@')) {
      setErrorMsg('Enter your email address. Students: go back and pick Student.');
      identityRef.current?.focus();
      return;
    }
    if (!password) {
      setErrorMsg('Enter your password.');
      passwordRef.current?.focus();
      return;
    }

    const parsed = loginSchema.safeParse({
      identifier: id,
      password,
      remember,
      captchaToken,
    });
    if (!parsed.success) {
      const msg =
        Object.values(parsed.error.flatten().fieldErrors).flat()[0] || 'Invalid credentials';
      setErrorMsg(msg);
      return;
    }

    setSubmitting(true);
    try {
      const data = await apiClient.post<{ user: SessionUser }>('/api/auth/login', parsed.data);
      const rolePath = data.user.role.toLowerCase();
      router.replace(`/${rolePath}`);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg('Unable to sign in. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="shell">
      {/* ============================ BRAND PANEL ============================ */}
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

          <div className="reel" aria-label="Campus voices">
            <div className="reel__track">
              <figure className="card" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Attendance, assignments, quizzes, and fee receipts are all in one place
                  now. I never miss a deadline.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Ananya Sharma</span>
                    <span className="card__role">Computer Science · Sem 3</span>
                  </span>
                  <span className="avatar avatar--a" aria-hidden="true">
                    AS
                  </span>
                </figcaption>
              </figure>
              <figure className="card" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Marking attendance for a full section takes seconds, and Excel gradebook
                  imports save hours every week.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Prof. Rajeshwari Iyer</span>
                    <span className="card__role">Faculty, Computer Science</span>
                  </span>
                  <span className="avatar avatar--b" aria-hidden="true">
                    RI
                  </span>
                </figcaption>
              </figure>
              <figure className="card" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Bulk section enrollment, automated Razorpay receipts, and audit trails cut
                  our registrar workload in half.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Dr. Vikramaditya Rao</span>
                    <span className="card__role">Academic Administration</span>
                  </span>
                  <span className="avatar avatar--c" aria-hidden="true">
                    VR
                  </span>
                </figcaption>
              </figure>
              <figure className="card" aria-hidden="true" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Attendance, assignments, quizzes, and fee receipts are all in one place
                  now. I never miss a deadline.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Ananya Sharma</span>
                    <span className="card__role">Computer Science · Sem 3</span>
                  </span>
                  <span className="avatar avatar--a" aria-hidden="true">
                    AS
                  </span>
                </figcaption>
              </figure>
              <figure className="card" aria-hidden="true" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Marking attendance for a full section takes seconds, and Excel gradebook
                  imports save hours every week.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Prof. Rajeshwari Iyer</span>
                    <span className="card__role">Faculty, Computer Science</span>
                  </span>
                  <span className="avatar avatar--b" aria-hidden="true">
                    RI
                  </span>
                </figcaption>
              </figure>
              <figure className="card" aria-hidden="true" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Bulk section enrollment, automated Razorpay receipts, and audit trails cut
                  our registrar workload in half.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Dr. Vikramaditya Rao</span>
                    <span className="card__role">Academic Administration</span>
                  </span>
                  <span className="avatar avatar--c" aria-hidden="true">
                    VR
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>

          <div className="brand__inset trust">
            <div className="trust__rule">
              <span className="trust__label">Unified Academic &amp; LMS Modules</span>
            </div>
            <div className="marks" aria-label="Portal modules">
              <span className="mark-pill">Courses</span>
              <span className="mark-pill">Attendance</span>
              <span className="mark-pill">Gradebook</span>
              <span className="mark-pill">Quizzes</span>
              <span className="mark-pill">Timetable</span>
              <span className="mark-pill">Fees &amp; Receipts</span>
            </div>
          </div>
        </div>

        <div className="brand__inset brand__bottom">
          <p className="legal">© 2026 Campus Portal · Student Portal &amp; LMS</p>
        </div>
      </aside>

      {/* ============================ AUTH PANEL ============================ */}
      <main className="auth">
        <div className="auth__main">
          <section className="panel" aria-labelledby="signin-title">
            <span className="panel__logo" aria-hidden="true">
              <LogoMark size={48} />
            </span>

            {!role ? (
              <>
                <h1 className="panel__title" id="signin-title">
                  Welcome to Campus Portal
                </h1>
                <p className="panel__sub">Who are you signing in as?</p>

                <div className="roles" role="list">
                  {(Object.keys(ROLES) as LoginRole[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      role="listitem"
                      className={`role role--${r}`}
                      onClick={() => chooseRole(r)}
                    >
                      <span className="role__icon">
                        <RoleIcon role={r} />
                      </span>
                      <span className="role__text">
                        <span className="role__title">Login as {ROLES[r].title}</span>
                        <span className="role__blurb">{ROLES[r].blurb}</span>
                      </span>
                      <svg
                        className="role__chev"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m9 18 6-6-6-6" />
                      </svg>
                    </button>
                  ))}
                </div>

                <p className="switch">
                  New student? <Link href="/register">Request student access</Link>
                </p>
              </>
            ) : (
              <>
                <button type="button" className="back" onClick={() => chooseRole(null)}>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m15 18-6-6 6-6" />
                  </svg>
                  Change role
                </button>
                <span className={`panel__eyebrow panel__eyebrow--${role}`}>
                  <RoleIcon role={role} />
                  {ROLES[role].title}
                </span>
                <h1 className="panel__title" id="signin-title">
                  {ROLES[role].heading}
                </h1>
                <p className="panel__sub">{ROLES[role].hint}</p>

                <form className="form" id="signin" noValidate onSubmit={handleSubmit}>
                  <div className="field">
                    <label className="label" htmlFor="identity">
                      {ROLES[role].idLabel}
                    </label>
                    <div className="control">
                      {role === 'student' ? (
                        <svg
                          className="control__icon"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <rect x="3" y="4" width="18" height="16" rx="2" />
                          <circle cx="9" cy="10" r="2" />
                          <path d="M15 8h2M15 12h2M7 16h10" />
                        </svg>
                      ) : (
                        <svg
                          className="control__icon"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <rect x="2" y="4" width="20" height="16" rx="2" />
                          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                        </svg>
                      )}
                      <input
                        ref={identityRef}
                        className="input"
                        id="identity"
                        name="identity"
                        type={role === 'student' ? 'text' : 'email'}
                        inputMode={ROLES[role].inputMode}
                        autoComplete="username"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder={ROLES[role].placeholder}
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        aria-invalid={!!errorMsg}
                        aria-describedby={errorMsg ? 'login-error' : undefined}
                        required
                      />
                    </div>
                  </div>

                  <div className="field">
                    <label className="label" htmlFor="password">
                      Password
                    </label>
                    <div className="control">
                      <svg
                        className="control__icon"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <rect x="3" y="11" width="18" height="11" rx="2" />
                        <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                      </svg>
                      <input
                        ref={passwordRef}
                        className="input"
                        id="password"
                        name="password"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="current-password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        aria-invalid={!!errorMsg}
                        aria-describedby={errorMsg ? 'login-error' : undefined}
                        required
                      />
                      <button
                        className="reveal"
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        aria-pressed={showPassword}
                        aria-controls="password"
                        onClick={() => setShowPassword((prev) => !prev)}
                      >
                        {showPassword ? (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                            <path d="M6.61 6.61A13.53 13.53 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                            <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24" />
                            <path d="m2 2 20 20" />
                          </svg>
                        ) : (
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M2.06 12.35a1 1 0 0 1 0-.7 10.75 10.75 0 0 1 19.88 0 1 1 0 0 1 0 .7 10.75 10.75 0 0 1-19.88 0" />
                            <circle cx="12" cy="12" r="3" />
                          </svg>
                        )}
                      </button>
                    </div>
                  </div>

                  {errorMsg && (
                    <p className="login-alert" id="login-error" role="alert">
                      {errorMsg}
                    </p>
                  )}

                  <div className="row">
                    <label className="check">
                      <input
                        type="checkbox"
                        name="remember"
                        checked={remember}
                        onChange={(e) => setRemember(e.target.checked)}
                      />
                      <span className="check__box" aria-hidden="true">
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="3"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M20 6 9 17l-5-5" />
                        </svg>
                      </span>
                      <span className="check__text">Remember me</span>
                    </label>
                    <Link className="link-strong" href="/forgot-password">
                      Forgot password?
                    </Link>
                  </div>

                  {recaptchaSiteKey && (
                    <div className="login-recaptcha">
                      <div ref={recaptchaRef} />
                    </div>
                  )}

                  <div className="cta-slot">
                    <button className="cta" type="submit" disabled={submitting}>
                      {submitting ? 'Signing in…' : `Sign in as ${ROLES[role].title}`}
                    </button>
                  </div>
                </form>

                {role === 'student' && (
                  <p className="switch">
                    New student? <Link href="/register">Request student access</Link>
                  </p>
                )}
              </>
            )}
          </section>
        </div>

        <nav className="auth__foot" aria-label="Campus links">
          <Link href="/forgot-password">Reset password</Link>
          <Link href="/register">Student registration</Link>
        </nav>
      </main>
    </div>
  );
}
