# Build prompt: Campus Portal (College Student Portal / LMS)

> **Before you paste this into Antigravity:** create an empty project folder and put these two files in `docs/`:
> - `docs/DESIGN.md`: the design system (Figma-style tokens)
> - `docs/login-page.md`: the Keylight sign-in page spec and source (encoding repaired)
>
> Then paste everything below the line as your first message.

---

You are building a complete, production-quality **College Student Portal / Learning Management System** as a **monorepo with a separate frontend and backend**. Read this whole prompt, `docs/DESIGN.md` and `docs/login-page.md` before writing any code. Then work through the **milestones in section 15** in order. At the end of each milestone, run, type-check and fix the code before moving on.

If two instructions conflict, follow this order:
1. This prompt
2. `docs/login-page.md`, for the `/login` page only
3. `docs/DESIGN.md`, for every other screen

---

## 1. Hard constraints

- **Frontend:** Next.js 15 (App Router) + TypeScript (strict).
- **Backend:** a separate **Node.js + Express 5 + TypeScript** server. It must be **object-oriented**: classes, interfaces, dependency injection through constructors, and one composition root. No business logic in route files.
- **Database:** PostgreSQL with Prisma ORM. It lives in the backend only.
- **No Docker anywhere.** The database is a locally installed Postgres (`brew install postgresql@16`) or a free hosted one (Neon or Supabase), reached through `DATABASE_URL`.
- **Payments:** Razorpay **test mode only**.
- **The frontend never touches the database.** All data goes through the backend REST API.
- **Original design.** Do not copy any real college portal's branding or assets.
- **Never trust the client.** Every route checks authentication, role and ownership on the server. A student can only ever read their own data.

## 2. Repository layout (npm workspaces)

```
campus-portal/
├─ package.json                # workspaces: ["frontend","backend","shared"]; root scripts
├─ docs/
│  ├─ DESIGN.md                # given
│  ├─ login-page.md            # given
│  └─ architecture.md          # you write (ER diagram + flows)
├─ shared/                     # @portal/shared: Zod schemas, enums, DTO types, pure calc helpers
│  └─ src/{schemas,enums,types,calc}/
├─ backend/                    # @portal/backend: Express 5 + Prisma, OOP
│  ├─ prisma/{schema.prisma,seed.ts,migrations/}
│  ├─ uploads/                 # gitignored; local file storage
│  └─ src/ (see §4)
└─ frontend/                   # @portal/frontend: Next.js 15
   └─ src/ (see §9)
```

Root scripts:
- `dev`: runs both apps with `concurrently`. The backend runs on **:4000**, the frontend on **:3000**.
- `build`, `lint`, `test`, `typecheck`: run in every workspace.
- `db:migrate`, `db:seed`, `db:reset`: forwarded to the backend.

Both apps import `@portal/shared`, so the same Zod schemas validate forms in the browser and requests on the server.

## 3. Tech stack

| Concern | Choice |
|---|---|
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS v4, shadcn/ui (re-themed, see §10), lucide-react, Recharts, TanStack Query v5, react-hook-form + `@hookform/resolvers/zod`, sonner (toasts), next-themes |
| Backend | Node 20+, Express 5, TypeScript, Prisma, Zod, bcrypt, jsonwebtoken, cookie-parser, helmet, cors, express-rate-limit, multer + `file-type` (magic-byte checks), pdfkit, razorpay SDK, nodemailer (console transport in dev), pino logger |
| Tests | Vitest (backend + shared), Supertest (HTTP guard tests) |
| Lint | ESLint + Prettier in every workspace |

**Auth note:** the original plan named Auth.js. Auth.js does not fit an Express backend that is separate from Next.js, so the **backend issues and owns sessions** (§6). Keep the same guarantees: bcrypt, JWT sessions, role in the session, CSRF protection and httpOnly cookies.

## 4. Backend architecture (OOP)

```
backend/src/
├─ server.ts                     # bootstraps: new App(container).listen()
├─ app.ts                        # class App: builds the Express app, mounts middleware + module routers
├─ container.ts                  # composition root: instantiates every class once and wires dependencies
├─ config/Env.ts                 # class Env: Zod-validated process.env; app fails fast on bad config
├─ core/
│  ├─ http/BaseController.ts     # abstract: ok(), created(), noContent(), paginated(); wraps async handlers
│  ├─ http/BaseRouter.ts         # abstract: register(router) with typed route helpers
│  ├─ errors/                    # AppError + NotFoundError, ValidationError, UnauthorizedError,
│  │                             #   ForbiddenError, ConflictError, RateLimitError, PaymentError
│  ├─ BaseRepository.ts          # generic Prisma helpers: pagination, sorting, soft-delete filter
│  ├─ BaseService.ts             # shared access to AuditLogger, NotificationService, the clock
│  ├─ Pagination.ts              # value object: page, pageSize, sort, search → Prisma args
│  └─ Clock.ts                   # injectable "now" so deadline/timer logic is testable
├─ middleware/
│  ├─ AuthMiddleware.ts          # class: authenticate() verifies access cookie → req.user
│  ├─ RoleGuard.ts               # class: allow(...roles)
│  ├─ OwnershipGuard.ts          # class: student-owns-resource / instructor-teaches-course checks
│  ├─ CsrfMiddleware.ts          # double-submit token on POST/PUT/PATCH/DELETE
│  ├─ ValidationMiddleware.ts    # validate({ body, query, params }) using shared Zod schemas
│  ├─ RateLimiterFactory.ts      # login, forgot-password, register and upload limiters
│  └─ ErrorHandler.ts            # maps AppError → { error: { code, message, details } }; hides internals
├─ infrastructure/
│  ├─ database/PrismaProvider.ts
│  ├─ storage/IStorageProvider.ts      # interface: save, read (stream), delete, exists
│  ├─ storage/LocalStorageProvider.ts  # writes to /uploads; S3StorageProvider can be dropped in later
│  ├─ payments/IPaymentGateway.ts      # createOrder, verifyPaymentSignature, verifyWebhookSignature
│  ├─ payments/RazorpayGateway.ts
│  ├─ pdf/PdfService.ts                # marksheet, receipt and report renderers (pdfkit)
│  ├─ csv/CsvWriter.ts
│  ├─ mail/IMailer.ts + ConsoleMailer.ts + SmtpMailer.ts
│  ├─ captcha/RecaptchaVerifier.ts     # no-op when keys are absent
│  ├─ security/PasswordHasher.ts       # bcrypt, cost 12
│  ├─ security/TokenService.ts         # sign/verify access + refresh JWTs; hash refresh tokens
│  └─ audit/AuditLogger.ts
└─ modules/                       # one folder per domain, same five-file pattern each:
   ├─ auth/        users/        departments/   sections/      courses/
   ├─ enrollments/ materials/    assignments/   submissions/   quizzes/
   ├─ attendance/  grades/       notifications/ announcements/ fees/
   ├─ payments/    timetable/    exams/         reports/       dashboard/
   └─ profiles/
      ├─ X.routes.ts        # class XRouter extends BaseRouter: only path + middleware + controller method
      ├─ X.controller.ts    # class XController extends BaseController: parses req, calls the service, shapes the response
      ├─ X.service.ts       # class XService extends BaseService: ALL business rules + authorization decisions
      ├─ X.repository.ts    # class XRepository extends BaseRepository: ALL Prisma calls for this module
      └─ X.mapper.ts        # entity → DTO (never return password hashes or other users' data)
```

Rules:
- Controllers never import Prisma. Services never touch `req` or `res`. Repositories hold no business rules.
- Put domain calculations in **pure classes** so they can be unit-tested:
  - `AttendanceCalculator`
  - `GradingPolicy` (weights, letter grades)
  - `GpaCalculator` (SGPA/CGPA)
  - `LateSubmissionPolicy`
  - `QuizTimer`
  - `FeeCalculator` (late fine)
  - `ReceiptNumberGenerator`
- Use the **strategy pattern** for storage, mailer, payment gateway and captcha (behind an interface, swapped in `container.ts`).
- Use the **observer pattern** for notifications: services emit domain events and `NotificationService` subscribes. Examples: `MaterialPublished`, `AssignmentCreated`, `GradeReleased`, `QuizOpened`, `FeeInvoiceIssued`, `AnnouncementPosted`.
- Every API response follows one shape: `{ data }`, or `{ data, meta: { page, pageSize, total } }` for lists, or `{ error }`.
- Money is always an **integer in paise**. Dates are stored in UTC; the frontend displays them in `Asia/Kolkata`.

## 5. Data model (Prisma)

Each model has `id String @id @default(cuid())`, `createdAt` and `updatedAt`. Add indexes on every foreign key and on the fields used in filters.

- **User**: name, email (unique), passwordHash, role (`ADMIN|INSTRUCTOR|STUDENT`), status (`PENDING|ACTIVE|SUSPENDED`), departmentId?, lastLoginAt?
- **StudentProfile** (1:1 User): rollNumber (unique, "Student ID"), sectionId, semester, batchYear, photoKey?, phone, dob?, address, guardianName, guardianPhone, guardianRelation. These fields are **admin-only**: rollNumber, section, semester, batchYear. The student can edit the rest.
- **Department**: name, code (unique)
- **Section**: name, departmentId, semester, academicYear; unique(departmentId, name, academicYear)
- **Course**: code (unique), name, description, credits, semester, academicYear, departmentId, instructorId, isOpenForEnrollment, capacity?, startDate, endDate, gradingWeights Json (assignments/quizzes/internal/final; must total 100)
- **Enrollment**: studentId, courseId, status (`ACTIVE|DROPPED`); **unique(studentId, courseId)**
- **Material**: courseId, title, description, kind (`FILE|LINK`), fileKey?, fileName?, mimeType?, sizeBytes?, url?, uploadedById
- **Assignment**: courseId, title, description, dueAt, maxMarks, attachmentKey?, latePolicy (`BLOCK|ALLOW_FLAGGED`), published
- **Submission**: assignmentId, studentId, fileKey, fileName, submittedAt, isLate, marks?, feedback?, gradedAt?, gradedById?; **unique(assignmentId, studentId)** (a resubmission before the deadline replaces the file)
- **Quiz**: courseId, title, instructions, timeLimitMinutes, opensAt, closesAt, totalMarks, published, shuffleQuestions
- **Question**: quizId, text, options String[], correctIndex, marks, order
- **QuizAttempt**: quizId, studentId, startedAt, deadlineAt, submittedAt?, answers Json, score?, status (`IN_PROGRESS|SUBMITTED|AUTO_SUBMITTED`); **unique(quizId, studentId)** (one attempt)
- **Attendance**: courseId, studentId, date (Date only), status (`PRESENT|ABSENT|LATE`), markedById; **unique(studentId, courseId, date)**
- **Assessment**: courseId, title, type (`INTERNAL|MIDTERM|FINAL`), maxMarks, heldOn
- **Grade**: studentId, courseId, sourceType (`ASSIGNMENT|QUIZ|ASSESSMENT`), sourceId, marks, maxMarks, released; unique(studentId, sourceType, sourceId)
- **CourseResult**: studentId, courseId, totalPercent, letter, gradePoint, credits, semester, finalizedAt?; unique(studentId, courseId). This is the computed snapshot behind SGPA/CGPA.
- **Notification**: userId, type, title, body, link?, readAt?; index(userId, readAt)
- **Announcement**: authorId, title, body, audience (`ALL|DEPARTMENT|COURSE`), departmentId?, courseId?, pinned, publishedAt
- **FeeStructure**: name, category (`SEMESTER|EXAM|HOSTEL|LIBRARY|OTHER`), amountPaise, departmentId?, semester?, academicYear, dueDate, lateFinePaisePerDay?, lateFineCapPaise?
- **FeeInvoice**: studentId, feeStructureId, amountPaise, status (`DUE|PAID|OVERDUE|CANCELLED`), dueDate, paidAt?; unique(studentId, feeStructureId)
- **Payment**: invoiceId, razorpayOrderId (unique), razorpayPaymentId (unique, nullable), amountPaise, status (`CREATED|CAPTURED|FAILED`), method?, receiptNumber (unique, nullable), verifiedVia (`CHECKOUT|WEBHOOK`)
- **WebhookEvent**: provider, eventId (unique), type, payload Json, processedAt. This is what makes the webhook idempotent.
- **TimetableSlot**: sectionId, courseId, dayOfWeek (1–6), startTime, endTime, room; unique(sectionId, dayOfWeek, startTime)
- **ExamSchedule**: courseId, type, date, startTime, endTime, room
- **PasswordResetToken**: userId, tokenHash (unique), expiresAt, usedAt?
- **RefreshToken**: userId, tokenHash (unique), expiresAt, revokedAt?, userAgent?, ip?
- **AuditLog**: actorId, action, entity, entityId, before Json?, after Json?, ip?, createdAt. Write one for every admin action, every grade change and every payment state change.

## 6. Authentication & security

- **Login:** `POST /api/auth/login` accepts `{ identifier, password, remember, captchaToken? }`.
  - `identifier` is an email **or** a Student ID (rollNumber). Resolve it with an OR lookup.
  - If any part fails, return one generic `INVALID_CREDENTIALS` message. Never reveal whether the account exists.
  - `PENDING` accounts get "awaiting admin approval". `SUSPENDED` accounts get "account suspended".
- **Tokens:**
  - The access JWT lasts 15 min and carries `sub`, `role`, `name` and `departmentId`.
  - The refresh JWT lasts 7 days, or 30 days with "Remember me". It is **rotated on every refresh**, and only its hash is stored in `RefreshToken`. If a revoked token is reused, revoke all of that user's tokens.
  - Both live in **httpOnly, Secure (in prod), SameSite=Lax cookies**.
- **Same-origin by design:** Next.js `rewrites()` proxies `/api/:path*` → `http://localhost:4000/api/:path*`. The browser only ever talks to :3000, so cookies stay first-party. CORS on the backend allows only `FRONTEND_URL`.
- **CSRF:** a double-submit token. `GET /api/auth/csrf` sets a readable `csrf_token` cookie. The frontend ApiClient sends it back as the `x-csrf-token` header on mutations, and `CsrfMiddleware` compares the two.
- **Other auth routes:**
  - `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`
  - `POST /api/auth/forgot-password`: always returns 200. It creates a 30-min single-use token (only the hash is stored) and emails the link. In dev, the ConsoleMailer logs the link.
  - `POST /api/auth/reset-password`
  - `POST /api/auth/change-password` (requires the current password, then revokes the other sessions)
  - `POST /api/auth/register`: student self-registration that creates a `PENDING` user. An admin approves or rejects it.
- **Rate limits:**
  - login: 5 per 15 min per IP+identifier
  - forgot-password: 3 per hour
  - register: 5 per hour
  - uploads: 30 per hour per user
- **reCAPTCHA v2:** enabled only when both keys exist, and verified server-side by `RecaptchaVerifier` on login (and on register).
- **Hardening:**
  - helmet
  - JSON body limit 1 MB
  - Zod validation on every body, query and param
  - Prisma only (no raw SQL with string concatenation)
  - escape any user text that goes into a PDF
  - pino logs with passwords, tokens and signatures redacted
- **Frontend middleware (`frontend/src/middleware.ts`):** verifies the access cookie with `jose` (shared `AUTH_SECRET`) and redirects by role, so a student hitting `/admin/*` goes to `/student`. This is **convenience only**. The backend re-checks everything.

## 7. API surface

All routes are prefixed with `/api`. List endpoints accept `?page&pageSize&sort&search` plus filters.

- **users** (ADMIN):
  - CRUD
  - bulk CSV import
  - approve/reject pending registrations
  - reset a user's password
  - suspend
- **departments, sections** (ADMIN): CRUD
- **courses:**
  - ADMIN does full CRUD.
  - An INSTRUCTOR can create courses and edit the ones they teach.
  - A STUDENT sees the catalog (`isOpenForEnrollment`) and their enrolled courses.
- **enrollments:**
  - A STUDENT enrolls or drops. Errors: `COURSE_UNAVAILABLE`, `ALREADY_ENROLLED`, `COURSE_FULL`.
  - ADMIN bulk-enrolls a whole section into a course in one transaction, skipping students already enrolled and reporting the count.
- **materials:**
  - The course instructor uploads a file or adds a link.
  - Enrolled students list them and download through `GET /api/files/:key`. This **streams the file only after checking** that the requester is enrolled in, teaches or administers that course.
- **assignments / submissions:**
  - The instructor creates an assignment (with an optional attachment), sees the submission matrix (submitted / late / missing) and grades with feedback.
  - Students submit before `dueAt`. After `dueAt`, `BLOCK` rejects the submission with `DEADLINE_PASSED`, and `ALLOW_FLAGGED` accepts it with `isLate=true`.
- **quizzes:**
  - The instructor builds the quiz.
  - `POST /quizzes/:id/start` creates the attempt with `deadlineAt = min(startedAt + timeLimit, closesAt)`. It is rejected outside the open window or if an attempt already exists.
  - `GET /quizzes/:id/attempt` returns the questions **without correct answers**, plus the server time remaining.
  - `POST /quizzes/:id/submit` auto-grades. It is accepted up to deadline + 15 s grace. After that, the server auto-submits the saved answers.
  - A lazy sweep also closes expired attempts whenever any quiz endpoint runs.
- **attendance:**
  - `PUT /courses/:id/attendance/:date` takes the whole roster in one call and upserts on the unique key. Editing a past date is allowed for the instructor and audit-logged. No duplicates are possible.
  - A student gets per-course `{ present, late, absent, total, percent }`. **LATE counts as present.** Below 75% sets `belowThreshold: true`.
- **grades:**
  - The instructor creates assessments and enters marks in a grid.
  - Release toggles visibility to students.
  - `POST /courses/:id/results/finalize` computes `CourseResult` for every enrolled student.
  - Students get their gradebook, SGPA per semester and CGPA. `GET /students/me/marksheet.pdf` returns the PDF marksheet.
- **notifications:**
  - List, unread count, mark read, mark all read.
  - The frontend polls the count every 30 s, and immediately after any mutation.
- **announcements:**
  - ADMIN posts to all, a department or a course. An INSTRUCTOR posts to their own courses.
  - Posting fans out notifications to the audience.
  - The notice board lists what is visible to the current user, pinned items first.
- **fees / payments:** see §8.
- **timetable:** ADMIN manages slots per section. Students and instructors see their weekly grid.
- **exams:** ADMIN or the course instructor manages the schedule. Students see upcoming exams and their released results.
- **reports** (ADMIN; an INSTRUCTOR only for their own courses):
  - attendance by course and date range
  - grades by course
  - assignment submission status
  - fee collection by department, date range and category
  - Filters: course, department, date range. Every report is available as `?format=json|csv|pdf`.
- **dashboard:** one endpoint per role that returns that role's cards in a single round-trip.
- **profiles:** `GET/PATCH /profiles/me` (allowed fields only) and a photo upload (images ≤ 2 MB).

**Upload rules:**
- Materials: PDF, PPT/PPTX, DOC/DOCX, ZIP, ≤ 25 MB.
- Submissions: PDF, DOCX, ZIP, ≤ 10 MB.
- Check the **real type with `file-type` magic bytes**, not just the extension or the client's mimetype.
- Store files under generated keys (`<module>/<cuid>.<ext>`). Never use the user's filename as a path.

## 8. Fees & Razorpay (test mode)

1. ADMIN creates a `FeeStructure`. "Issue invoices" creates a `FeeInvoice` for every matching student (by department and semester), idempotent on the unique key, and notifies them.
2. The student Fees page shows dues (with any late fine computed live by `FeeCalculator`: per-day fine up to the cap), paid history and a **Pay** button.
3. `POST /api/payments/orders { invoiceId }`:
   - The server checks ownership and that the invoice is `DUE` or `OVERDUE`.
   - It **reads the amount from the DB** (base + fine) and never from the client.
   - It creates the Razorpay order with `receipt = invoiceId` and stores a `Payment` with status `CREATED`.
   - It returns `{ orderId, amount, currency, keyId }`.
4. The frontend loads `https://checkout.razorpay.com/v1/checkout.js` and opens Checkout.
5. On success, `POST /api/payments/verify { razorpay_order_id, razorpay_payment_id, razorpay_signature }`:
   - Compute HMAC-SHA256(`order_id|payment_id`, `RAZORPAY_KEY_SECRET`) and compare with `crypto.timingSafeEqual`.
   - In **one transaction**: mark the Payment `CAPTURED`, mark the invoice `PAID`, assign the receipt number (`RCPT-2026-000123` from a DB sequence), write an audit log and send a notification.
6. `POST /api/payments/webhook`:
   - Mount this route with `express.raw({ type: 'application/json' })` **before** the JSON parser.
   - Verify `x-razorpay-signature` with `RAZORPAY_WEBHOOK_SECRET`.
   - Store the event id in `WebhookEvent`. If it already exists, return 200 and do nothing.
   - Handle `payment.captured` and `payment.failed` with the same idempotent `markPaid` used by `/verify`, so a payment can never be recorded twice whichever arrives first.
7. `GET /api/payments/:id/receipt.pdf` returns the PDF receipt: receipt number, student, roll number, fee name, amount in ₹, date and Razorpay payment id.

## 9. Frontend architecture

```
frontend/src/
├─ app/
│  ├─ (auth)/login/page.tsx            # Keylight page (§11)
│  ├─ (auth)/register/ forgot-password/ reset-password/
│  ├─ (dashboard)/layout.tsx           # AppShell: sidebar + top bar; reads session server-side
│  ├─ (dashboard)/admin/...            # dashboard, users, approvals, departments, sections, courses,
│  │                                   #   enrollments, timetable, exams, fees, payments, announcements, reports, audit
│  ├─ (dashboard)/instructor/...       # dashboard, courses/[id]/{materials,assignments,quizzes,attendance,
│  │                                   #   gradebook,students}, announcements, reports, timetable
│  ├─ (dashboard)/student/...          # dashboard, courses, catalog, courses/[id]/{materials,assignments,quizzes},
│  │                                   #   attendance, grades, fees, timetable, exams, notices, profile
│  ├─ (dashboard)/settings/password/
│  └─ not-found.tsx, error.tsx, loading.tsx
├─ lib/api/
│  ├─ ApiClient.ts         # class: fetch wrapper; CSRF header; on 401 calls /auth/refresh once and retries; throws typed ApiError
│  ├─ ServerApiClient.ts   # class: for Server Components; forwards incoming cookies to the backend
│  └─ resources/           # one class per module: CourseApi, AssignmentApi, QuizApi, FeeApi, ...
│                          #   (built on ApiClient, return shared DTO types)
├─ lib/session.ts          # getSession() for server components; requireRole()
├─ hooks/                  # TanStack Query hooks per resource (useCourses, useMarkAttendance, ...)
├─ components/ui/          # shadcn/ui primitives re-themed to DESIGN.md
├─ components/app/         # AppShell, Sidebar, TopBar, NotificationBell, DataTable, StatCard,
│                          #   ColorBlock, EmptyState, ConfirmDialog, FileDropzone, PageHeader, StatusBadge
├─ features/<module>/      # feature components: AttendanceGrid, QuizRunner, GradebookGrid, PayButton, ...
├─ middleware.ts           # role routing (§6)
└─ styles/globals.css      # design tokens (§10)
```

- Fetch initial page data in Server Components through `ServerApiClient`. Do mutations and interactive lists with TanStack Query, invalidating the relevant queries afterwards.
- Every form uses react-hook-form with the **shared Zod schema**, and also shows server field errors from `error.details`.
- Every list uses `DataTable`: server-side search (debounced), sort and pagination, with the state kept in URL search params.
- Every page has a loading skeleton, an empty state (with the next action), an error boundary, toasts for results and a `ConfirmDialog` before destructive actions.
- **Key interactive pieces:**
  - **AttendanceGrid:** one row per student and a P / A / L segmented control. Keyboard shortcuts: `P`, `A`, `L`, arrow keys. "Mark all present". One save.
  - **QuizRunner:** shows the server-provided remaining time (re-synced every 30 s), autosaves answers locally, auto-submits at 0 and warns before leaving.
  - **GradebookGrid:** inline editable marks with validation against max marks.
  - **PayButton:** runs the Razorpay Checkout flow.

## 10. Design system: apply `docs/DESIGN.md` to the app

DESIGN.md describes a marketing site. Translate it into an app UI as follows.

**Tokens:** put every color, radius and spacing token from DESIGN.md's front matter into `globals.css` as CSS variables, and map them into the Tailwind v4 `@theme`. Map the shadcn/ui variables onto them: `--background`=canvas, `--foreground`=ink, `--primary`=primary, `--border`=hairline, `--muted`=surface-soft, and so on.

**Type:**
- figmaSans is proprietary. Use **Inter (variable) via `next/font`** as DESIGN.md's substitute, with the same weights (320/330/340/480/540/700) and the same negative tracking. For mono eyebrows and captions, use **JetBrains Mono**, uppercase with positive tracking.
- App scale:
  - Page titles: `display-lg` scaled to 40px/1.1, weight 340.
  - Section and card titles: `headline` (26px/540) or 20px/540.
  - Body and table text: `body-sm` (16px/330), with 14px for dense table cells.
  - Eyebrows: `caption`.

**Components:**
- **Buttons:** every text button is a **pill**.
  - Primary = black with white text.
  - Secondary = white with ink text. Give it a 1px hairline border, because the app sits on a white canvas.
  - Ghost = text only.
  - Icon buttons are circles (40px, 44px on touch) on surface-soft.
  - Destructive actions use the primary pill **inside a ConfirmDialog**. Don't use a red button.
- **Inputs:** 8px radius (`rounded.md`), hairline border, 12×14 padding, focus shown as a ring (not a fill change), 44px min height on touch.
- **Cards and panels:** white, `rounded.lg` (24px), 1px hairline, **no shadows**. Only menus, popovers and dialogs get the "soft elevation" shadow.
- **Color blocks:** use the pastel `block-*` surfaces for:
  1. the dashboard welcome banner (one per page)
  2. a per-course accent: every course is assigned one block color, shown as a small swatch or tag and as the header strip of its course page
  3. empty-state illustrations
  4. chart series (Recharts palette = lime, lilac, coral, mint, cream, pink, navy)
- **Follow DESIGN.md's rule:** never more than one large color block in a viewport. Everything else returns to white canvas.
- **Hierarchy comes from weight, not grey text.** Use ink for text. Use the hairline colors for structure.
- **App shell:**
  - The top bar is 56px, white, with a hairline bottom border. It holds the search, NotificationBell (unread count badge, dropdown list, mark all read), theme toggle and profile menu.
  - The sidebar is collapsible to icons, with separate navigation per role. The active item is a black pill with white text.
  - On mobile the sidebar becomes a sheet.
- **Status:**
  - Badges are small `rounded.sm` chips on block colors: PAID = mint, DUE = cream, OVERDUE = coral, LATE = pink, PENDING = lilac.
  - The attendance warning (< 75%) is a coral chip with an alert icon and the text "Below 75%".
  - Form errors and failed toasts use the only added color, `--danger: #c0262d`, for text and icon. DESIGN.md lists error styling as an undocumented gap; note this addition in a comment.
- **Dark mode (next-themes):**
  - DESIGN.md has no dark theme. Derive one: canvas → `#0a0a0a`, ink → `#ffffff`, hairline → `#262626`, surface-soft → `#161616`, primary pill → white with black text.
  - Pastel blocks are shown at 18% opacity over the dark canvas, with text kept white. The navy block becomes the welcome banner.
  - The `/login` page is **excluded** from theming: it always renders exactly as specified.
- **Responsive:** use DESIGN.md's breakpoints. Tables become stacked cards below 768px, and primary pills go full-width below 560px.
- **Accessibility:** WCAG AA contrast, visible focus rings, labelled icon buttons, `aria-live` for toasts and the quiz timer, full keyboard use of the attendance grid.

## 11. The `/login` page: Keylight, reproduced exactly

`docs/login-page.md` contains the full spec and HTML source. Port it into Next.js **without changing its look, timing or markup**:

- Create `app/(auth)/login/page.tsx` (a client component) and `app/(auth)/login/login.css`.
- Copy the `<style>` block **verbatim** into `login.css` and the body markup **verbatim** into JSX: same class names and same DOM structure. Only make the changes JSX requires: `class`→`className`, `for`→`htmlFor`, style strings→objects, self-closing tags.
- Put the head script's pre-roll logic and the entrance timeline in a `useLayoutEffect`/`useEffect` that runs once.
- The `(auth)` layout must not load the app's Inter or theme styles in a way that overrides the page. The page uses its own `"GS"` family.
  - Download the four Google Sans files (400/500/600/700, SIL OFL) into `frontend/public/assets/fonts/google-sans-<weight>.woff2`.
  - If they can't be fetched automatically, leave the fallback stack working and print a TODO in the README.
- Set the page metadata: title `Sign in · Keylight`, theme-color `#030712`.
- Allow the CloudFront still in `next.config` (it's a CSS background, so no `images.remotePatterns` is needed) and in any CSP you add.

**Wire it to the backend** (the only behavioral changes allowed):
- **Submit** replaces the "sends nothing" handler.
  1. Keep the existing empty-field focus behavior.
  2. Validate with the shared `loginSchema`.
  3. Call `POST /api/auth/login` with `{ identifier, password, remember }`.
  4. On success, `router.replace('/' + role)`.
  5. On error, show the message in a `role="alert"` line under the password field, styled with the page's existing `.label` style.
  6. While pending, show "Signing in…" and disable the button.
- The "Email or username" field accepts an **email or Student ID**. Keep the visible label and placeholder text exactly as written.
- **"Forgot your key?"** → `/forgot-password`. **"Open a free space"** → `/register` (student self-registration). Terms, Privacy and Support → `#`.
- **Passkey and Google / Apple / GitHub buttons:** not in scope. Keep them visible and unchanged. On click, show a small toast: "Coming soon. Sign in with your password for now."
- **reCAPTCHA v2:** only when `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` is set. Render the widget between the Remember-me row and the Sign in button, inside a wrapper whose margin uses the same `calc(n * var(--u))` system. With no key, nothing changes on screen.
- If the user is already signed in, redirect them straight to their dashboard.
- **Visual acceptance:** at 1440×900 and at 390×844, the page must match the acceptance check in `docs/login-page.md`. Compare against a static copy of the original HTML served from `frontend/public/_reference/login.html` (dev only) side by side.

`/register`, `/forgot-password` and `/reset-password` reuse the same shell (brand panel left, form panel right) with the same CSS classes, so they feel like one family.

## 12. Role dashboards & extra pages

- **Student dashboard:**
  - a welcome color block
  - cards for overall attendance % (with the < 75% warning per course), CGPA, pending fees (total ₹ + next due date), upcoming deadlines (assignments + quizzes in the next 7 days) and the latest notices
  - today's classes from the timetable
- **Instructor dashboard:** my courses (each with its block-color accent), submissions to grade, today's classes, quick "Mark attendance" per course, recent announcements.
- **Admin dashboard:** counts (students, instructors, courses), pending approvals, fee collection this month (Recharts bar chart by department), attendance health (share of students below 75%), recent audit-log entries.
- **Other pages:**
  - Student profile (photo upload, contact, guardian, address; admin-only fields read-only)
  - Timetable (a weekly grid per section; a list on mobile)
  - Exam schedule & results
  - Notice board
  - Change password (in settings)

## 13. Seed script (`backend/prisma/seed.ts`)

The seed must be deterministic (use a fixed faker seed), use realistic Indian names, and print the demo credentials when it finishes. It creates:

- **People:** 1 admin, 3 instructors, 30 students across 2 departments (Computer Science, Commerce), with 2 sections each and roll numbers like `CS24-001`.
- **Courses:** 6 courses (3 per department, 3–4 credits each), with all students enrolled in their department's courses.
- **Course content:** 2–3 materials per course (generate small real PDFs with pdfkit), 2 assignments per course (one past due with graded submissions, some late; one upcoming), 1 published quiz with 5 MCQs and completed attempts, and 1 internal assessment with marks.
- **Attendance:** 4 weeks of attendance with a realistic spread. Make **at least 3 students fall below 75%**.
- **Results & schedule:** finalized results for a previous semester (so CGPA is non-zero), timetable slots for every section and an upcoming exam schedule.
- **Fees:** semester and exam fees for each department. Some invoices are paid (with Payment + receipt), some are due, and one is overdue with a late fine.
- **Notices & notifications:** 5 announcements (all / department / course) and unread notifications for each demo user.
- **Demo logins:** `admin@campus.test`, `instructor1@campus.test`, and `student1@campus.test` / `CS24-001`, all with password `Password@123`. List them in the README.

## 14. Tests, docs and environment

**Tests** (Vitest + Supertest; must pass with `npm test`):
- `AuthMiddleware` and `RoleGuard`:
  - no cookie → 401
  - wrong role → 403
  - a student reading another student's grades or submission file → 403
  - CSRF missing on a mutation → 403
- `AttendanceCalculator`: LATE counts as present, the 75% boundary, zero classes.
- `GradingPolicy` and `GpaCalculator`:
  - the weighted total
  - every letter-grade boundary
  - SGPA = Σ(credits × gradePoint) / Σ credits
  - CGPA across semesters
  - F (gradePoint 0) excluded from earned credits but included in the GPA
- `RazorpayGateway`: a valid and a tampered payment signature, a valid and a tampered webhook signature. Also a duplicate webhook event that records the payment only once.
- `QuizTimer` and `LateSubmissionPolicy` using an injected `Clock`.

**10-point letter grades (`GradingPolicy`):**

| Score | Grade | Points |
|---|---|---|
| ≥ 90 | O | 10 |
| 80–89 | A+ | 9 |
| 70–79 | A | 8 |
| 60–69 | B+ | 7 |
| 50–59 | B | 6 |
| 45–49 | C | 5 |
| 40–44 | P | 4 |
| < 40 | F | 0 |

**Docs:**
- **README.md:**
  - prerequisites (Node 20+, npm 10+)
  - Postgres setup: macOS `brew install postgresql@16 && brew services start postgresql@16 && createdb campus_portal`, **or** a Neon connection string with `?sslmode=require`
  - every environment variable, explained
  - how to get Razorpay test keys and a webhook secret (Dashboard → Test Mode), and how to test the webhook locally with ngrok or cloudflared
  - Razorpay test card / UPI details (point to Razorpay's official test-card docs page rather than hard-coding numbers that may change)
  - the reCAPTCHA v2 setup
  - the folder structure, the feature list, demo credentials and screenshot placeholders
- **docs/architecture.md:**
  - a Mermaid ER diagram
  - Mermaid sequence diagrams for login + refresh, assignment submission (upload → type check → storage → DB → notification) and payment (order → checkout → verify → webhook idempotency)
  - a short explanation of the OOP layering and the DI container

**Environment files:**

`backend/.env.example`:
```
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/campus_portal
PORT=4000
FRONTEND_URL=http://localhost:3000
AUTH_SECRET=change-me-32-bytes-min          # signs access JWTs (shared with frontend middleware)
REFRESH_SECRET=change-me-too-32-bytes-min
RAZORPAY_KEY_ID=rzp_test_xxx
RAZORPAY_KEY_SECRET=xxx
RAZORPAY_WEBHOOK_SECRET=xxx
RECAPTCHA_SECRET_KEY=                        # optional
SMTP_URL=                                    # optional; console mailer when empty
UPLOAD_DIR=./uploads
```

`frontend/.env.example`:
```
BACKEND_URL=http://localhost:4000
AUTH_SECRET=same-as-backend
NEXT_PUBLIC_RAZORPAY_KEY_ID=rzp_test_xxx
NEXT_PUBLIC_RECAPTCHA_SITE_KEY=              # optional
```

**Run sequence that must work from a fresh clone:**
```
cp backend/.env.example backend/.env && cp frontend/.env.example frontend/.env   # fill DATABASE_URL
npm install
npm run db:migrate      # prisma migrate dev
npm run db:seed
npm run dev             # http://localhost:3000/login
```

## 15. Milestones

Work in this order. After **each** milestone: run `npm run typecheck && npm run lint && npm test`, start the app, click through what you built, fix every error, then summarize what is done before moving on.

1. **Plan + scaffold:**
   - Write a short build plan.
   - Set up the workspaces, TS configs, ESLint/Prettier, the shared package, `Env` classes, the Express `App` + `container` + core classes + `ErrorHandler`, and the Next.js app with tokens and the AppShell skeleton.
2. **Schema:**
   - Write the full Prisma schema and the first migration.
   - Write the seed skeleton (users and departments).
3. **Auth end-to-end:**
   - the backend auth module, cookies, CSRF, rate limits and reCAPTCHA
   - the **Keylight `/login` port** (§11) with its visual check
   - register, forgot and reset password, change password
   - frontend middleware and role redirects
   - guard tests
4. **Admin core:** users (including approvals and CSV import), departments, sections, courses, enrollments (including bulk), audit log viewer.
5. **Teaching:** materials (storage abstraction + secure downloads), assignments and submissions (late policy, grading), quizzes (server timer, QuizRunner).
6. **Attendance + grades:** AttendanceGrid, calculators, gradebook, results finalization, SGPA/CGPA, marksheet PDF.
7. **Notifications + announcements:** the event bus, NotificationBell, notice board.
8. **Fees + payments:** fee structures, invoices, the Razorpay order/verify/webhook flow, idempotency, receipt PDF, payment tests.
9. **Timetable, exams, profile, role dashboards, reports** (CSV/PDF exports).
10. **Polish:**
    - complete the seed
    - check empty, loading and error states everywhere
    - check dark mode, mobile and accessibility
    - write the README and `docs/architecture.md`
    - finally run `npm run build`, `npm run lint` and `npm test` at the root with **zero errors** before declaring done

**Definition of done:** a fresh clone runs with the commands in §14. Every SRS feature in §7, §8 and §12 works for the right role and is refused for the wrong one. The login page matches its spec. The rest of the UI follows `docs/DESIGN.md` as adapted in §10. Build, lint and tests are all green.
