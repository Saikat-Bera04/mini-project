# Architecture — Campus Portal

## OOP Layering & Composition Root

The backend (`@portal/backend`) is structured as an object-oriented Express 5 + Prisma application with strict separation of concerns:

- **Composition Root (`src/container.ts`)**: Instantiates infrastructure providers (`PrismaProvider`, `LocalStorageProvider`, `RazorpayGateway`, `ConsoleMailer`/`SmtpMailer`, `RecaptchaVerifier`, `PdfService`, `PasswordHasher`, `TokenService`, `AuditLogger`, `DomainEventBus`), middleware, repositories, services, controllers, and routers once, wiring dependencies via constructor injection.
- **Routers (`X.routes.ts` extending `BaseRouter`)**: Declare paths, rate limiters, auth/role guards, and Zod `ValidationMiddleware`. Zero business logic.
- **Controllers (`X.controller.ts` extending `BaseController`)**: Parse validated `req` parameters/body, invoke services, and format `{ data }` / `{ data, meta }` responses. Never import Prisma.
- **Services (`X.service.ts` extending `BaseService`)**: Enforce all domain rules, authorization/ownership checks, audit logging, and domain events. Never touch `req` or `res`.
- **Repositories (`X.repository.ts` extending `BaseRepository`)**: Encapsulate all Prisma queries and transactions.
- **Mappers (`X.mapper.ts`)**: Convert Prisma models to `@portal/shared` DTOs, stripping sensitive fields.

---

## Entity-Relationship Diagram

```mermaid
erDiagram
  Department ||--o{ Section : has
  Department ||--o{ User : employs
  Department ||--o{ Course : offers
  Section ||--o{ StudentProfile : contains
  User ||--o| StudentProfile : has
  User ||--o{ Course : teaches
  User ||--o{ Enrollment : enrolls
  Course ||--o{ Enrollment : has
  Course ||--o{ Material : contains
  Course ||--o{ Assignment : has
  Assignment ||--o{ Submission : receives
  Course ||--o{ Quiz : has
  Quiz ||--o{ Question : contains
  Quiz ||--o{ QuizAttempt : tracks
  Course ||--o{ Attendance : logs
  Course ||--o{ Assessment : defines
  Course ||--o{ CourseResult : finalizes
  FeeStructure ||--o{ FeeInvoice : generates
  FeeInvoice ||--o{ Payment : settles
  User ||--o{ Notification : receives
```

---

## Sequence Diagrams

### 1. Login & Token Refresh

```mermaid
sequenceDiagram
  actor User
  participant FE as Next.js (:3000)
  participant API as Express (:4000)
  participant DB as PostgreSQL

  User->>FE: Submit identifier + password
  FE->>API: POST /api/auth/login (with x-csrf-token)
  API->>DB: Lookup User by email OR rollNumber
  API->>API: Verify bcrypt hash + account status
  API->>DB: Store hashed RefreshToken
  API-->>FE: Set httpOnly access_token (15m) + refresh_token (7d/30d)
  FE-->>User: Redirect to /{role}

  Note over FE,API: When access_token expires (401)
  FE->>API: POST /api/auth/refresh
  API->>DB: Verify RefreshToken hash & check revokedAt
  API->>DB: Revoke old token, issue & store new RefreshToken
  API-->>FE: Set rotated access_token + refresh_token
```

### 2. Assignment Submission

```mermaid
sequenceDiagram
  actor Student
  participant FE as Next.js
  participant API as Express
  participant FS as IStorageProvider
  participant DB as PostgreSQL

  Student->>FE: Drop PDF/DOCX/ZIP file
  FE->>API: POST /api/submissions/assignments/:id (multipart + CSRF)
  API->>DB: Check enrollment & LateSubmissionPolicy
  API->>API: Magic-byte check via file-type (<= 10 MB)
  API->>FS: Save under submissions/<uuid>.<ext>
  API->>DB: Upsert Submission (isLate flag)
  API-->>FE: 200 { data: SubmissionDto }
```

### 3. Fee Payment & Webhook Idempotency

```mermaid
sequenceDiagram
  actor Student
  participant FE as Next.js + Razorpay Checkout
  participant API as Express
  participant RZP as Razorpay API
  participant DB as PostgreSQL

  Student->>FE: Click Pay Now
  FE->>API: POST /api/payments/orders { invoiceId }
  API->>DB: Read invoice + compute live late fine
  API->>RZP: Create order (amount in paise)
  API->>DB: Insert Payment (CREATED)
  API-->>FE: { orderId, amount, currency, keyId }

  FE->>RZP: Open Razorpay Checkout
  RZP-->>FE: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
  FE->>API: POST /api/payments/verify
  API->>API: timingSafeEqual HMAC-SHA256 verification
  API->>DB: Tx: Payment=CAPTURED, Invoice=PAID, ReceiptCounter++, AuditLog
  API-->>FE: 200 { data: PaymentDto }

  RZP->>API: POST /api/payments/webhook (rawBody + x-razorpay-signature)
  API->>DB: Insert WebhookEvent (unique eventId)
  alt Duplicate eventId
    API-->>RZP: 200 { processed: true, duplicate: true }
  else New eventId
    API->>DB: Idempotent markPaidAtomic
    API-->>RZP: 200 { processed: true }
  end
```
