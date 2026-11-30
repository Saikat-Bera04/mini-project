# Campus Portal — College Student Portal & LMS

A production-quality **College Student Portal & Learning Management System** built as an npm workspaces monorepo with a separate **Next.js 15** frontend, an **object-oriented Express 5 + TypeScript** backend, **PostgreSQL + Prisma**, and **Razorpay** test-mode payments.

## Prerequisites

- **Node.js** 20+
- **npm** 10+
- **PostgreSQL** 16+ (local Homebrew installation or a hosted Neon/Supabase instance — no Docker required)

### PostgreSQL Setup (macOS)

```bash
brew install postgresql@16
brew services start postgresql@16
createdb campus_portal
```

Alternatively, use a Neon connection string with `?sslmode=require` in `DATABASE_URL`.

---

## Quick Start (Fresh Clone)

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Edit backend/.env and frontend/.env with your DATABASE_URL and secrets

npm install
npm run db:migrate
npm run db:seed
npm run dev
```

- **Frontend:** `http://localhost:3000/login`
- **Backend:** `http://localhost:4000/api/health`

---

## Demo Credentials

All seeded accounts use the password **`Password@123`**:

| Role | Identifier | Notes |
|---|---|---|
| **Admin** | `admin@campus.test` | Full system administration, approvals, fees, reports, audit logs |
| **Instructor** | `instructor1@campus.test` | CS courses, attendance grid, grading, quizzes, announcements |
| **Student** | `student1@campus.test` or `CS24-001` | Enrolled courses, quiz runner, attendance, marksheet PDF, Razorpay fees |

---

## Environment Variables

### `backend/.env`

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string |
| `PORT` | Backend HTTP port (default `4000`) |
| `FRONTEND_URL` | Allowed CORS origin (default `http://localhost:3000`) |
| `AUTH_SECRET` | Secret for signing 15-minute access JWTs (min 16 chars; must match frontend) |
| `REFRESH_SECRET` | Secret for signing 7d/30d refresh JWTs (min 16 chars) |
| `RAZORPAY_KEY_ID` | Razorpay Test Mode Key ID (`rzp_test_...`) |
| `RAZORPAY_KEY_SECRET` | Razorpay Test Mode Key Secret |
| `RAZORPAY_WEBHOOK_SECRET` | Razorpay Webhook Secret for `x-razorpay-signature` verification |
| `RECAPTCHA_SECRET_KEY` | Optional Google reCAPTCHA v2 secret key (no-op when empty) |
| `SMTP_URL` | Optional SMTP connection string (logs emails to console when empty) |
| `UPLOAD_DIR` | Local storage directory for uploaded materials, submissions, and avatars |

### `frontend/.env`

| Variable | Description |
|---|---|
| `BACKEND_URL` | Backend base URL for Next.js `rewrites()` proxy (`http://localhost:4000`) |
| `AUTH_SECRET` | Same `AUTH_SECRET` as backend (used by `src/middleware.ts` with `jose`) |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | Razorpay Test Mode Key ID |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Optional Google reCAPTCHA v2 site key |

---

## Razorpay Test Mode & Local Webhooks

1. Sign in to the [Razorpay Dashboard](https://dashboard.razorpay.com/) and switch to **Test Mode**.
2. Generate API keys under **Account & Settings → API Keys** and copy `Key ID` and `Key Secret` into `.env`.
3. To test webhooks locally, expose port `4000` with `ngrok http 4000` or `cloudflared tunnel --url http://localhost:4000`, then register `<tunnel-url>/api/payments/webhook` in **Account & Settings → Webhooks** for `payment.captured` and `payment.failed`.
4. For test payment methods (test cards and UPI IDs), refer to Razorpay's official [Test Card Details documentation](https://razorpay.com/docs/payments/payments/test-card-details/).

## reCAPTCHA v2 Setup (Optional)

Create a reCAPTCHA v2 ("I'm not a robot" Checkbox) key pair in the Google reCAPTCHA Admin Console for `localhost`, then set `RECAPTCHA_SECRET_KEY` in `backend/.env` and `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` in `frontend/.env`.

## Font Note (Keylight `/login`)

The `/login` page references self-hosted Google Sans files at `frontend/public/assets/fonts/google-sans-{400,500,600,700}.woff2` with a clean system-ui fallback stack. TODO: place the four SIL OFL Google Sans `.woff2` files in `frontend/public/assets/fonts/` for offline pixel-exact rendering.

---

## Repository Structure

```
campus-portal/
├─ package.json            # npm workspaces root (shared, backend, frontend)
├─ docs/
│  ├─ DESIGN.md            # Design system tokens & rules
│  ├─ login-page.md        # Keylight sign-in specification
│  └─ architecture.md      # ER diagram, sequence diagrams, OOP overview
├─ shared/                 # @portal/shared: Zod schemas, enums, DTOs, pure calculators
├─ backend/                # @portal/backend: OOP Express 5 + Prisma API (:4000)
└─ frontend/               # @portal/frontend: Next.js 15 App Router UI (:3000)
```

## Scripts

- `npm run dev` — Start backend (`:4000`) and frontend (`:3000`) concurrently
- `npm run build` — Build all workspaces (`shared`, `backend`, `frontend`)
- `npm run typecheck` — TypeScript check across all workspaces
- `npm run lint` — ESLint across all workspaces
- `npm test` — Run Vitest + Supertest suites in `shared` and `backend`
- `npm run db:migrate` / `npm run db:seed` / `npm run db:reset` — Prisma database lifecycle
