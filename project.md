# Campus Portal — Complete Project Specification (`project.md`)

> **College Student Portal & Learning Management System (LMS)**
> Separate **Next.js 15** frontend (`frontend/`) and **Object-Oriented Express 5 + Prisma** backend (`backend/`) connected via a same-origin Next.js API proxy (`/api/*` → `:4000/api/*`).

---

## 1. System Overview & Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | Next.js 15 (App Router), React 19, TypeScript (strict) | SSR + interactive client views, role-based routing |
| **Styling & UI** | Tailwind CSS v4, custom `DESIGN.md` tokens, `lucide-react`, Recharts, `sonner`, `next-themes` | Monochrome editorial frame + pastel color-block cards (`lime`, `lilac`, `cream`, `mint`, `pink`, `coral`) |
| **Client State & Forms** | TanStack Query v5, `react-hook-form`, `@hookform/resolvers/zod` | Cached queries, mutations, shared Zod validation |
| **Backend** | Node.js 20+, Express 5, TypeScript (strict), OOP + Constructor DI | REST API with strict layering (`Router → Controller → Service → Repository → Mapper`) |
| **ORM & Database** | Prisma ORM + PostgreSQL (local or Neon serverless over HTTPS/WSS port 443 via `@prisma/adapter-neon`) | Relational persistence, atomic transactions, unique constraints |
| **Security & Auth** | `bcrypt` (cost 12), `jsonwebtoken` (access 15m + rotating refresh 7d/30d), `jose`, double-submit CSRF, `helmet`, `express-rate-limit`, optional reCAPTCHA v2 | httpOnly cookies, RBAC, ownership guards, audit logging |
| **Files & Documents** | `multer`, `file-type` (magic-byte checks), `xlsx` (SheetJS), `pdfkit`, `CsvWriter` | Secure local/abstracted file storage, Excel/CSV bulk import, PDF marksheets/receipts/reports |
| **Payments** | Razorpay SDK (Test Mode) + HMAC-SHA256 verification + `WebhookEvent` idempotency | Fee invoice checkout, signature verification, receipt numbering |
| **Testing** | Vitest + Supertest | Unit tests for domain calculators + HTTP auth/role/CSRF/ownership/Razorpay tests |

---

## 2. Software Requirements

### 2.1 Functional Requirements — By Role

#### A. Authentication & Account Lifecycle (All Users)
1. **Sign In (`/login`)**: Accepts `email` **or** `rollNumber` (Student ID) with `password`, `remember` flag, and optional reCAPTCHA v2. Returns generic `INVALID_CREDENTIALS` on failure without leaking account existence.
2. **Account Status Enforcement**: `PENDING` users receive "awaiting admin approval" (`403`); `SUSPENDED` users receive "account suspended" (`403`).
3. **Self-Registration (`/register`)**: Students submit name, email, rollNumber, department, section, optional phone, and password; creates a `PENDING` user awaiting admin approval.
4. **Password Reset (`/forgot-password`, `/reset-password`)**: Creates a 30-minute single-use hashed token; `ConsoleMailer` logs link in dev (or `SmtpMailer` when `SMTP_URL` is configured).
5. **Change Password (`/settings/password`)**: Requires current password; revokes all other active refresh sessions.
6. **Token Rotation**: Access JWT (15m) + Refresh JWT (7d or 30d) stored in `httpOnly` cookies. Refresh tokens are rotated on every `/api/auth/refresh`; reuse of a revoked token revokes all tokens for that user.

#### B. Admin Requirements (`/admin/*`)
1. **Dashboard (`/admin`)**: Displays active student/instructor/course counts, pending approval count, fee collection bar chart by department (Recharts), attendance health (% of students below 75%), and recent audit log entries.
2. **User Management (`/admin/users`)**: Create/edit/suspend users, reset passwords, and bulk import users via **Excel (`.xlsx`/`.xls`) or CSV** upload (`/api/users/import-file`) or pasted CSV (`/api/users/import-csv`).
3. **Approvals (`/admin/approvals`)**: Approve (`ACTIVE`) or reject (delete) `PENDING` student registrations.
4. **Departments & Sections (`/admin/departments`, `/admin/sections`)**: Full CRUD for academic departments and semester sections.
5. **Courses & Enrollments (`/admin/courses`, `/admin/enrollments`)**: Full CRUD for courses (with `gradingWeights` totaling 100%) and transactional bulk enrollment of an entire section into a course.
6. **Admin Attendance (`/admin/attendance`)**: Filter by Department and Course/Subject, select a date, and mark attendance manually (`PRESENT` / `ABSENT` / `LATE`) or upload an **Excel/CSV attendance sheet** (`rollNumber, status`).
7. **Admin Marks & Grades (`/admin/marks`)**: Filter by Department and Course/Subject, create assessments (`INTERNAL`, `MIDTERM`, `FINAL`), enter marks manually in the gradebook grid or import via **Excel/CSV marks sheet** (`rollNumber, marks`), toggle release visibility, and finalize `CourseResult` snapshots.
8. **Timetable & Exams (`/admin/timetable`, `/admin/exams`)**: Manage weekly class slots per section (Mon–Sat) and exam schedules.
9. **Fees & Payments (`/admin/fees`, `/admin/payments`)**: Create `FeeStructure`s, idempotently issue `FeeInvoice`s to matching students, view all payments, and download PDF receipts.
10. **Announcements & Reports (`/admin/announcements`, `/admin/reports`)**: Broadcast notices (`ALL` or `DEPARTMENT`), view/export operational reports (`attendance`, `grades`, `submissions`, `fees`) in `JSON`, `CSV`, or `PDF`.
11. **Audit Logs (`/admin/audit`)**: Searchable, paginated immutable log of admin actions, grade changes, and payment state transitions.

#### C. Instructor Requirements (`/instructor/*`)
1. **Dashboard (`/instructor`)**: Displays assigned courses (with pastel block accents), ungraded submission count, today's classes, quick "Mark attendance" links, and recent announcements.
2. **Course Management (`/instructor/courses/[id]`)**:
   - **Materials**: Upload files (PDF, PPT/PPTX, DOC/DOCX, ZIP ≤ 25 MB) or external links; emits `MaterialPublished` notifications.
   - **Assignments & Grading**: Create assignments (`BLOCK` or `ALLOW_FLAGGED` late policy), view submission matrix (`SUBMITTED` / `LATE` / `MISSING`), download student files, and grade with marks + feedback.
   - **Quizzes**: Create timed MCQ quizzes with open/close windows and publish to students.
   - **Attendance**: Mark daily roster manually (with keyboard shortcuts `P`/`A`/`L` + arrows) or import via Excel/CSV.
   - **Gradebook**: Create assessments, enter marks manually or via Excel/CSV, release marks, and finalize `CourseResult`s.
3. **Timetable, Announcements & Reports**: View personal teaching timetable, post course-scoped announcements, and export attendance/grades/submissions reports for own courses.

#### D. Student Requirements (`/student/*`)
1. **Dashboard (`/student`)**: Displays overall attendance % (with `< 75%` warning), CGPA, pending fees (₹ + next due date), upcoming deadlines (next 7 days), today's classes, and latest notices.
2. **Courses & Catalog (`/student/courses`, `/student/catalog`, `/student/courses/[id]`)**: Browse open courses, enroll/drop, download authorized course materials, submit assignments (PDF/DOCX/ZIP ≤ 10 MB), and take timed quizzes (`QuizRunner` with server-synced timer, local autosave, and 15s grace window).
3. **Attendance (`/student/attendance`)**: Per-course `{ present, late, absent, total, percent, belowThreshold }`. `LATE` counts as present; `< 75%` displays coral "Below 75%" warning.
4. **Grades & Marksheet (`/student/grades`)**: View released assessment grades, finalized course results, SGPA per semester, CGPA, and download `marksheet.pdf`.
5. **Fees & Payments (`/student/fees`)**: View due/overdue/paid invoices (with live late fine computed by `FeeCalculator`), pay via Razorpay Checkout (Test Mode), and download `receipt.pdf`.
6. **Timetable, Exams, Notices & Profile**: View weekly section timetable, upcoming exams, notice board (pinned first), and edit allowed profile fields + upload avatar (≤ 2 MB).

---

### 2.2 Non-Functional & Security Requirements

1. **Zero Client Trust**: Every backend route enforces `AuthMiddleware` (JWT cookie), `RoleGuard`, and `OwnershipGuard` (students can only access their own grades/submissions/receipts and enrolled course materials; instructors can only modify courses they teach).
2. **CSRF Protection**: Double-submit token (`csrf_token` cookie compared with `x-csrf-token` header on all `POST`/`PUT`/`PATCH`/`DELETE` routes except `/api/payments/webhook`).
3. **Rate Limiting**: Login (`5 / 15m` per IP+identifier), Forgot Password (`3 / hr`), Register (`5 / hr`), Uploads (`30 / hr` per user).
4. **File Upload Safety**: Magic-byte verification via `file-type` (never trusting extension/MIME alone); stored under generated UUID keys (`<module>/<uuid>.<ext>`).
5. **Money & Time Precision**: All monetary amounts stored as integer **paise**; all timestamps stored in **UTC** and displayed in `Asia/Kolkata`.
6. **Grading Scale (`GradingPolicy`)**:
   - `≥ 90`: `O` (10) | `80–89`: `A+` (9) | `70–79`: `A` (8) | `60–69`: `B+` (7) | `50–59`: `B` (6) | `45–49`: `C` (5) | `40–44`: `P` (4) | `< 40`: `F` (0)
   - `SGPA / CGPA = Σ(credits × gradePoint) / Σ attemptedCredits` (`F` excluded from `earnedCredits` but included in GPA).

---

## 3. Data Dictionary & Entities

### 3.1 Enums

| Enum | Values |
|---|---|
| `Role` | `ADMIN`, `INSTRUCTOR`, `STUDENT` |
| `UserStatus` | `PENDING`, `ACTIVE`, `SUSPENDED` |
| `EnrollmentStatus` | `ACTIVE`, `DROPPED` |
| `MaterialKind` | `FILE`, `LINK` |
| `LatePolicy` | `BLOCK`, `ALLOW_FLAGGED` |
| `QuizAttemptStatus` | `IN_PROGRESS`, `SUBMITTED`, `AUTO_SUBMITTED` |
| `AttendanceStatus` | `PRESENT`, `ABSENT`, `LATE` |
| `AssessmentType` | `INTERNAL`, `MIDTERM`, `FINAL` |
| `GradeSourceType` | `ASSIGNMENT`, `QUIZ`, `ASSESSMENT` |
| `AnnouncementAudience` | `ALL`, `DEPARTMENT`, `COURSE` |
| `FeeCategory` | `SEMESTER`, `EXAM`, `HOSTEL`, `LIBRARY`, `OTHER` |
| `FeeInvoiceStatus` | `DUE`, `PAID`, `OVERDUE`, `CANCELLED` |
| `PaymentStatus` | `CREATED`, `CAPTURED`, `FAILED` |
| `VerifiedVia` | `CHECKOUT`, `WEBHOOK` |
| `ExamType` | `INTERNAL`, `MIDTERM`, `FINAL` |

### 3.2 Entity Tables (Prisma Models)

Every model includes `id` (`String @id @default(cuid())`), `createdAt` (`DateTime @default(now())`), and `updatedAt` (`DateTime @updatedAt`, except `AuditLog` which is append-only).

1. **`Department`**: `name` (String), `code` (String, `@unique`).
2. **`Section`**: `name` (String), `departmentId` (FK → `Department`), `semester` (Int), `academicYear` (String). Unique: `(departmentId, name, academicYear)`.
3. **`User`**: `name` (String), `email` (String, `@unique`), `passwordHash` (String), `role` (`Role`), `status` (`UserStatus`), `departmentId` (String?, FK → `Department`), `lastLoginAt` (DateTime?).
4. **`StudentProfile`** (1:1 `User`): `userId` (FK `@unique`), `rollNumber` (String `@unique`), `sectionId` (FK → `Section`), `semester` (Int), `batchYear` (Int), `photoKey` (String?), `phone` (String?), `dob` (DateTime?), `address` (String?), `guardianName` (String?), `guardianPhone` (String?), `guardianRelation` (String?). *(Admin-only: `rollNumber`, `sectionId`, `semester`, `batchYear`.)*
5. **`Course`**: `code` (String `@unique`), `name` (String), `description` (String?), `credits` (Int), `semester` (Int), `academicYear` (String), `departmentId` (FK → `Department`), `instructorId` (FK → `User`), `isOpenForEnrollment` (Boolean), `capacity` (Int?), `startDate` (DateTime), `endDate` (DateTime), `gradingWeights` (Json `{ assignments, quizzes, internal, final }`).
6. **`Enrollment`**: `studentId` (FK → `User`), `courseId` (FK → `Course`), `status` (`EnrollmentStatus`). Unique: `(studentId, courseId)`.
7. **`Material`**: `courseId` (FK → `Course`), `title` (String), `description` (String?), `kind` (`MaterialKind`), `fileKey` (String?), `fileName` (String?), `mimeType` (String?), `sizeBytes` (Int?), `url` (String?), `uploadedById` (FK → `User`).
8. **`Assignment`**: `courseId` (FK → `Course`), `title` (String), `description` (String?), `dueAt` (DateTime), `maxMarks` (Float), `attachmentKey` (String?), `latePolicy` (`LatePolicy`), `published` (Boolean).
9. **`Submission`**: `assignmentId` (FK → `Assignment`), `studentId` (FK → `User`), `fileKey` (String), `fileName` (String), `submittedAt` (DateTime), `isLate` (Boolean), `marks` (Float?), `feedback` (String?), `gradedAt` (DateTime?), `gradedById` (FK → `User`?). Unique: `(assignmentId, studentId)`.
10. **`Quiz`**: `courseId` (FK → `Course`), `title` (String), `instructions` (String?), `timeLimitMinutes` (Int), `opensAt` (DateTime), `closesAt` (DateTime), `totalMarks` (Float), `published` (Boolean), `shuffleQuestions` (Boolean).
11. **`Question`**: `quizId` (FK → `Quiz`), `text` (String), `options` (String[]), `correctIndex` (Int), `marks` (Float), `order` (Int).
12. **`QuizAttempt`**: `quizId` (FK → `Quiz`), `studentId` (FK → `User`), `startedAt` (DateTime), `deadlineAt` (DateTime), `submittedAt` (DateTime?), `answers` (Json), `score` (Float?), `status` (`QuizAttemptStatus`). Unique: `(quizId, studentId)`.
13. **`Attendance`**: `courseId` (FK → `Course`), `studentId` (FK → `User`), `date` (`@db.Date`), `status` (`AttendanceStatus`), `markedById` (FK → `User`). Unique: `(studentId, courseId, date)`.
14. **`Assessment`**: `courseId` (FK → `Course`), `title` (String), `type` (`AssessmentType`), `maxMarks` (Float), `heldOn` (DateTime).
15. **`Grade`**: `studentId` (FK → `User`), `courseId` (FK → `Course`), `sourceType` (`GradeSourceType`), `sourceId` (String), `marks` (Float), `maxMarks` (Float), `released` (Boolean). Unique: `(studentId, sourceType, sourceId)`.
16. **`CourseResult`**: `studentId` (FK → `User`), `courseId` (FK → `Course`), `totalPercent` (Float), `letter` (String), `gradePoint` (Float), `credits` (Int), `semester` (Int), `finalizedAt` (DateTime?). Unique: `(studentId, courseId)`.
17. **`Notification`**: `userId` (FK → `User`), `type` (String), `title` (String), `body` (String), `link` (String?), `readAt` (DateTime?). Index: `(userId, readAt)`.
18. **`Announcement`**: `authorId` (FK → `User`), `title` (String), `body` (String), `audience` (`AnnouncementAudience`), `departmentId` (FK?), `courseId` (FK?), `pinned` (Boolean), `publishedAt` (DateTime).
19. **`FeeStructure`**: `name` (String), `category` (`FeeCategory`), `amountPaise` (Int), `departmentId` (FK?), `semester` (Int?), `academicYear` (String), `dueDate` (DateTime), `lateFinePaisePerDay` (Int?), `lateFineCapPaise` (Int?).
20. **`FeeInvoice`**: `studentId` (FK → `User`), `feeStructureId` (FK → `FeeStructure`), `amountPaise` (Int), `status` (`FeeInvoiceStatus`), `dueDate` (DateTime), `paidAt` (DateTime?). Unique: `(studentId, feeStructureId)`.
21. **`Payment`**: `invoiceId` (FK → `FeeInvoice`), `razorpayOrderId` (String `@unique`), `razorpayPaymentId` (String? `@unique`), `amountPaise` (Int), `status` (`PaymentStatus`), `method` (String?), `receiptNumber` (String? `@unique`), `verifiedVia` (`VerifiedVia`?).
22. **`ReceiptCounter`**: `id` (`Int @id @default(1)`), `lastNumber` (`Int @default(0)`). Atomic sequence for `RCPT-YYYY-NNNNNN`.
23. **`WebhookEvent`**: `provider` (String), `eventId` (String `@unique`), `type` (String), `payload` (Json), `processedAt` (DateTime).
24. **`TimetableSlot`**: `sectionId` (FK → `Section`), `courseId` (FK → `Course`), `dayOfWeek` (Int 1–6), `startTime` (String), `endTime` (String), `room` (String). Unique: `(sectionId, dayOfWeek, startTime)`.
25. **`ExamSchedule`**: `courseId` (FK → `Course`), `type` (`ExamType`), `date` (DateTime), `startTime` (String), `endTime` (String), `room` (String).
26. **`PasswordResetToken`**: `userId` (FK → `User`), `tokenHash` (String `@unique`), `expiresAt` (DateTime), `usedAt` (DateTime?).
27. **`RefreshToken`**: `userId` (FK → `User`), `tokenHash` (String `@unique`), `expiresAt` (DateTime), `revokedAt` (DateTime?), `userAgent` (String?), `ip` (String?).
28. **`AuditLog`**: `actorId` (FK → `User`), `action` (String), `entity` (String), `entityId` (String), `before` (Json?), `after` (Json?), `ip` (String?), `createdAt` (DateTime).

---

## 4. Entity-Relationship Diagram

```mermaid
erDiagram
  Department ||--o{ Section : contains
  Department ||--o{ User : assigns
  Department ||--o{ Course : offers
  Section ||--o{ StudentProfile : groups
  Section ||--o{ TimetableSlot : schedules
  User ||--o| StudentProfile : has
  User ||--o{ Course : instructs
  User ||--o{ Enrollment : enrolls
  Course ||--o{ Enrollment : includes
  Course ||--o{ Material : hosts
  Course ||--o{ Assignment : assigns
  Assignment ||--o{ Submission : collects
  Course ||--o{ Quiz : tests
  Quiz ||--o{ Question : contains
  Quiz ||--o{ QuizAttempt : records
  Course ||--o{ Attendance : tracks
  Course ||--o{ Assessment : defines
  Course ||--o{ Grade : stores
  Course ||--o{ CourseResult : finalizes
  FeeStructure ||--o{ FeeInvoice : generates
  FeeInvoice ||--o{ Payment : settles
  User ||--o{ Notification : receives
  User ||--o{ AuditLog : triggers
```

---

## 5. User Flows

### 5.1 Authentication & Registration Flow

```mermaid
sequenceDiagram
  actor User
  participant FE as Next.js (:3000)
  participant API as Express (:4000)
  participant DB as PostgreSQL

  User->>FE: Visit /login -> Enter email or Roll No + Password
  FE->>API: GET /api/auth/csrf
  API-->>FE: Set csrf_token cookie
  FE->>API: POST /api/auth/login (x-csrf-token)
  API->>DB: Find User by email OR studentProfile.rollNumber
  API->>API: Verify bcrypt hash + check ACTIVE status
  API->>DB: Store SHA-256(refreshToken) in RefreshToken
  API-->>FE: Set httpOnly access_token (15m) + refresh_token (7d/30d)
  FE-->>User: Redirect to /admin, /instructor, or /student
```

### 5.2 Attendance Flow (Manual + Excel/CSV Import → Student Portal)

```mermaid
flowchart LR
  A["Admin (/admin/attendance) or Instructor (/instructor/courses/:id)"] --> B["Select Department, Course & Date"]
  B --> C{"Input Mode"}
  C -->|Manual Grid| D["Toggle P / A / L (Keyboard or Click)"]
  C -->|Excel / CSV| E["Upload .xlsx / .xls / .csv (rollNumber, status)"]
  D --> F["PUT /api/attendance/courses/:courseId/:date"]
  E --> G["POST /api/attendance/courses/:courseId/:date/import"]
  F --> H["Upsert Attendance + Write AuditLog"]
  G --> H
  H --> I["Student Portal (/student/attendance) shows updated % & <75% alert"]
```

### 5.3 Marks, Gradebook & Marksheet PDF Flow

```mermaid
flowchart LR
  A["Admin (/admin/marks) or Instructor (/instructor/courses/:id)"] --> B["Select Course & Assessment"]
  B --> C{"Entry Mode"}
  C -->|Inline Grid| D["Enter Marks (validated <= maxMarks)"]
  C -->|Excel / CSV| E["Upload .xlsx / .xls / .csv (rollNumber, marks)"]
  D --> F["Upsert Grade rows + AuditLog"]
  E --> F
  F --> G["Release Marks -> Emits GradeReleased Notification"]
  G --> H["Finalize Results -> GradingPolicy computes CourseResult (O..F)"]
  H --> I["Student (/student/grades) views SGPA/CGPA & downloads marksheet.pdf"]
```

### 5.4 Fee Payment & Razorpay Webhook Flow

```mermaid
sequenceDiagram
  actor Student
  participant FE as Next.js + Razorpay Checkout
  participant API as Express (:4000)
  participant RZP as Razorpay Test API
  participant DB as PostgreSQL

  Student->>FE: Click Pay Now on /student/fees
  FE->>API: POST /api/payments/orders { invoiceId }
  API->>DB: Read FeeInvoice + compute live late fine (FeeCalculator)
  API->>RZP: Create Razorpay Order (amount in paise)
  API->>DB: Save Payment (CREATED)
  API-->>FE: { orderId, amount, currency, keyId }

  FE->>RZP: Open Checkout Modal
  RZP-->>FE: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
  FE->>API: POST /api/payments/verify
  API->>API: timingSafeEqual HMAC-SHA256 verification
  API->>DB: Atomic Tx: Payment=CAPTURED, Invoice=PAID, ReceiptCounter++, AuditLog
  API-->>FE: 200 PaymentDto -> Student downloads receipt.pdf

  RZP->>API: POST /api/payments/webhook (rawBody + x-razorpay-signature)
  API->>DB: Insert WebhookEvent (unique eventId)
  alt Already processed
    API-->>RZP: 200 { processed: true, duplicate: true }
  else New event
    API->>DB: Idempotent markPaidAtomic
    API-->>RZP: 200 { processed: true }
  end
```

---

## 6. Backend API Surface (`/api/*`)

| Module | Base Path | Key Endpoints |
|---|---|---|
| **Auth** | `/api/auth` | `GET /csrf`, `GET /options`, `GET /me`, `POST /login`, `POST /refresh`, `POST /logout`, `POST /register`, `POST /forgot-password`, `POST /reset-password`, `POST /change-password` |
| **Users & Audit** | `/api/users` | `GET/POST /`, `GET/PATCH /:id`, `POST /import-csv`, `POST /import-file` (Excel/CSV), `POST /:id/{approve,reject,suspend,reset-password}`, `GET /audit-logs` |
| **Departments & Sections** | `/api/departments`, `/api/sections` | `GET/POST /`, `PATCH/DELETE /:id` |
| **Courses & Enrollments** | `/api/courses`, `/api/enrollments` | `GET/POST /courses`, `GET/PATCH/DELETE /courses/:id`, `GET /courses/:id/students`, `GET/POST /enrollments`, `DELETE /enrollments/:courseId`, `POST /enrollments/bulk` |
| **Materials & Files** | `/api/materials`, `/api/files` | `GET /materials/courses/:courseId`, `POST /materials/courses/:courseId/{link,file}`, `DELETE /materials/:id`, `GET /files/:module/:filename` |
| **Assignments & Submissions** | `/api/assignments`, `/api/submissions` | `GET/POST /assignments/courses/:courseId`, `GET/PATCH/DELETE /assignments/:id`, `GET /submissions/assignments/:id/me`, `GET /submissions/assignments/:id/matrix`, `POST /submissions/assignments/:id`, `PATCH /submissions/:id/grade` |
| **Quizzes** | `/api/quizzes` | `GET/POST /courses/:courseId`, `GET/DELETE /:id`, `POST /:id/start`, `GET/PATCH /:id/attempt`, `POST /:id/submit` |
| **Attendance** | `/api/attendance` | `GET /me`, `GET/PUT /courses/:courseId/:date`, `POST /courses/:courseId/:date/import` (Excel/CSV) |
| **Grades** | `/api/grades` | `GET /me`, `GET /me/marksheet.pdf`, `GET/POST /courses/:courseId/assessments`, `GET /courses/:courseId/gradebook`, `PUT /assessments/:assessmentId/marks`, `POST /assessments/:assessmentId/import` (Excel/CSV), `POST /courses/:courseId/{release,finalize}` |
| **Notifications & Notices** | `/api/notifications`, `/api/announcements` | `GET /notifications`, `GET /notifications/unread-count`, `POST /notifications/{read-all,:id/read}`, `GET/POST /announcements`, `DELETE /announcements/:id` |
| **Fees & Payments** | `/api/fees`, `/api/payments` | `GET/POST /fees/structures`, `POST /fees/structures/:id/issue`, `GET /fees/invoices`, `GET /fees/invoices/me`, `GET /payments`, `POST /payments/{orders,verify,webhook}`, `GET /payments/:id/receipt.pdf` |
| **Timetable, Exams, Profile, Reports, Dashboard** | `/api/{timetable,exams,profiles,reports,dashboard}` | `GET/POST/DELETE /timetable`, `GET/POST/DELETE /exams`, `GET/PATCH /profiles/me`, `POST /profiles/me/photo`, `GET /reports/{attendance,grades,submissions,fees}?format=json|csv|pdf`, `GET /dashboard` |

---

## 7. Run Commands & Demo Credentials

```bash
npm run install:all   # install backend & frontend dependencies
npm run db:migrate    # apply Prisma migrations
npm run db:seed       # populate deterministic demo data
npm run dev           # start backend (:4000) & frontend (:3000)
npm run typecheck     # TypeScript check across backend & frontend
npm run lint          # ESLint across backend & frontend
npm test              # Vitest + Supertest suite
npm run build         # production build
```

Demo accounts (password: `Password@123`):
- **Admin**: `admin@campus.test`
- **Instructor**: `instructor1@campus.test`
- **Student**: `student1@campus.test` (or Student ID `CS24-001`)
