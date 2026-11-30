import { Role } from '@portal/shared';
import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import { Pagination } from '../../core/Pagination';
import type { EnrollmentService } from './enrollments.service';

export class EnrollmentController extends BaseController {
  constructor(private readonly service: EnrollmentService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const studentId =
      req.user!.role === Role.STUDENT
        ? req.user!.id
        : typeof req.query.studentId === 'string'
          ? req.query.studentId
          : undefined;
    const { items, total } = await this.service.list(pagination, { studentId, courseId });
    this.paginated(res, items, total, pagination);
  });

  enroll = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.enrollStudent(req.user!.id, req.body.courseId);
    this.created(res, item);
  });

  drop = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.dropStudent(req.user!.id, this.param(req, 'courseId'));
    this.ok(res, item);
  });

  bulkEnroll = this.handle(async (req: Request, res: Response) => {
    const result = await this.service.bulkEnrollSection(
      req.user!.id,
      req.body.sectionId,
      req.body.courseId,
      req.ip ?? null,
    );
    this.ok(res, result);
  });
}
