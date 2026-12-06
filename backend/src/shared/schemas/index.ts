import { z } from 'zod';
import {
  AnnouncementAudience,
  AssessmentType,
  AttendanceStatus,
  ExamType,
  FeeCategory,
  LatePolicy,
  MaterialKind,
  Role,
  UserStatus,
} from '../enums/index';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  sort: z.string().optional(),
  search: z.string().optional(),
});

// Auth
export const loginSchema = z.object({
  identifier: z.string().trim().min(1, 'Email or Student ID is required'),
  password: z.string().min(1, 'Password is required'),
  remember: z.boolean().default(true),
  captchaToken: z.string().optional(),
});

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100),
  email: z.string().trim().email('Valid email is required'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .max(100),
  departmentId: z.string().min(1, 'Department is required'),
  sectionId: z.string().min(1, 'Section is required'),
  rollNumber: z.string().trim().min(3, 'Student ID / Roll number is required').max(30),
  phone: z.string().trim().max(20).optional(),
  captchaToken: z.string().optional(),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email('Valid email is required'),
});

export const resetPasswordSchema = z.object({
  token: z.string().min(1, 'Reset token is required'),
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: z.string().min(8, 'New password must be at least 8 characters').max(100),
});

// Users
export const createUserSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  password: z.string().min(8).max(100),
  role: z.enum([Role.ADMIN, Role.INSTRUCTOR, Role.STUDENT]),
  status: z.enum([UserStatus.PENDING, UserStatus.ACTIVE, UserStatus.SUSPENDED]).optional(),
  departmentId: z.string().nullable().optional(),
  rollNumber: z.string().trim().optional(),
  sectionId: z.string().optional(),
  semester: z.coerce.number().int().min(1).max(12).optional(),
  batchYear: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const updateUserSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  email: z.string().trim().email().optional(),
  role: z.enum([Role.ADMIN, Role.INSTRUCTOR, Role.STUDENT]).optional(),
  status: z.enum([UserStatus.PENDING, UserStatus.ACTIVE, UserStatus.SUSPENDED]).optional(),
  departmentId: z.string().nullable().optional(),
  rollNumber: z.string().trim().optional(),
  sectionId: z.string().optional(),
  semester: z.coerce.number().int().min(1).max(12).optional(),
  batchYear: z.coerce.number().int().min(2000).max(2100).optional(),
});

export const adminResetPasswordSchema = z.object({
  newPassword: z.string().min(8).max(100),
});

// Departments & Sections
export const departmentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  code: z.string().trim().min(2).max(16).toUpperCase(),
});

export const sectionSchema = z.object({
  name: z.string().trim().min(1).max(30),
  departmentId: z.string().min(1),
  semester: z.coerce.number().int().min(1).max(12),
  academicYear: z.string().trim().min(4).max(20),
});

// Courses
export const gradingWeightsSchema = z
  .object({
    assignments: z.coerce.number().min(0).max(100),
    quizzes: z.coerce.number().min(0).max(100),
    internal: z.coerce.number().min(0).max(100),
    final: z.coerce.number().min(0).max(100),
  })
  .refine(
    (w) => Math.abs(w.assignments + w.quizzes + w.internal + w.final - 100) < 0.01,
    { message: 'Grading weights must total 100%' },
  );

export const courseSchema = z.object({
  code: z.string().trim().min(2).max(20).toUpperCase(),
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().max(2000).nullable().optional(),
  credits: z.coerce.number().int().min(1).max(10),
  semester: z.coerce.number().int().min(1).max(12),
  academicYear: z.string().trim().min(4).max(20),
  departmentId: z.string().min(1),
  instructorId: z.string().min(1),
  isOpenForEnrollment: z.boolean().default(true),
  capacity: z.coerce.number().int().min(1).max(500).nullable().optional(),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  gradingWeights: gradingWeightsSchema,
});

// Enrollments
export const enrollSchema = z.object({
  courseId: z.string().min(1),
});

export const bulkEnrollSchema = z.object({
  sectionId: z.string().min(1),
  courseId: z.string().min(1),
});

// Materials
export const materialLinkSchema = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).nullable().optional(),
  kind: z.literal(MaterialKind.LINK),
  url: z.string().url('Must be a valid URL'),
});

export const materialFileMetaSchema = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(1000).nullable().optional(),
});

// Assignments & Submissions
export const assignmentSchema = z.object({
  title: z.string().trim().min(2).max(150),
  description: z.string().trim().max(3000).nullable().optional(),
  dueAt: z.string().min(1),
  maxMarks: z.coerce.number().positive().max(1000),
  latePolicy: z.enum([LatePolicy.BLOCK, LatePolicy.ALLOW_FLAGGED]).default(LatePolicy.BLOCK),
  published: z.boolean().default(true),
});

export const gradeSubmissionSchema = z.object({
  marks: z.coerce.number().min(0),
  feedback: z.string().trim().max(2000).nullable().optional(),
});

// Quizzes
export const questionInputSchema = z.object({
  text: z.string().trim().min(2).max(1000),
  options: z.array(z.string().trim().min(1)).min(2).max(6),
  correctIndex: z.coerce.number().int().min(0),
  marks: z.coerce.number().positive().max(100),
  order: z.coerce.number().int().min(0),
});

export const quizSchema = z.object({
  title: z.string().trim().min(2).max(150),
  instructions: z.string().trim().max(2000).nullable().optional(),
  timeLimitMinutes: z.coerce.number().int().min(1).max(300),
  opensAt: z.string().min(1),
  closesAt: z.string().min(1),
  published: z.boolean().default(false),
  shuffleQuestions: z.boolean().default(false),
  questions: z.array(questionInputSchema).min(1),
});

export const submitQuizSchema = z.object({
  answers: z.record(z.string(), z.number().int().min(0)),
});

// Attendance
export const markAttendanceSchema = z.object({
  records: z
    .array(
      z.object({
        studentId: z.string().min(1),
        status: z.enum([AttendanceStatus.PRESENT, AttendanceStatus.ABSENT, AttendanceStatus.LATE]),
      }),
    )
    .min(1),
});

// Assessments & Grades
export const assessmentSchema = z.object({
  title: z.string().trim().min(2).max(150),
  type: z.enum([AssessmentType.INTERNAL, AssessmentType.MIDTERM, AssessmentType.FINAL]),
  maxMarks: z.coerce.number().positive().max(1000),
  heldOn: z.string().min(1),
});

export const enterGradesSchema = z.object({
  entries: z
    .array(
      z.object({
        studentId: z.string().min(1),
        marks: z.coerce.number().min(0),
      }),
    )
    .min(1),
});

export const releaseGradesSchema = z.object({
  sourceType: z.enum(['ASSIGNMENT', 'QUIZ', 'ASSESSMENT']),
  sourceId: z.string().min(1),
  released: z.boolean(),
});

// Announcements
export const announcementSchema = z.object({
  title: z.string().trim().min(2).max(150),
  body: z.string().trim().min(2).max(5000),
  audience: z.enum([
    AnnouncementAudience.ALL,
    AnnouncementAudience.DEPARTMENT,
    AnnouncementAudience.COURSE,
  ]),
  departmentId: z.string().nullable().optional(),
  courseId: z.string().nullable().optional(),
  pinned: z.boolean().default(false),
});

// Fees & Payments
export const feeStructureSchema = z.object({
  name: z.string().trim().min(2).max(150),
  category: z.enum([
    FeeCategory.SEMESTER,
    FeeCategory.EXAM,
    FeeCategory.HOSTEL,
    FeeCategory.LIBRARY,
    FeeCategory.OTHER,
  ]),
  amountPaise: z.coerce.number().int().positive(),
  departmentId: z.string().nullable().optional(),
  semester: z.coerce.number().int().min(1).max(12).nullable().optional(),
  academicYear: z.string().trim().min(4).max(20),
  dueDate: z.string().min(1),
  lateFinePaisePerDay: z.coerce.number().int().min(0).nullable().optional(),
  lateFineCapPaise: z.coerce.number().int().min(0).nullable().optional(),
  description: z.string().trim().max(500).nullable().optional(),
  /** Restrict to these sections (empty/omitted = everyone in the department/semester) */
  sectionIds: z.array(z.string().min(1)).max(50).optional(),
  /** Restrict to these students by roll number */
  rollNumbers: z.array(z.string().trim().min(1)).max(500).optional(),
  /** Create the invoices straight away */
  issueNow: z.boolean().optional(),
});

export const recordOfflinePaymentSchema = z.object({
  method: z.enum(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'DD', 'UPI']),
  reference: z.string().trim().max(100).optional(),
  paidOn: z.string().optional(),
});

export const createPaymentOrderSchema = z.object({
  invoiceId: z.string().min(1),
});

export const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

// Timetable & Exams
export const timetableSlotSchema = z.object({
  sectionId: z.string().min(1),
  courseId: z.string().min(1),
  dayOfWeek: z.coerce.number().int().min(1).max(6),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  room: z.string().trim().min(1).max(40),
});

export const examScheduleSchema = z.object({
  courseId: z.string().min(1),
  type: z.enum([ExamType.INTERNAL, ExamType.MIDTERM, ExamType.FINAL]),
  date: z.string().min(1),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/, 'Use HH:MM format'),
  room: z.string().trim().min(1).max(40),
});

export const reviewExamSchema = z.object({
  note: z.string().trim().max(300).optional(),
});

// Profile
export const updateProfileSchema = z.object({
  phone: z.string().trim().max(20).nullable().optional(),
  dob: z.string().nullable().optional(),
  address: z.string().trim().max(300).nullable().optional(),
  guardianName: z.string().trim().max(100).nullable().optional(),
  guardianPhone: z.string().trim().max(20).nullable().optional(),
  guardianRelation: z.string().trim().max(50).nullable().optional(),
});

// Holidays
export const holidaySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  name: z.string().trim().min(2).max(160),
  category: z.enum(['NATIONAL', 'STATE', 'UNIVERSITY', 'SECTIONAL']),
  description: z.string().trim().max(500).optional().nullable(),
});
