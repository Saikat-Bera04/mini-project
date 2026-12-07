<div align="center">

<img src="frontend/public/logo.svg" alt="Campus Portal logo" width="96" height="96" />

# Campus Portal

**One place for a college's students, teachers and office.**
Attendance, marks, timetable, exams, holidays, fees and online payments, with each role doing only its own job.

![Next.js](https://img.shields.io/badge/Next.js-15-000000?logo=nextdotjs&logoColor=white)
![React](https://img.shields.io/badge/React-19-149eca?logo=react&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6-2d3748?logo=prisma&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Neon-4169e1?logo=postgresql&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06b6d4?logo=tailwindcss&logoColor=white)
![Razorpay](https://img.shields.io/badge/Payments-Razorpay-0c2451?logo=razorpay&logoColor=white)
![Gemini](https://img.shields.io/badge/AI-Gemini-8e75b2?logo=googlegemini&logoColor=white)

</div>

---

## Contents

1. [What it is](#what-it-is)
2. [Features by role](#features-by-role)
3. [Who does what](#who-does-what)
4. [User flows](#user-flows)
5. [Architecture](#architecture)
6. [Data flows](#data-flows)
7. [Data model](#data-model)
8. [Tech stack](#tech-stack)
9. [File structure](#file-structure)
10. [Getting started](#getting-started)
11. [Environment variables](#environment-variables)
12. [Scripts](#scripts)
13. [API overview](#api-overview)
14. [Security](#security)
15. [Deployment](#deployment)
16. [Conclusion](#conclusion)

---

## What it is

Campus Portal is a full-stack student portal and learning-management system built for the **CSE department, Semester 5 (Sections A, B and C)**. It replaces scattered spreadsheets, WhatsApp messages and paper notices with a single website where:

- **Students** see their attendance percentage, marks, class timetable, exam dates, holidays and fees, and pay fees online.
- **Teachers** take attendance, enter marks, share material and propose exam dates for the subjects they teach.
- **The admin (college office)** sets everything up, approves exam dates, creates fees and keeps the records.

The project is two independent apps, a **Next.js frontend** and an **Express API**, that share one **PostgreSQL** database through **Prisma**.

---

## Features by role

<table>
<tr>
<th width="33%">🎓 Student</th>
<th width="33%">🧑‍🏫 Teacher</th>
<th width="33%">🛡️ Admin</th>
</tr>
<tr valign="top">
<td>

- Log in with **roll number**
- Dashboard with today's classes and dues
- **Attendance** per subject, with a 75% line and "you can miss *n* more classes" guidance
- **Marks & grades** once released, with a marksheet PDF
- Weekly **timetable** for their lab group
- **Exam schedule** (approved exams only)
- **Holidays**: national, West Bengal, university
- **Fees**: pay online with Razorpay and download receipts
- Notice board and notifications
- Profile and password change

</td>
<td>

- Log in with **college email**
- Sees only the subjects they teach, including labs they co-teach
- **Take attendance** by clicking or with the P/A/L keyboard keys, or upload an Excel/CSV sheet. Messy sheets are read by **Gemini AI**
- **Assessments & marks**: enter, import from Excel and release to students
- Finalise course results and letter grades
- Materials, assignments and quizzes
- **Propose exam dates** for admin approval
- Announcements to their classes
- Attendance and grade reports

</td>
<td>

- Create **departments, sections, teachers, students and courses**
- Bulk-import students from CSV
- Approve new student registrations
- **Approve or reject exam dates** (approval publishes them to students)
- **Create fees** for all students, chosen sections or chosen roll numbers
- Record **cash, bank and cheque** payments with receipts
- Payments ledger and fee collection reports
- Timetable and holidays
- **View** attendance and marks (read-only)
- Announcements and the audit log

</td>
</tr>
</table>

---

## Who does what

Each job belongs to exactly one role. The API enforces this on the server (`RoleGuard`), so it holds even if someone calls the API directly. Hiding buttons in the interface is not the only protection.

| Area | Admin | Teacher | Student |
|---|:---:|:---:|:---:|
| Departments, sections, courses, users | ✅ create & manage | — | — |
| Attendance | 👁️ view | ✅ **take** | 👁️ own % |
| Assessments, marks, grades | 👁️ view | ✅ **enter & release** | 👁️ released only |
| Exam dates | ✅ **approve / reject** | ✅ **propose** | 👁️ approved only |
| Fees | ✅ **create**, record office payments | — | 💳 pay |
| Timetable & holidays | ✅ manage | 👁️ view | 👁️ view |
| Announcements | ✅ everyone | ✅ own classes | 👁️ read |

---

## User flows

### Signing in

The login page starts by asking **who you are**. Each role gets its own form with the right kind of ID.

```mermaid
flowchart LR
    A([Open /login]) --> B{Login as}
    B -->|Student| C[Roll number + password]
    B -->|Teacher| D[College email + password]
    B -->|Admin| E[Admin email + password]
    C & D & E --> F[POST /api/auth/login]
    F -->|valid| G[Secure cookies set]
    G --> H{Role in token}
    H -->|STUDENT| S[/student/]
    H -->|INSTRUCTOR| T[/instructor/]
    H -->|ADMIN| AD[/admin/]
    F -->|wrong password| X[Error shown, 5 tries per 15 min]
```

### Attendance: teacher records it, student sees it

```mermaid
sequenceDiagram
    actor T as Teacher
    participant UI as Attendance grid
    participant API as Express API
    participant DB as PostgreSQL
    actor S as Student

    T->>UI: Pick subject, date, group (A1/A2)
    UI->>API: GET /api/attendance/courses/:id/:date
    API->>DB: Roster + saved marks
    T->>UI: Mark P / A / L (keys or buttons)<br/>or upload Excel / CSV
    alt Clean sheet (rollNumber + status columns)
        API->>API: Read columns directly
    else Any other layout
        API->>API: Gemini AI matches rows to roll numbers
    end
    UI->>API: PUT attendance
    API->>DB: Upsert records + audit log
    S->>API: GET /api/attendance/me
    API-->>S: % per subject, 75% guidance
```

### Exam dates: teacher proposes, admin approves, students see

```mermaid
stateDiagram-v2
    [*] --> PENDING: Teacher proposes date, time, room
    PENDING --> APPROVED: Admin approves
    PENDING --> REJECTED: Admin rejects (reason required)
    PENDING --> [*]: Teacher withdraws
    REJECTED --> [*]: Teacher removes and proposes again
    APPROVED --> [*]: Only admin can cancel
    note right of APPROVED
        Published to the section's students
        and everyone is notified
    end note
```

Along the way, the system checks that exams are not in the past and that two exams for the same subject do not overlap. It also notifies admins about new proposals, teachers about decisions, and students about newly published exams.

### Marks: teacher enters, student sees after release

```mermaid
flowchart LR
    A[Teacher creates assessment<br/>Internal / Mid-term / Final] --> B[Enter marks or import Excel]
    B --> C{Release?}
    C -->|not yet| D[Hidden from students]
    C -->|Release marks| E[Visible on student Grades page]
    E --> F[Finalize results → % + letter grade]
    F --> G[Student downloads marksheet PDF]
```

### Fees: admin creates, student pays

```mermaid
flowchart TD
    A[Admin: New payment] --> B[Name, type, amount, due date,<br/>optional late fine per day + cap]
    B --> C{Who pays?}
    C -->|All students| D[Invoices issued]
    C -->|Selected sections| D
    C -->|Specific roll numbers| D
    D --> E[Student sees it under Fees]
    E --> F{How paid?}
    F -->|Online| G[Razorpay Checkout]
    G --> H[Signature verified + webhook backup]
    F -->|At the office| I[Admin: Record payment<br/>cash / bank / cheque / DD / UPI]
    H & I --> J[Invoice PAID, receipt number issued]
    J --> K[Receipt PDF for student & admin]
```

---

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI[Next.js 15 app<br/>React 19 + React Query]
    end
    subgraph Frontend["Frontend server (Vercel / Node)"]
        MW[middleware.ts<br/>JWT role check]
        RW[/api/* rewrite proxy/]
    end
    subgraph Backend["Backend (Express 5)"]
        direction TB
        SEC[helmet · CORS · CSRF · rate limits]
        R[Routers + RoleGuard + zod validation]
        C[Controllers]
        SV[Services<br/>business rules · audit · events]
        RP[Repositories]
        SEC --> R --> C --> SV --> RP
    end
    DB[(PostgreSQL on Neon)]
    RZ[Razorpay]
    GM[Google Gemini]
    UI -->|same-origin /api| RW --> SEC
    UI -.page request.-> MW
    RP -->|Prisma + Neon adapter| DB
    SV --> RZ
    SV --> GM
    RZ -.webhook.-> SEC
```

**Why it is built this way**

- **Same-origin API.** The browser only ever talks to the frontend's own domain. Next.js forwards `/api/*` to the Express server. Cookies stay first-party and no CORS problems reach users.
- **Layered backend.** Every module follows the same pattern: `routes → controller → service → repository`. Routes decide *who* may call; services decide *what is allowed*; repositories are the only code that touches Prisma. A single `container.ts` wires everything together (dependency injection without a framework).
- **Events for side effects.** Services emit domain events (`ExamApproved`, `FeeInvoiceIssued`, `PaymentCaptured`, and others). The notification service listens and creates in-app notifications, so features don't depend on each other.
- **Two guards for routes.** The Next.js middleware redirects users away from other roles' pages, and the API's `RoleGuard` + `OwnershipGuard` reject anything a role or teacher isn't allowed to do.

---

## Data flows

### A request, end to end

```mermaid
sequenceDiagram
    participant B as Browser
    participant N as Next.js
    participant E as Express
    participant P as Prisma
    participant D as PostgreSQL

    B->>N: fetch('/api/attendance/me')<br/>cookies: access_token, csrf
    N->>E: proxied (rewrite)
    E->>E: helmet → CORS → cookie-parser → CSRF check
    E->>E: AuthMiddleware: verify JWT → req.user
    E->>E: RoleGuard: role allowed?
    E->>E: ValidationMiddleware: zod parse body/query
    E->>P: Service → Repository query
    P->>D: SQL over Neon WebSocket pool
    D-->>P: rows
    P-->>E: typed objects
    E->>E: Mapper → DTO (shared types)
    E-->>N: { data: … } or { error: { code, message } }
    N-->>B: JSON → React Query cache → UI
```

### Login and session refresh

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as Auth API
    participant D as DB

    B->>A: GET /api/auth/csrf
    A-->>B: csrf cookie + token
    B->>A: POST /api/auth/login (identifier, password, x-csrf-token)
    A->>D: find user by email OR roll number
    A->>A: bcrypt compare (cost 12)
    A->>D: store hashed refresh token
    A-->>B: access_token (15 min) + refresh_token (7 days, or 30 with "Remember me")
    Note over B,A: Later, when the access token expires…
    B->>A: POST /api/auth/refresh
    A->>D: rotate refresh token
    A-->>B: new pair of cookies
```

### Online payment

```mermaid
sequenceDiagram
    actor S as Student
    participant UI as Fees page
    participant API as Payments API
    participant RZ as Razorpay
    participant DB as DB

    S->>UI: Pay ₹ amount
    UI->>API: POST /api/payments/orders { invoiceId }
    API->>API: Add late fine (per day, capped)
    API->>RZ: create order
    API->>DB: Payment CREATED
    API-->>UI: orderId + key
    UI->>RZ: Razorpay Checkout
    RZ-->>UI: payment id + signature
    UI->>API: POST /api/payments/verify
    API->>API: HMAC-SHA256 signature check
    API->>DB: one transaction: Payment CAPTURED,<br/>receipt no. RCPT-YYYY-NNNNNN, Invoice PAID, audit
    RZ-->>API: webhook payment.captured (backup, idempotent)
    API-->>S: Notification + receipt PDF
```

---

## Data model

29 tables. The core relationships:

```mermaid
erDiagram
    Department ||--o{ Section : has
    Department ||--o{ User : has
    Department ||--o{ Course : offers
    Section ||--o{ StudentProfile : "groups (A1, A2…)"
    Section ||--o{ TimetableSlot : schedules
    User ||--o| StudentProfile : "student details"
    User ||--o{ Course : "leads (instructor)"
    User }o--o{ Course : "co-teaches (labs)"
    Course ||--o{ Enrollment : has
    User ||--o{ Enrollment : "enrolled in"
    Course ||--o{ Attendance : records
    Course ||--o{ Assessment : has
    Assessment ||--o{ Grade : produces
    Course ||--o{ CourseResult : finalizes
    Course ||--o{ ExamSchedule : "exam dates"
    Course ||--o{ Material : shares
    Course ||--o{ Assignment : sets
    Assignment ||--o{ Submission : receives
    Course ||--o{ Quiz : runs
    FeeStructure ||--o{ FeeInvoice : issues
    User ||--o{ FeeInvoice : owes
    FeeInvoice ||--o{ Payment : "paid by"
    User ||--o{ Notification : receives
    User ||--o{ AuditLog : "acts in"
```

| Group | Tables |
|---|---|
| People & structure | `User`, `StudentProfile`, `Department`, `Section` |
| Teaching | `Course`, `Enrollment`, `TimetableSlot`, `Material`, `Assignment`, `Submission`, `Quiz`, `Question`, `QuizAttempt` |
| Records | `Attendance`, `Assessment`, `Grade`, `CourseResult`, `ExamSchedule` |
| Money | `FeeStructure`, `FeeInvoice`, `Payment`, `ReceiptCounter`, `WebhookEvent` |
| Platform | `Notification`, `Announcement`, `Holiday`, `AuditLog`, `RefreshToken`, `PasswordResetToken` |

**Section model.** `A1` and `A2` are the two lab groups of Section A. Theory classes are shared, and labs are split by group. Each subject exists once per section, with codes such as `PCC-CS502-5A`.

---

## Tech stack

| Layer | Technology | Used for |
|---|---|---|
| Frontend framework | **Next.js 15** (App Router), **React 19** | Pages, routing, role-based redirects |
| Server state | **TanStack React Query 5** | Fetching, caching, mutations |
| Styling | **Tailwind CSS 4**, local Inter & JetBrains Mono fonts | Design system, light/dark themes |
| UI bits | lucide-react icons, sonner toasts, Recharts | Icons, feedback, charts |
| Forms & validation | react-hook-form, **zod** (shared with backend) | Same rules on both sides |
| Backend | **Express 5**, TypeScript | REST API |
| Database | **PostgreSQL** on **Neon**, **Prisma 6** + `@prisma/adapter-neon` | Schema, migrations, queries |
| Auth | JWT (`jsonwebtoken` / `jose`), bcrypt, CSRF tokens | Sessions & security |
| Payments | **Razorpay** | Online fee payment, webhooks |
| AI | **Google Gemini** (REST) | Reading messy attendance sheets |
| Files | multer, `xlsx`, `file-type`, PDFKit | Uploads, Excel/CSV import, receipts & marksheets |
| Ops | pino logs, helmet, express-rate-limit, nodemailer | Logging, hardening, email |
| Testing | Vitest, Supertest | Guards and payment tests |

### Tech flow

```mermaid
flowchart TB
    subgraph Shared["shared/ (copied into both apps)"]
        EN[enums] --- TY[DTO types] --- SC[zod schemas] --- CA[calculators<br/>late fine · receipt no.]
    end
    subgraph FE[frontend]
        PG[app/ pages] --> FT[features/ grids & forms]
        FT --> AC[lib/api/ApiClient<br/>CSRF + refresh retry]
    end
    subgraph BE[backend]
        RT[modules/*/routes] --> CT[controllers] --> SVC[services] --> REP[repositories] --> PR[(Prisma)]
        SVC --> INF[infrastructure/<br/>payments · ai · pdf · mail · storage]
    end
    Shared -. "@/shared" .-> FE
    Shared -. "../../shared" .-> BE
    AC -- "/api/*" --> RT
```

The frontend and backend use **the same zod schemas and DTO types** (`shared/`). A field renamed in one place shows up as a type error in the other.

---

## File structure

```text
mini-project/
├── backend/                         Express API
│   ├── prisma/
│   │   ├── schema.prisma            29 models, enums
│   │   ├── migrations/              versioned SQL migrations
│   │   ├── seed.ts                  base data (admin, departments…)
│   │   ├── seed-cse5.ts             CSE Sem-5 routine, teachers, courses, 2027 holidays
│   │   └── import-students.ts       CSV → students (idempotent)
│   └── src/
│       ├── server.ts                entry point
│       ├── app.ts                   middleware chain + route mounting
│       ├── container.ts             dependency wiring
│       ├── config/Env.ts            typed environment
│       ├── core/                    BaseService, BaseRepository, errors, pagination,
│       │                            courseAccess (taughtBy helper), http base classes
│       ├── middleware/              Auth, RoleGuard, OwnershipGuard, CSRF,
│       │                            Validation, RateLimiter, ErrorHandler
│       ├── infrastructure/
│       │   ├── ai/                  GeminiClient
│       │   ├── payments/            RazorpayGateway
│       │   ├── pdf/                 receipts & marksheets
│       │   ├── files/               spreadsheet parser, upload validation
│       │   ├── security/            bcrypt, JWT
│       │   ├── mail/ storage/ audit/ logger/ captcha/ csv/ database/
│       ├── modules/                 one folder per feature:
│       │   ├── auth users departments sections courses enrollments
│       │   ├── attendance grades exams timetable holidays
│       │   ├── materials assignments submissions quizzes files
│       │   ├── fees payments reports dashboard
│       │   └── announcements notifications profiles
│       │       └── <module>.routes · .controller · .service · .repository · .mapper
│       ├── shared/                  enums · types · zod schemas · calculators
│       └── __tests__/               guards & Razorpay tests
│
├── frontend/                        Next.js app
│   ├── public/                      logo.svg, campus photo
│   └── src/
│       ├── middleware.ts            role-based page protection
│       ├── app/
│       │   ├── (auth)/              login (role picker), register, forgot/reset password
│       │   └── (dashboard)/
│       │       ├── admin/           users, approvals, departments, sections, courses,
│       │       │                    enrollments, attendance*, marks*, timetable, holidays,
│       │       │                    exams (approvals), fees, payments, announcements,
│       │       │                    reports, audit          (* read-only)
│       │       ├── instructor/      courses (attendance · gradebook · materials…),
│       │       │                    timetable, exams, holidays, announcements, reports
│       │       ├── student/         attendance, grades, fees, timetable, exams,
│       │       │                    holidays, courses, catalog, notices, profile
│       │       └── settings/password
│       ├── components/              AppShell (nav), BrandLogo, primitives, providers
│       ├── features/                AttendanceGrid, GradebookGrid, HolidayList,
│       │                            SectionCoursePicker, PayButton, ReportsView…
│       ├── lib/api/ApiClient.ts     fetch wrapper (CSRF, token refresh)
│       └── shared/                  same shared code as the backend
│
├── docs/                            design notes & architecture
└── package.json                     convenience scripts for both apps
```

---

## Getting started

### Requirements

- **Node.js 20+** and npm
- A **PostgreSQL** database: a free [Neon](https://neon.tech) project works, as does local Postgres
- Optional: Razorpay **test** keys, a Gemini API key

### 1. Install

```bash
git clone <your-repo-url> campus-portal
cd campus-portal
npm run install:all          # installs backend/ and frontend/ (backend runs prisma generate)
```

### 2. Configure

```bash
cp backend/.env.example  backend/.env
cp frontend/.env.example frontend/.env
```

Fill in `DATABASE_URL`, and use **the same `AUTH_SECRET` in both files**. See [Environment variables](#environment-variables).

### 3. Database

```bash
cd backend
npx prisma migrate deploy                                   # create tables
npm run db:seed                                             # admin + base data
npm run db:import-students -- "path/to/CSE_3A.csv" 2024     # repeat per section file
npm run db:seed-cse5                                        # routine, teachers, courses, holidays
```

All import and seed scripts are safe to run again. They update existing records instead of duplicating them.

### 4. Run

```bash
npm run dev        # from the repo root: API on :4000 and web on :3000 together
```

Or separately: `npm --prefix backend run dev` and `npm --prefix frontend run dev`.

Open **http://localhost:3000** and choose *Login as Student / Teacher / Admin*.

### Login formats

| Role | Login ID | Where it comes from |
|---|---|---|
| Student | University roll number, e.g. `13000124039` | `db:import-students` |
| Teacher | `<initials>cse@tmsl.com`, e.g. `pdcse@tmsl.com` | `db:seed-cse5` (one account per teacher, across all sections) |
| Admin | admin email | `db:seed` |

> **Change default passwords before going live.** The seed scripts set predictable starting passwords for every account (see the scripts for the patterns). Anyone who knows the pattern could sign in. Users can change their password under **Settings → Password**.

---

## Environment variables

**`backend/.env`**

| Variable | Required | Description |
|---|:---:|---|
| `DATABASE_URL` | ✅ | PostgreSQL connection string (Neon pooled URL works) |
| `PORT` | | API port, default `4000` |
| `FRONTEND_URL` | ✅ | Allowed CORS origin, e.g. `http://localhost:3000` |
| `AUTH_SECRET` | ✅ | JWT signing secret, at least 32 characters. **Must match the frontend** |
| `REFRESH_SECRET` | ✅ | Refresh-token secret, at least 32 characters |
| `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET` | for payments | Razorpay API keys (test mode while developing) |
| `RAZORPAY_WEBHOOK_SECRET` | for payments | Webhook signature secret |
| `GEMINI_API_KEY` / `GEMINI_MODEL` | optional | Enables AI reading of messy attendance sheets (default model `gemini-2.5-flash`) |
| `RECAPTCHA_SECRET_KEY` | optional | Turns on reCAPTCHA at login |
| `SMTP_URL` | optional | Sends real emails (password reset); otherwise printed to the console |
| `UPLOAD_DIR` | | Where uploaded files are stored, default `./uploads` |

**`frontend/.env`**

| Variable | Required | Description |
|---|:---:|---|
| `BACKEND_URL` | ✅ | Where `/api/*` is forwarded, e.g. `http://localhost:4000` |
| `AUTH_SECRET` | ✅ | Same value as the backend, used to check the role on page loads |
| `NEXT_PUBLIC_RAZORPAY_KEY_ID` | for payments | Public Razorpay key for Checkout |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | optional | reCAPTCHA site key |

---

## Scripts

| Where | Command | What it does |
|---|---|---|
| root | `npm run dev` | Runs backend and frontend together |
| root | `npm run build` / `lint` / `typecheck` / `test` | Runs the same command for both apps |
| backend | `npm run dev` | API with hot reload (tsx watch) |
| backend | `npm run db:migrate` | Create/apply a migration while developing |
| backend | `npm run db:seed` | Base seed (admin, departments) |
| backend | `npm run db:seed-cse5` | CSE Sem-5 routine, teachers, courses, enrollments, timetable, 2027 holidays |
| backend | `npm run db:import-students -- <csv> <batchYear>` | Import or update students from a CSV |
| backend | `npm test` | Vitest suite |
| frontend | `npm run dev` / `build` / `start` | Next.js on port 3000 |

---

## API overview

All endpoints live under `/api`, return `{ "data": … }` on success and `{ "error": { "code", "message" } }` on failure, and need a valid session unless noted.

| Prefix | Highlights |
|---|---|
| `/auth` | `csrf`, `login` (email or roll number), `me`, `refresh`, `logout`, `register`, `forgot-password`, `reset-password`, `change-password` |
| `/users`, `/departments`, `/sections`, `/courses`, `/enrollments` | Admin setup; CSV import of users |
| `/attendance` | `me` (student); `courses/:id/:date` GET (teacher/admin), PUT & `/import` (**teacher**) |
| `/grades` | `me`, `me/marksheet.pdf`; assessments, marks, import, release, finalize (**teacher**) |
| `/exams` | list (filtered by role); POST propose (**teacher**); `:id/approve` and `:id/reject` (**admin**) |
| `/fees` | structures (create · issue · delete), invoices (filter · cancel · reopen), `invoices/me` |
| `/payments` | `orders`, `verify` (student), `offline/:invoiceId` (admin), `webhook` (Razorpay), `:id/receipt.pdf` |
| `/timetable`, `/holidays` | Read for everyone, manage as admin |
| `/materials`, `/assignments`, `/submissions`, `/quizzes`, `/files` | Course content |
| `/announcements`, `/notifications` | Notices and the bell menu |
| `/reports`, `/dashboard`, `/profiles` | Role dashboards and CSV/PDF reports |
| `/health` | Public health check |

---

## Security

- **Passwords** hashed with bcrypt (cost 12). Never logged or returned.
- **Sessions** use short-lived access tokens (15 min) and rotating refresh tokens, stored as **httpOnly cookies**. Refresh tokens are hashed in the database.
- **CSRF**: double-submit token on every state-changing request.
- **Rate limits**: login 5 per 15 min, registration 5 per hour, password reset 3 per hour.
- **Authorisation on the server**: `RoleGuard` for role rules, `OwnershipGuard` so a teacher can only touch subjects they lead or co-teach.
- **Validation**: every body and query is parsed with zod before it reaches a service.
- **Payments**: Razorpay signatures verified with timing-safe HMAC comparison. Webhooks are de-duplicated. Marking an invoice paid happens in a single database transaction.
- **Uploads**: type is detected from the file's bytes, not its name, and size is limited.
- **Audit log**: user and course changes, attendance saves, marks, fee and payment changes and exam decisions record who did what, when and from which IP.
- **Headers**: helmet defaults; CORS limited to the frontend origin.

---

## Deployment

The two apps deploy separately.

| Part | Suggested host | Notes |
|---|---|---|
| Database | **Neon** | Use the pooled connection string |
| Backend | Render / Railway / Fly.io / any Node host | `npm install && npm run build`, start with `npm start`; run `npx prisma migrate deploy` on each release; set all backend env vars |
| Frontend | **Vercel** (root directory `frontend`) | Set `BACKEND_URL` to the deployed API URL and the same `AUTH_SECRET` |
| Razorpay | Dashboard → Webhooks | Point to `https://<frontend-domain>/api/payments/webhook` with event `payment.captured` |

---

## Conclusion

Campus Portal turns a college's daily paperwork into one consistent system:

- **Each role has its own clear job.** Teachers own attendance, marks and exam proposals. The office owns setup, exam approval and fees. Students get a clear, read-only view of everything about them.
- **Rules live on the server**, not just in the interface, so they still hold when someone calls the API directly.
- **It fits how the college already works**: real section and lab-group routines, roll-number logins, Excel attendance registers (read by AI when they are messy), office cash payments next to online ones, and the official holiday calendar.
- **It is built to grow.** Every feature is a self-contained module with the same layers. Shared types and schemas keep the two apps in step. Adding another department or semester is a matter of data, not code.

Possible next steps: other departments and semesters, SMS/WhatsApp alerts, a mobile app on the same API, timetable-aware exam clash checks across subjects, and analytics on attendance trends.

<div align="center">

Made with care for the CSE department · © 2026 Campus Portal

</div>
