import { Router } from 'express';
import { examScheduleSchema, reviewExamSchema, Role } from '../../shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { ExamController } from './exams.controller';

export class ExamRouter extends BaseRouter {
  constructor(
    private readonly controller: ExamController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get('/', this.auth.authenticate, this.controller.list);
    // Teachers propose exam dates for their own subjects
    this.post(
      '/',
      this.auth.authenticate,
      this.roleGuard.allow(Role.INSTRUCTOR),
      this.validator.validate({ body: examScheduleSchema }),
      this.controller.propose,
    );
    // Admins approve (publish to students) or reject
    this.post(
      '/:id/approve',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN),
      this.validator.validate({ body: reviewExamSchema }),
      this.controller.approve,
    );
    this.post(
      '/:id/reject',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN),
      this.validator.validate({ body: reviewExamSchema }),
      this.controller.reject,
    );
    this.delete(
      '/:id',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.controller.delete,
    );
  }
}
