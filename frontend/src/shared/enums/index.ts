export const Role = {
  ADMIN: 'ADMIN',
  INSTRUCTOR: 'INSTRUCTOR',
  STUDENT: 'STUDENT',
} as const;
export type Role = (typeof Role)[keyof typeof Role];

export const UserStatus = {
  PENDING: 'PENDING',
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
} as const;
export type UserStatus = (typeof UserStatus)[keyof typeof UserStatus];

export const EnrollmentStatus = {
  ACTIVE: 'ACTIVE',
  DROPPED: 'DROPPED',
} as const;
export type EnrollmentStatus = (typeof EnrollmentStatus)[keyof typeof EnrollmentStatus];

export const MaterialKind = {
  FILE: 'FILE',
  LINK: 'LINK',
} as const;
export type MaterialKind = (typeof MaterialKind)[keyof typeof MaterialKind];

export const LatePolicy = {
  BLOCK: 'BLOCK',
  ALLOW_FLAGGED: 'ALLOW_FLAGGED',
} as const;
export type LatePolicy = (typeof LatePolicy)[keyof typeof LatePolicy];

export const QuizAttemptStatus = {
  IN_PROGRESS: 'IN_PROGRESS',
  SUBMITTED: 'SUBMITTED',
  AUTO_SUBMITTED: 'AUTO_SUBMITTED',
} as const;
export type QuizAttemptStatus = (typeof QuizAttemptStatus)[keyof typeof QuizAttemptStatus];

export const AttendanceStatus = {
  PRESENT: 'PRESENT',
  ABSENT: 'ABSENT',
  LATE: 'LATE',
} as const;
export type AttendanceStatus = (typeof AttendanceStatus)[keyof typeof AttendanceStatus];

export const AssessmentType = {
  INTERNAL: 'INTERNAL',
  MIDTERM: 'MIDTERM',
  FINAL: 'FINAL',
} as const;
export type AssessmentType = (typeof AssessmentType)[keyof typeof AssessmentType];

export const GradeSourceType = {
  ASSIGNMENT: 'ASSIGNMENT',
  QUIZ: 'QUIZ',
  ASSESSMENT: 'ASSESSMENT',
} as const;
export type GradeSourceType = (typeof GradeSourceType)[keyof typeof GradeSourceType];

export const AnnouncementAudience = {
  ALL: 'ALL',
  DEPARTMENT: 'DEPARTMENT',
  COURSE: 'COURSE',
} as const;
export type AnnouncementAudience =
  (typeof AnnouncementAudience)[keyof typeof AnnouncementAudience];

export const FeeCategory = {
  SEMESTER: 'SEMESTER',
  EXAM: 'EXAM',
  HOSTEL: 'HOSTEL',
  LIBRARY: 'LIBRARY',
  OTHER: 'OTHER',
} as const;
export type FeeCategory = (typeof FeeCategory)[keyof typeof FeeCategory];

export const FeeInvoiceStatus = {
  DUE: 'DUE',
  PAID: 'PAID',
  OVERDUE: 'OVERDUE',
  CANCELLED: 'CANCELLED',
} as const;
export type FeeInvoiceStatus = (typeof FeeInvoiceStatus)[keyof typeof FeeInvoiceStatus];

export const PaymentStatus = {
  CREATED: 'CREATED',
  CAPTURED: 'CAPTURED',
  FAILED: 'FAILED',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const VerifiedVia = {
  CHECKOUT: 'CHECKOUT',
  WEBHOOK: 'WEBHOOK',
  OFFLINE: 'OFFLINE',
} as const;
export type VerifiedVia = (typeof VerifiedVia)[keyof typeof VerifiedVia];

export const ExamType = {
  INTERNAL: 'INTERNAL',
  MIDTERM: 'MIDTERM',
  FINAL: 'FINAL',
} as const;
export type ExamType = (typeof ExamType)[keyof typeof ExamType];

export const ExamStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const;
export type ExamStatus = (typeof ExamStatus)[keyof typeof ExamStatus];
