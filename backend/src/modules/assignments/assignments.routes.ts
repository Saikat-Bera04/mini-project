import { Router } from 'express';
import { assignmentSchema, Role } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { AssignmentController } from './assignments.controller';

export class AssignmentRouter extends BaseRouter {
  constructor(
    private readonly controller: AssignmentController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get('/courses/:courseId', this.auth.authenticate, this.controller.listByCourse);
    this.get('/:id', this.auth.authenticate, this.controller.getById);

    this.post(
      '/courses/:courseId',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.validator.validate({ body: assignmentSchema }),
      this.controller.create,
    );

    this.patch(
      '/:id',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.validator.validate({ body: assignmentSchema.partial() }),
      this.controller.update,
    );

    this.delete(
      '/:id',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.controller.delete,
    );
  }
}
