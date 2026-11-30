import { Router } from 'express';
import { courseSchema, paginationQuerySchema, Role } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { CourseController } from './courses.controller';

export class CourseRouter extends BaseRouter {
  constructor(
    private readonly controller: CourseController,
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

    this.get('/:id', this.auth.authenticate, this.controller.getById);

    this.get(
      '/:id/students',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.controller.listStudents,
    );

    this.post(
      '/',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.validator.validate({ body: courseSchema }),
      this.controller.create,
    );

    this.patch(
      '/:id',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.validator.validate({ body: courseSchema.partial() }),
      this.controller.update,
    );

    this.delete(
      '/:id',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN),
      this.controller.delete,
    );
  }
}
