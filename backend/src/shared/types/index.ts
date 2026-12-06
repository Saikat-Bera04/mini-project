import type {
  AnnouncementAudience,
  AssessmentType,
  AttendanceStatus,
  EnrollmentStatus,
  ExamType,
  FeeCategory,
  FeeInvoiceStatus,
  GradeSourceType,
  LatePolicy,
  MaterialKind,
  PaymentStatus,
  QuizAttemptStatus,
  Role,
  UserStatus,
  VerifiedVia,
  ExamStatus,
} from '../enums/index';

export interface PaginationMeta {
  page: number;
  pageSize: number;
  total: number;
}

export interface ApiResponse<T> {
  data: T;
}

export interface PaginatedResponse<T> {
  data: T[];
  meta: PaginationMeta;
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: Record<string, string[]>;
}

export interface ApiErrorResponse {
  error: ApiErrorBody;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  departmentId: string | null;
  rollNumber?: string | null;
}

export interface DepartmentDto {
  id: string;
  name: string;
  code: string;
  createdAt: string;
  updatedAt: string;
}

export interface SectionDto {
  id: string;
  name: string;
  departmentId: string;
  departmentName?: string;
  semester: number;
  academicYear: string;
}

export interface StudentProfileDto {
  id: string;
  userId: string;
  rollNumber: string;
  sectionId: string;
  sectionName?: string;
  departmentName?: string;
  semester: number;
  batchYear: number;
  photoKey: string | null;
  phone: string | null;
  dob: string | null;
  address: string | null;
  guardianName: string | null;
  guardianPhone: string | null;
  guardianRelation: string | null;
}

export interface UserDto {
  id: string;
  name: string;
  email: string;
  role: Role;
  status: UserStatus;
  departmentId: string | null;
  departmentName?: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  studentProfile?: StudentProfileDto | null;
}

export interface GradingWeights {
  assignments: number;
  quizzes: number;
  internal: number;
  final: number;
}

export interface CourseDto {
  id: string;
  code: string;
  name: string;
  description: string | null;
  credits: number;
  semester: number;
  academicYear: string;
  departmentId: string;
  departmentName?: string;
  instructorId: string;
  instructorName?: string;
  isOpenForEnrollment: boolean;
  capacity: number | null;
  enrolledCount?: number;
  startDate: string;
  endDate: string;
  gradingWeights: GradingWeights;
  colorBlock?: string;
}

export interface EnrollmentDto {
  id: string;
  studentId: string;
  studentName?: string;
  rollNumber?: string;
  courseId: string;
  courseCode?: string;
  courseName?: string;
  status: EnrollmentStatus;
  createdAt: string;
}

export interface MaterialDto {
  id: string;
  courseId: string;
  title: string;
  description: string | null;
  kind: MaterialKind;
  fileKey: string | null;
  fileName: string | null;
  mimeType: string | null;
  sizeBytes: number | null;
  url: string | null;
  uploadedById: string;
  createdAt: string;
}

export interface AssignmentDto {
  id: string;
  courseId: string;
  courseCode?: string;
  courseName?: string;
  title: string;
  description: string | null;
  dueAt: string;
  maxMarks: number;
  attachmentKey: string | null;
  latePolicy: LatePolicy;
  published: boolean;
  createdAt: string;
}

export interface SubmissionDto {
  id: string;
  assignmentId: string;
  studentId: string;
  studentName?: string;
  rollNumber?: string;
  fileKey: string;
  fileName: string;
  submittedAt: string;
  isLate: boolean;
  marks: number | null;
  feedback: string | null;
  gradedAt: string | null;
  gradedById: string | null;
}

export interface QuestionPublicDto {
  id: string;
  text: string;
  options: string[];
  marks: number;
  order: number;
}

export interface QuestionAdminDto extends QuestionPublicDto {
  correctIndex: number;
}

export interface QuizDto {
  id: string;
  courseId: string;
  courseCode?: string;
  courseName?: string;
  title: string;
  instructions: string | null;
  timeLimitMinutes: number;
  opensAt: string;
  closesAt: string;
  totalMarks: number;
  published: boolean;
  shuffleQuestions: boolean;
  questionCount?: number;
  myAttempt?: QuizAttemptDto | null;
}

export interface QuizAttemptDto {
  id: string;
  quizId: string;
  studentId: string;
  startedAt: string;
  deadlineAt: string;
  submittedAt: string | null;
  answers: Record<string, number>;
  score: number | null;
  status: QuizAttemptStatus;
  remainingSeconds?: number;
}

export interface AttendanceSummaryDto {
  courseId: string;
  courseCode: string;
  courseName: string;
  present: number;
  late: number;
  absent: number;
  total: number;
  percent: number;
  belowThreshold: boolean;
}

export interface AttendanceRecordDto {
  id: string;
  courseId: string;
  studentId: string;
  studentName?: string;
  rollNumber?: string;
  date: string;
  status: AttendanceStatus;
}

export interface AssessmentDto {
  id: string;
  courseId: string;
  title: string;
  type: AssessmentType;
  maxMarks: number;
  heldOn: string;
}

export interface GradeDto {
  id: string;
  studentId: string;
  courseId: string;
  sourceType: GradeSourceType;
  sourceId: string;
  sourceTitle?: string;
  marks: number;
  maxMarks: number;
  released: boolean;
}

export interface CourseResultDto {
  id: string;
  studentId: string;
  courseId: string;
  courseCode?: string;
  courseName?: string;
  totalPercent: number;
  letter: string;
  gradePoint: number;
  credits: number;
  semester: number;
  finalizedAt: string | null;
}

export interface NotificationDto {
  id: string;
  userId: string;
  type: string;
  title: string;
  body: string;
  link: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface AnnouncementDto {
  id: string;
  authorId: string;
  authorName?: string;
  title: string;
  body: string;
  audience: AnnouncementAudience;
  departmentId: string | null;
  departmentName?: string | null;
  courseId: string | null;
  courseName?: string | null;
  pinned: boolean;
  publishedAt: string;
}

export interface FeeStructureDto {
  id: string;
  name: string;
  category: FeeCategory;
  amountPaise: number;
  departmentId: string | null;
  departmentName?: string | null;
  semester: number | null;
  academicYear: string;
  dueDate: string;
  lateFinePaisePerDay: number | null;
  lateFineCapPaise: number | null;
  description?: string | null;
  sectionIds?: string[];
  sectionNames?: string[];
  studentCount?: number;
  /** Who the fee is for, in words: "All students", "Sections A1, A2", "3 students" */
  audience?: string;
  stats?: { issued: number; paid: number; cancelled: number; collectedPaise: number };
}

export interface FeeInvoiceDto {
  id: string;
  studentId: string;
  studentName?: string;
  rollNumber?: string;
  sectionName?: string;
  feeStructureId: string;
  feeName?: string;
  category?: FeeCategory;
  amountPaise: number;
  lateFinePaise: number;
  totalPaise: number;
  status: FeeInvoiceStatus;
  dueDate: string;
  paidAt: string | null;
  payment?: PaymentDto | null;
}

export interface PaymentDto {
  id: string;
  invoiceId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  amountPaise: number;
  status: PaymentStatus;
  method: string | null;
  receiptNumber: string | null;
  verifiedVia: VerifiedVia | null;
  createdAt: string;
}

export interface TimetableSlotDto {
  id: string;
  sectionId: string;
  sectionName?: string;
  courseId: string;
  courseCode?: string;
  courseName?: string;
  instructorName?: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  room: string;
}

export interface ExamScheduleDto {
  id: string;
  courseId: string;
  courseCode?: string;
  courseName?: string;
  type: ExamType;
  date: string;
  startTime: string;
  endTime: string;
  room: string;
  status: ExamStatus;
  /** Teacher who proposed the date */
  requestedByName?: string | null;
  reviewedByName?: string | null;
  reviewedAt?: string | null;
  /** Admin's reason when rejecting */
  reviewNote?: string | null;
  /** Lead teacher of the course, for the admin approval list */
  teacherName?: string | null;
}

export interface AuditLogDto {
  id: string;
  actorId: string;
  actorName?: string;
  action: string;
  entity: string;
  entityId: string;
  before: unknown;
  after: unknown;
  ip: string | null;
  createdAt: string;
}

export type HolidayCategory = 'NATIONAL' | 'STATE' | 'UNIVERSITY' | 'SECTIONAL';

export interface HolidayDto {
  id: string;
  date: string; // YYYY-MM-DD
  name: string;
  category: HolidayCategory;
  description: string | null;
  year: number;
}
