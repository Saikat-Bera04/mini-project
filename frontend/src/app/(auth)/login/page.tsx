'use client';

import { loginSchema, type SessionUser } from '@portal/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { apiClient, ApiError } from '@/lib/api/ApiClient';
import './login.css';

declare global {
  interface Window {
    __entranceFailsafe?: ReturnType<typeof setTimeout>;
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
    document.title = 'Sign in · Keylight';
  }, []);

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
  }, [recaptchaSiteKey]);

  useLayoutEffect(() => {
    const root = document.documentElement;
    if (
      !('animate' in root) ||
      (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
    ) {
      return;
    }

    root.classList.add('is-entering');
    window.__entranceFailsafe = setTimeout(() => {
      root.classList.remove('is-entering');
    }, 3000);

    let started = false;
    const EXPO = 'cubic-bezier(.16,1,.3,1)';
    const QUINT = 'cubic-bezier(.22,1,.36,1)';
    const DRAW = 'cubic-bezier(.65,0,.35,1)';
    const SOFT = 'cubic-bezier(.33,1,.68,1)';

    function run() {
      const $ = <T extends Element = Element>(s: string, c: ParentNode = document) =>
        c.querySelector<T>(s);
      const $$ = <T extends Element = Element>(s: string, c: ParentNode = document) => [
        ...c.querySelectorAll<T>(s),
      ];
      const W = window.innerWidth;
      const H = window.innerHeight;

      const probe = document.createElement('div');
      probe.style.cssText = 'position:absolute;visibility:hidden;width:calc(100 * var(--u))';
      document.body.appendChild(probe);
      const u = probe.getBoundingClientRect().width / 100 || 1;
      probe.remove();
      const k = window.matchMedia('(max-width:739.98px)').matches ? 0.75 : 1;
      const d = (px: number) => +(px * u * k).toFixed(2);

      const anims: Animation[] = [];
      const restores: Array<() => void> = [];
      const inView = (el: Element | null): el is Element => {
        if (!el) return false;
        const r = el.getBoundingClientRect();
        return r.height > 0 && r.bottom > 0 && r.top < H && r.right > 0 && r.left < W;
      };
      const play = (
        el: Element,
        frames: Keyframe[],
        delay: number,
        duration: number,
        easing: string,
        pseudoElement?: string,
      ) => {
        const opts: KeyframeAnimationOptions = { delay, duration, easing, fill: 'both' };
        if (pseudoElement) opts.pseudoElement = pseudoElement;
        anims.push(el.animate(frames, opts));
      };

      const splitLines = (el: Element) => {
        const original = el.innerHTML;
        const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
        const words = (el.textContent ?? '').trim().split(/\s+/);
        el.innerHTML = words.map((w) => `<span class="e-w">${esc(w)}</span>`).join(' ');
        const lines: string[][] = [];
        let top: number | null = null;
        $$<HTMLElement>('.e-w', el).forEach((s) => {
          if (s.offsetTop !== top) {
            top = s.offsetTop;
            lines.push([]);
          }
          lines[lines.length - 1]!.push(s.textContent ?? '');
        });
        el.innerHTML = lines
          .map((l) => `<span class="e-line"><span class="e-in">${l.map(esc).join(' ')}</span></span>`)
          .join('');
        restores.push(() => {
          el.innerHTML = original;
        });
        return $$('.e-in', el);
      };

      const RISE = (el: Element | null, t: number, dur = 950, stagger = 90) => {
        if (!inView(el)) return;
        splitLines(el).forEach((line, i) =>
          play(
            line,
            [{ transform: 'translateY(125%)' }, { transform: 'none' }],
            t + i * stagger,
            dur,
            EXPO,
          ),
        );
      };
      const SETTLE = (el: Element | null, t: number, y = 10, dur = 640, scale?: number) => {
        if (!inView(el)) return;
        const from = `translate3d(0,${d(y)}px,0)` + (scale ? ` scale(${scale})` : '');
        play(
          el,
          [
            { opacity: 0, transform: from },
            { opacity: 1, transform: 'none' },
          ],
          t,
          dur,
          QUINT,
        );
      };
      const LIFT = (el: Element | null, t: number) => {
        if (!inView(el)) return;
        play(
          el,
          [
            { opacity: 0, transform: `translate3d(0,${d(28)}px,0) scale(.985)` },
            { opacity: 1, transform: 'none' },
          ],
          t,
          1050,
          EXPO,
        );
      };
      const DRAWN = (el: Element | null, pseudo: string, t: number, origin: string) => {
        if (!inView(el)) return;
        const base = getComputedStyle(el, pseudo).transform;
        const b = base && base !== 'none' ? base + ' ' : '';
        play(
          el,
          [
            { opacity: 1, transformOrigin: origin, transform: b + 'scaleX(0)' },
            { opacity: 1, transformOrigin: origin, transform: b + 'scaleX(1)' },
          ],
          t,
          760,
          DRAW,
          pseudo,
        );
      };
      const PRESENCE = (el: Element | null, t: number, dur = 520) => {
        if (!inView(el)) return;
        play(el, [{ opacity: 0 }, { opacity: 1 }], t, dur, SOFT);
      };

      SETTLE($('.logo__mark'), 0, 0, 760, 0.86);
      const logoWord = $('.logo__word');
      if (inView(logoWord)) {
        play(
          logoWord,
          [
            {
              opacity: 1,
              clipPath: 'inset(-30% 100% -30% 0)',
              transform: `translate3d(${-d(8)}px,0,0)`,
            },
            { opacity: 1, clipPath: 'inset(-30% -6% -30% 0)', transform: 'none' },
          ],
          90,
          860,
          EXPO,
        );
      }

      RISE($('.hero__title'), 160);
      RISE($('.panel__title'), 320, 860);
      SETTLE($('.panel__sub'), 430, 8, 600);
      SETTLE($('.passkey-slot'), 500, 10, 680, 0.985);
      const orTop = $('.or--top');
      DRAWN(orTop, '::before', 560, 'right center');
      DRAWN(orTop, '::after', 560, 'left center');
      PRESENCE($('.or--top span'), 600, 480);

      SETTLE($('.hero__copy'), 470, 12, 720);

      $$('.form .field, .form .row').forEach((el, i) => SETTLE(el, 620 + i * 70, 10, 620));
      SETTLE($('.cta-slot'), 840, 10, 680, 0.985);

      $$('.card')
        .filter(inView)
        .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left)
        .forEach((c, i) => LIFT(c, 620 + i * 90));

      const or = $('.or:not(.or--top)');
      DRAWN(or, '::before', 900, 'right center');
      DRAWN(or, '::after', 900, 'left center');
      PRESENCE($('.or:not(.or--top) span'), 940, 480);
      $$('.provider').forEach((el, i) => SETTLE(el, 960 + i * 60, 8, 560));

      const rule = $('.trust__rule');
      DRAWN(rule, '::before', 1000, 'right center');
      DRAWN(rule, '::after', 1000, 'left center');
      PRESENCE($('.trust__label'), 1060);
      PRESENCE($('.switch'), 1080);
      $$('.marks__row').forEach((el, i) => PRESENCE(el, 1140 + i * 80, 600));
      $$('.auth__foot a').forEach((el, i) => PRESENCE(el, 1160 + i * 40, 480));
      PRESENCE($('.legal'), 1280, 520);

      root.classList.remove('is-entering');

      Promise.all(anims.map((a) => a.finished)).then(
        () => {
          anims.forEach((a) => a.cancel());
          restores.forEach((f) => f());
        },
        () => restores.forEach((f) => f()),
      );
    }

    const start = () => {
      if (started) return;
      started = true;
      if (window.__entranceFailsafe) clearTimeout(window.__entranceFailsafe);
      try {
        run();
      } catch {
        root.classList.remove('is-entering');
      }
    };

    Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 400))]).then(() =>
      requestAnimationFrame(start),
    );
  }, []);

  const showComingSoon = () => {
    toast('Coming soon. Sign in with your password for now.');
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!identifier.trim()) {
      identityRef.current?.focus();
      return;
    }
    if (!password.trim()) {
      passwordRef.current?.focus();
      return;
    }

    const parsed = loginSchema.safeParse({
      identifier,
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
      <aside className="brand" aria-label="About Keylight">
        <div className="brand__inset brand__top">
          <a className="logo" href="#" aria-label="Keylight home">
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

          <div className="reel" aria-label="What teams say">
            <div className="reel__track">
              <figure className="card" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Passkeys rolled out in one single afternoon. Our support queue for lost
                  passwords simply went quiet.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Nora Lindqv</span>
                    <span className="card__role">Co-founder, Tidewater</span>
                  </span>
                  <span className="avatar avatar--a" aria-hidden="true">
                    NL
                  </span>
                </figcaption>
              </figure>
              <figure className="card" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Exactly the right mix of strictness and ease. It let us ship our new app
                  weeks ahead of the plan we made.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Ravi Shankar</span>
                    <span className="card__role">Head of Platform at Copperline AI</span>
                  </span>
                  <span className="avatar avatar--b" aria-hidden="true">
                    RS
                  </span>
                </figcaption>
              </figure>
              <figure className="card" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Sign-in is now the part nobody asks about. Rollout was quick, and the final
                  flow feels really finished.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Maren Okonkwo</span>
                    <span className="card__role">Design Lead at Fernhill Co</span>
                  </span>
                  <span className="avatar avatar--c" aria-hidden="true">
                    MO
                  </span>
                </figcaption>
              </figure>
              <figure className="card" aria-hidden="true" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Passkeys rolled out in one single afternoon. Our support queue for lost
                  passwords simply went quiet.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Nora Lindqv</span>
                    <span className="card__role">Co-founder, Tidewater</span>
                  </span>
                  <span className="avatar avatar--a" aria-hidden="true">
                    NL
                  </span>
                </figcaption>
              </figure>
              <figure className="card" aria-hidden="true" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Exactly the right mix of strictness and ease. It let us ship our new app
                  weeks ahead of the plan we made.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Ravi Shankar</span>
                    <span className="card__role">Head of Platform at Copperline AI</span>
                  </span>
                  <span className="avatar avatar--b" aria-hidden="true">
                    RS
                  </span>
                </figcaption>
              </figure>
              <figure className="card" aria-hidden="true" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Sign-in is now the part nobody asks about. Rollout was quick, and the final
                  flow feels really finished.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Maren Okonkwo</span>
                    <span className="card__role">Design Lead at Fernhill Co</span>
                  </span>
                  <span className="avatar avatar--c" aria-hidden="true">
                    MO
                  </span>
                </figcaption>
              </figure>
              <figure className="card" aria-hidden="true" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Passkeys rolled out in one single afternoon. Our support queue for lost
                  passwords simply went quiet.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Nora Lindqv</span>
                    <span className="card__role">Co-founder, Tidewater</span>
                  </span>
                  <span className="avatar avatar--a" aria-hidden="true">
                    NL
                  </span>
                </figcaption>
              </figure>
              <figure className="card" aria-hidden="true" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Exactly the right mix of strictness and ease. It let us ship our new app
                  weeks ahead of the plan we made.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Ravi Shankar</span>
                    <span className="card__role">Head of Platform at Copperline AI</span>
                  </span>
                  <span className="avatar avatar--b" aria-hidden="true">
                    RS
                  </span>
                </figcaption>
              </figure>
              <figure className="card" aria-hidden="true" style={{ margin: 0 }}>
                <blockquote className="card__quote">
                  &quot;Sign-in is now the part nobody asks about. Rollout was quick, and the final
                  flow feels really finished.&quot;
                </blockquote>
                <figcaption className="card__who">
                  <span className="card__id">
                    <span className="card__name">Maren Okonkwo</span>
                    <span className="card__role">Design Lead at Fernhill Co</span>
                  </span>
                  <span className="avatar avatar--c" aria-hidden="true">
                    MO
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>

          <div className="brand__inset trust">
            <div className="trust__rule">
              <span className="trust__label">Relied on by teams that build</span>
            </div>
            <div className="marks" aria-label="Customer logos">
              <div className="marks__row">
                <span className="mark">
                  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                    <path
                      d="M12 1.5c.6 5.2 3.3 7.9 8.5 8.5v0c-5.2.6-7.9 3.3-8.5 8.5c-.6-5.2-3.3-7.9-8.5-8.5c5.2-.6 7.9-3.3 8.5-8.5Z"
                      transform="translate(0 2)"
                    />
                  </svg>
                  Brisko
                </span>
                <span className="mark">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M4 13l8-7 8 7" />
                    <path d="M4 19l8-7 8 7" />
                  </svg>
                  Lantern
                </span>
                <span className="mark">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    aria-hidden="true"
                  >
                    <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" />
                    <circle cx="12" cy="12" r="2.6" fill="currentColor" stroke="none" />
                  </svg>
                  Velum
                </span>
                <span className="mark mark--word">orrick</span>
              </div>
              <div className="marks__row">
                <span className="mark">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M2.5 9c2.4-2.4 4.8-2.4 7.2 0s4.8 2.4 7.2 0 3.4-1.6 4.6-1.2" />
                    <path d="M2.5 16c2.4-2.4 4.8-2.4 7.2 0s4.8 2.4 7.2 0 3.4-1.6 4.6-1.2" />
                  </svg>
                  Tessa
                </span>
                <span className="mark">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.3"
                    aria-hidden="true"
                  >
                    <circle cx="11" cy="13" r="7" />
                    <circle cx="19.5" cy="4.5" r="2.5" fill="currentColor" stroke="none" />
                  </svg>
                  Quarra
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="brand__inset brand__bottom">
          <p className="legal">© 2026 Keylight, Inc. All rights reserved.</p>
        </div>
      </aside>

      {/* ============================ AUTH PANEL ============================ */}
      <main className="auth">
        <div className="auth__main">
          <section className="panel" aria-labelledby="signin-title">
            <h1 className="panel__title" id="signin-title">
              Hello again!
            </h1>
            <p className="panel__sub">Sign in to carry on.</p>

            <div className="passkey-slot">
              <button className="passkey" type="button" onClick={showComingSoon}>
                <svg
                  className="passkey__icon"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 10a2 2 0 0 0-2 2c0 1.02-.1 2.51-.26 4" />
                  <path d="M14 13.12c0 2.38 0 6.38-1 8.88" />
                  <path d="M17.29 21.02c.12-.6.43-2.3.5-3.02" />
                  <path d="M2 12a10 10 0 0 1 18-6" />
                  <path d="M2 16h.01" />
                  <path d="M21.8 16c.2-2 .131-5.354 0-6" />
                  <path d="M5 19.5C5.5 18 6 15 6 12a6 6 0 0 1 .34-2" />
                  <path d="M8.65 22c.21-.66.45-1.32.57-2" />
                  <path d="M9 6.8a6 6 0 0 1 9 5.2v2" />
                </svg>
                <span className="passkey__label">Unlock using a passkey</span>
                <span className="pill">Most secure</span>
              </button>
            </div>

            <div className="or or--top" role="separator">
              <span>Or use your password</span>
            </div>

            <form className="form" id="signin" noValidate onSubmit={handleSubmit}>
              <div className="field">
                <label className="label" htmlFor="identity">
                  Email or username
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
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                  <input
                    ref={identityRef}
                    className="input"
                    id="identity"
                    name="identity"
                    type="text"
                    autoComplete="username"
                    placeholder="Enter your email or username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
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
                    <svg
                      className="eye-open"
                      style={{ display: showPassword ? 'none' : undefined }}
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
                    <svg
                      className="eye-off"
                      style={{ display: !showPassword ? 'none' : undefined }}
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
                  </button>
                </div>
                {errorMsg && (
                  <p className="label login-alert" role="alert">
                    {errorMsg}
                  </p>
                )}
              </div>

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
                  Forgot your key?
                </Link>
              </div>

              {recaptchaSiteKey && (
                <div className="login-recaptcha">
                  <div ref={recaptchaRef} />
                </div>
              )}

              <div className="cta-slot">
                <button className="cta" type="submit" disabled={submitting}>
                  {submitting ? 'Signing in…' : 'Sign in'}
                </button>
              </div>
            </form>

            <div className="or" role="separator">
              <span>Or continue with</span>
            </div>

            <div className="providers">
              <button className="provider" type="button" onClick={showComingSoon}>
                <svg
                  className="provider__mark"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <path d="m10 17 5-5-5-5" />
                  <path d="M15 12H3" />
                </svg>
                <span>Continue with Google</span>
              </button>
              <button className="provider" type="button" onClick={showComingSoon}>
                <svg
                  className="provider__mark"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <path d="m10 17 5-5-5-5" />
                  <path d="M15 12H3" />
                </svg>
                <span>Continue with Apple</span>
              </button>
              <button className="provider" type="button" onClick={showComingSoon}>
                <svg
                  className="provider__mark"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                  <path d="m10 17 5-5-5-5" />
                  <path d="M15 12H3" />
                </svg>
                <span>Continue with GitHub</span>
              </button>
            </div>

            <p className="switch">
              No Keylight space yet? <Link href="/register">Open a free space</Link>
            </p>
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
