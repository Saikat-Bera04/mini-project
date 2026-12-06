import { Env } from './config/Env';
import { DomainEventBus } from './core/BaseService';
import { SystemClock, type IClock } from './core/Clock';
import { GeminiClient } from './infrastructure/ai/GeminiClient';
import { AuditLogger } from './infrastructure/audit/AuditLogger';
import { RecaptchaVerifier } from './infrastructure/captcha/RecaptchaVerifier';
import { PrismaProvider } from './infrastructure/database/PrismaProvider';
import { FileValidator } from './infrastructure/files/FileValidator';
import { Logger } from './infrastructure/logger/Logger';
import { ConsoleMailer } from './infrastructure/mail/ConsoleMailer';
import type { IMailer } from './infrastructure/mail/IMailer';
import { SmtpMailer } from './infrastructure/mail/SmtpMailer';
import type { IPaymentGateway } from './infrastructure/payments/IPaymentGateway';
import { RazorpayGateway } from './infrastructure/payments/RazorpayGateway';
import { PdfService } from './infrastructure/pdf/PdfService';
import { PasswordHasher } from './infrastructure/security/PasswordHasher';
import { TokenService } from './infrastructure/security/TokenService';
import type { IStorageProvider } from './infrastructure/storage/IStorageProvider';
import { LocalStorageProvider } from './infrastructure/storage/LocalStorageProvider';
import { AuthMiddleware } from './middleware/AuthMiddleware';
import { CsrfMiddleware } from './middleware/CsrfMiddleware';
import { ErrorHandler } from './middleware/ErrorHandler';
import { OwnershipGuard } from './middleware/OwnershipGuard';
import { RateLimiterFactory } from './middleware/RateLimiterFactory';
import { RoleGuard } from './middleware/RoleGuard';
import { ValidationMiddleware } from './middleware/ValidationMiddleware';

import { AnnouncementController } from './modules/announcements/announcements.controller';
import { AnnouncementRepository } from './modules/announcements/announcements.repository';
import { AnnouncementRouter } from './modules/announcements/announcements.routes';
import { AnnouncementService } from './modules/announcements/announcements.service';
import { AssignmentController } from './modules/assignments/assignments.controller';
import { AssignmentRepository } from './modules/assignments/assignments.repository';
import { AssignmentRouter } from './modules/assignments/assignments.routes';
import { AssignmentService } from './modules/assignments/assignments.service';
import { AttendanceController } from './modules/attendance/attendance.controller';
import { AttendanceRepository } from './modules/attendance/attendance.repository';
import { AttendanceRouter } from './modules/attendance/attendance.routes';
import { AttendanceService } from './modules/attendance/attendance.service';
import { AuthController } from './modules/auth/auth.controller';
import { AuthRepository } from './modules/auth/auth.repository';
import { AuthRouter } from './modules/auth/auth.routes';
import { AuthService } from './modules/auth/auth.service';
import { CourseController } from './modules/courses/courses.controller';
import { CourseRepository } from './modules/courses/courses.repository';
import { CourseRouter } from './modules/courses/courses.routes';
import { CourseService } from './modules/courses/courses.service';
import { DashboardController } from './modules/dashboard/dashboard.controller';
import { DashboardRepository } from './modules/dashboard/dashboard.repository';
import { DashboardRouter } from './modules/dashboard/dashboard.routes';
import { DashboardService } from './modules/dashboard/dashboard.service';
import { DepartmentController } from './modules/departments/departments.controller';
import { DepartmentRepository } from './modules/departments/departments.repository';
import { DepartmentRouter } from './modules/departments/departments.routes';
import { DepartmentService } from './modules/departments/departments.service';
import { EnrollmentController } from './modules/enrollments/enrollments.controller';
import { EnrollmentRepository } from './modules/enrollments/enrollments.repository';
import { EnrollmentRouter } from './modules/enrollments/enrollments.routes';
import { EnrollmentService } from './modules/enrollments/enrollments.service';
import { ExamController } from './modules/exams/exams.controller';
import { ExamRepository } from './modules/exams/exams.repository';
import { ExamRouter } from './modules/exams/exams.routes';
import { ExamService } from './modules/exams/exams.service';
import { FeeController } from './modules/fees/fees.controller';
import { FeeRepository } from './modules/fees/fees.repository';
import { FeeRouter } from './modules/fees/fees.routes';
import { FeeService } from './modules/fees/fees.service';
import { FileController } from './modules/files/files.controller';
import { FileRouter } from './modules/files/files.routes';
import { FileService } from './modules/files/files.service';
import { HolidayController } from './modules/holidays/holidays.controller';
import { HolidayRepository } from './modules/holidays/holidays.repository';
import { HolidayRouter } from './modules/holidays/holidays.routes';
import { HolidayService } from './modules/holidays/holidays.service';
import { GradeController } from './modules/grades/grades.controller';
import { GradeRepository } from './modules/grades/grades.repository';
import { GradeRouter } from './modules/grades/grades.routes';
import { GradeService } from './modules/grades/grades.service';
import { MaterialController } from './modules/materials/materials.controller';
import { MaterialRepository } from './modules/materials/materials.repository';
import { MaterialRouter } from './modules/materials/materials.routes';
import { MaterialService } from './modules/materials/materials.service';
import { NotificationController } from './modules/notifications/notifications.controller';
import { NotificationRepository } from './modules/notifications/notifications.repository';
import { NotificationRouter } from './modules/notifications/notifications.routes';
import { NotificationService } from './modules/notifications/notifications.service';
import { PaymentController } from './modules/payments/payments.controller';
import { PaymentRepository } from './modules/payments/payments.repository';
import { PaymentRouter } from './modules/payments/payments.routes';
import { PaymentService } from './modules/payments/payments.service';
import { ProfileController } from './modules/profiles/profiles.controller';
import { ProfileRepository } from './modules/profiles/profiles.repository';
import { ProfileRouter } from './modules/profiles/profiles.routes';
import { ProfileService } from './modules/profiles/profiles.service';
import { QuizController } from './modules/quizzes/quizzes.controller';
import { QuizRepository } from './modules/quizzes/quizzes.repository';
import { QuizRouter } from './modules/quizzes/quizzes.routes';
import { QuizService } from './modules/quizzes/quizzes.service';
import { ReportController } from './modules/reports/reports.controller';
import { ReportRepository } from './modules/reports/reports.repository';
import { ReportRouter } from './modules/reports/reports.routes';
import { ReportService } from './modules/reports/reports.service';
import { SectionController } from './modules/sections/sections.controller';
import { SectionRepository } from './modules/sections/sections.repository';
import { SectionRouter } from './modules/sections/sections.routes';
import { SectionService } from './modules/sections/sections.service';
import { SubmissionController } from './modules/submissions/submissions.controller';
import { SubmissionRepository } from './modules/submissions/submissions.repository';
import { SubmissionRouter } from './modules/submissions/submissions.routes';
import { SubmissionService } from './modules/submissions/submissions.service';
import { TimetableController } from './modules/timetable/timetable.controller';
import { TimetableRepository } from './modules/timetable/timetable.repository';
import { TimetableRouter } from './modules/timetable/timetable.routes';
import { TimetableService } from './modules/timetable/timetable.service';
import { UserController } from './modules/users/users.controller';
import { UserRepository } from './modules/users/users.repository';
import { UserRouter } from './modules/users/users.routes';
import { UserService } from './modules/users/users.service';

export class Container {
  readonly env: Env;
  readonly logger: Logger;
  readonly prismaProvider: PrismaProvider;
  readonly clock: IClock;
  readonly eventBus: DomainEventBus;
  readonly auditLogger: AuditLogger;
  readonly passwordHasher: PasswordHasher;
  readonly tokenService: TokenService;
  readonly mailer: IMailer;
  readonly recaptcha: RecaptchaVerifier;
  readonly storage: IStorageProvider;
  readonly paymentGateway: IPaymentGateway;
  readonly pdfService: PdfService;
  readonly fileValidator: FileValidator;

  // Middleware
  readonly authMiddleware: AuthMiddleware;
  readonly roleGuard: RoleGuard;
  readonly ownershipGuard: OwnershipGuard;
  readonly csrfMiddleware: CsrfMiddleware;
  readonly validator: ValidationMiddleware;
  readonly rateLimiters: RateLimiterFactory;
  readonly errorHandler: ErrorHandler;

  // Routers
  readonly authRouter: AuthRouter;
  readonly userRouter: UserRouter;
  readonly departmentRouter: DepartmentRouter;
  readonly holidayRouter: HolidayRouter;
  readonly sectionRouter: SectionRouter;
  readonly courseRouter: CourseRouter;
  readonly enrollmentRouter: EnrollmentRouter;
  readonly materialRouter: MaterialRouter;
  readonly fileRouter: FileRouter;
  readonly assignmentRouter: AssignmentRouter;
  readonly submissionRouter: SubmissionRouter;
  readonly quizRouter: QuizRouter;
  readonly attendanceRouter: AttendanceRouter;
  readonly gradeRouter: GradeRouter;
  readonly notificationRouter: NotificationRouter;
  readonly announcementRouter: AnnouncementRouter;
  readonly feeRouter: FeeRouter;
  readonly paymentRouter: PaymentRouter;
  readonly timetableRouter: TimetableRouter;
  readonly examRouter: ExamRouter;
  readonly profileRouter: ProfileRouter;
  readonly reportRouter: ReportRouter;
  readonly dashboardRouter: DashboardRouter;

  constructor(env?: Env) {
    this.env = env ?? new Env();
    this.logger = new Logger(this.env.isProduction);
    this.prismaProvider = new PrismaProvider();
    this.clock = new SystemClock();
    this.eventBus = new DomainEventBus();

    const prisma = this.prismaProvider.client;
    this.auditLogger = new AuditLogger(prisma);
    this.passwordHasher = new PasswordHasher();
    this.tokenService = new TokenService(this.env.authSecret, this.env.refreshSecret);
    this.mailer = this.env.smtpUrl
      ? new SmtpMailer(this.env.smtpUrl)
      : new ConsoleMailer(this.logger.instance);
    this.recaptcha = new RecaptchaVerifier(this.env.recaptchaSecretKey, this.logger.instance);
    this.storage = new LocalStorageProvider(this.env.uploadDir);
    this.paymentGateway = new RazorpayGateway(
      this.env.razorpayKeyId,
      this.env.razorpayKeySecret,
      this.env.razorpayWebhookSecret,
    );
    this.pdfService = new PdfService();
    this.fileValidator = new FileValidator();

    this.authMiddleware = new AuthMiddleware(this.tokenService);
    this.roleGuard = new RoleGuard();
    this.ownershipGuard = new OwnershipGuard(prisma);
    this.csrfMiddleware = new CsrfMiddleware(this.env.isProduction);
    this.validator = new ValidationMiddleware();
    this.rateLimiters = new RateLimiterFactory(this.env.nodeEnv);
    this.errorHandler = new ErrorHandler(this.logger.instance);

    // Notifications (registers eventBus listeners)
    const notificationService = new NotificationService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new NotificationRepository(prisma),
    );
    this.notificationRouter = new NotificationRouter(
      new NotificationController(notificationService),
      this.authMiddleware,
      this.validator,
    );

    // Auth
    const authService = new AuthService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new AuthRepository(prisma),
      this.passwordHasher,
      this.tokenService,
      this.mailer,
      this.recaptcha,
      this.env.frontendUrl,
    );
    this.authRouter = new AuthRouter(
      new AuthController(authService, this.env.isProduction),
      this.authMiddleware,
      this.csrfMiddleware,
      this.validator,
      this.rateLimiters,
    );

    // Users
    const userService = new UserService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new UserRepository(prisma),
      this.passwordHasher,
    );
    this.userRouter = new UserRouter(
      new UserController(userService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    // Departments & Sections
    const departmentService = new DepartmentService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new DepartmentRepository(prisma),
    );
    this.departmentRouter = new DepartmentRouter(
      new DepartmentController(departmentService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    this.holidayRouter = new HolidayRouter(
      new HolidayController(
        new HolidayService(this.clock, this.auditLogger, this.eventBus, new HolidayRepository(prisma)),
      ),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    const sectionService = new SectionService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new SectionRepository(prisma),
    );
    this.sectionRouter = new SectionRouter(
      new SectionController(sectionService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    // Courses & Enrollments
    const courseService = new CourseService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new CourseRepository(prisma),
    );
    this.courseRouter = new CourseRouter(
      new CourseController(courseService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    const enrollmentService = new EnrollmentService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new EnrollmentRepository(prisma),
    );
    this.enrollmentRouter = new EnrollmentRouter(
      new EnrollmentController(enrollmentService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    // Materials & Files
    const materialService = new MaterialService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new MaterialRepository(prisma),
      this.ownershipGuard,
      this.storage,
      this.fileValidator,
    );
    this.materialRouter = new MaterialRouter(
      new MaterialController(materialService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
      this.rateLimiters,
    );

    const fileService = new FileService(prisma, this.storage, this.ownershipGuard);
    this.fileRouter = new FileRouter(new FileController(fileService), this.authMiddleware);

    // Assignments & Submissions
    const assignmentService = new AssignmentService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new AssignmentRepository(prisma),
      this.ownershipGuard,
    );
    this.assignmentRouter = new AssignmentRouter(
      new AssignmentController(assignmentService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    const submissionService = new SubmissionService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new SubmissionRepository(prisma),
      this.ownershipGuard,
      this.storage,
      this.fileValidator,
    );
    this.submissionRouter = new SubmissionRouter(
      new SubmissionController(submissionService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
      this.rateLimiters,
    );

    // Quizzes
    const quizService = new QuizService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new QuizRepository(prisma),
      this.ownershipGuard,
    );
    this.quizRouter = new QuizRouter(
      new QuizController(quizService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    // Attendance & Grades
    const attendanceService = new AttendanceService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new AttendanceRepository(prisma),
      this.ownershipGuard,
      new GeminiClient(this.env.geminiApiKey, this.env.geminiModel),
    );
    this.attendanceRouter = new AttendanceRouter(
      new AttendanceController(attendanceService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    const gradeService = new GradeService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new GradeRepository(prisma),
      this.ownershipGuard,
      this.pdfService,
    );
    this.gradeRouter = new GradeRouter(
      new GradeController(gradeService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    // Announcements
    const announcementService = new AnnouncementService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new AnnouncementRepository(prisma),
      this.ownershipGuard,
    );
    this.announcementRouter = new AnnouncementRouter(
      new AnnouncementController(announcementService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    // Fees & Payments
    const feeService = new FeeService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new FeeRepository(prisma),
    );
    this.feeRouter = new FeeRouter(
      new FeeController(feeService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    const paymentService = new PaymentService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new PaymentRepository(prisma),
      this.paymentGateway,
      this.pdfService,
    );
    this.paymentRouter = new PaymentRouter(
      new PaymentController(paymentService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    // Timetable, Exams, Profiles, Reports, Dashboard
    const timetableService = new TimetableService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new TimetableRepository(prisma),
    );
    this.timetableRouter = new TimetableRouter(
      new TimetableController(timetableService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    const examService = new ExamService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new ExamRepository(prisma),
      this.ownershipGuard,
    );
    this.examRouter = new ExamRouter(
      new ExamController(examService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
    );

    const profileService = new ProfileService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new ProfileRepository(prisma),
      this.storage,
      this.fileValidator,
    );
    this.profileRouter = new ProfileRouter(
      new ProfileController(profileService),
      this.authMiddleware,
      this.roleGuard,
      this.validator,
      this.rateLimiters,
    );

    const reportService = new ReportService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new ReportRepository(prisma),
      this.pdfService,
    );
    this.reportRouter = new ReportRouter(
      new ReportController(reportService),
      this.authMiddleware,
      this.roleGuard,
    );

    const dashboardService = new DashboardService(
      this.clock,
      this.auditLogger,
      this.eventBus,
      new DashboardRepository(prisma),
    );
    this.dashboardRouter = new DashboardRouter(
      new DashboardController(dashboardService),
      this.authMiddleware,
    );
  }
}
