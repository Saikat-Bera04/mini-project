import { Router } from 'express';
import { bulkEnrollSchema, enrollSchema, paginationQuerySchema, Role } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { EnrollmentController } from './enrollments.controller';

export class EnrollmentRouter extends BaseRouter {
  constructor(
    private readonly controller: EnrollmentController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get(
      '/',
      this.auth.authenticate,
      this.validator.validate({ query: paginationQuerySchema }),
      this.controller.list,
    );

    this.post(
      '/',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.validator.validate({ body: enrollSchema }),
      this.controller.enroll,
    );

    this.delete(
      '/:courseId',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.controller.drop,
    );

    this.post(
      '/bulk',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN),
      this.validator.validate({ body: bulkEnrollSchema }),
      this.controller.bulkEnroll,
    );
  }
}
