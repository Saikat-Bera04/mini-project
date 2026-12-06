import cookieParser from 'cookie-parser';
import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import type { Container } from './container';

export class App {
  readonly express: Express;

  constructor(private readonly container: Container) {
    this.express = express();
    this.configureMiddleware();
    this.configureRoutes();
    this.configureErrorHandling();
  }

  private configureMiddleware(): void {
    this.express.set('trust proxy', 1);
    this.express.use(helmet());
    this.express.use(
      cors({
        origin: this.container.env.frontendUrl,
        credentials: true,
      }),
    );
    this.express.use(cookieParser());

    // Raw body parser for Razorpay webhook signature verification before JSON parser
    this.express.use(
      '/api/payments/webhook',
      express.raw({ type: 'application/json' }),
    );
    this.express.use(express.json({ limit: '1mb' }));
    this.express.use(this.container.csrfMiddleware.protect);
  }

  private configureRoutes(): void {
    this.express.get('/api/health', (_req, res) => {
      res.status(200).json({ data: { ok: true, timestamp: new Date().toISOString() } });
    });

    this.express.use('/api/auth', this.container.authRouter.router);
    this.express.use('/api/users', this.container.userRouter.router);
    this.express.use('/api/departments', this.container.departmentRouter.router);
    this.express.use('/api/holidays', this.container.holidayRouter.router);
    this.express.use('/api/sections', this.container.sectionRouter.router);
    this.express.use('/api/courses', this.container.courseRouter.router);
    this.express.use('/api/enrollments', this.container.enrollmentRouter.router);
    this.express.use('/api/materials', this.container.materialRouter.router);
    this.express.use('/api/files', this.container.fileRouter.router);
    this.express.use('/api/assignments', this.container.assignmentRouter.router);
    this.express.use('/api/submissions', this.container.submissionRouter.router);
    this.express.use('/api/quizzes', this.container.quizRouter.router);
    this.express.use('/api/attendance', this.container.attendanceRouter.router);
    this.express.use('/api/grades', this.container.gradeRouter.router);
    this.express.use('/api/notifications', this.container.notificationRouter.router);
    this.express.use('/api/announcements', this.container.announcementRouter.router);
    this.express.use('/api/fees', this.container.feeRouter.router);
    this.express.use('/api/payments', this.container.paymentRouter.router);
    this.express.use('/api/timetable', this.container.timetableRouter.router);
    this.express.use('/api/exams', this.container.examRouter.router);
    this.express.use('/api/profiles', this.container.profileRouter.router);
    this.express.use('/api/reports', this.container.reportRouter.router);
    this.express.use('/api/dashboard', this.container.dashboardRouter.router);
  }

  private configureErrorHandling(): void {
    this.express.use(this.container.errorHandler.handle);
  }

  listen(): void {
    const port = this.container.env.port;
    this.express.listen(port, () => {
      this.container.logger.instance.info(`Backend listening on http://localhost:${port}`);
    });
  }
}
