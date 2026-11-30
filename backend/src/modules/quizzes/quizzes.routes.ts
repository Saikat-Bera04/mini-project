import { Router } from 'express';
import { quizSchema, Role, submitQuizSchema } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { QuizController } from './quizzes.controller';

export class QuizRouter extends BaseRouter {
  constructor(
    private readonly controller: QuizController,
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
      this.validator.validate({ body: quizSchema }),
      this.controller.create,
    );

    this.delete(
      '/:id',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.controller.delete,
    );

    this.post(
      '/:id/start',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.controller.start,
    );

    this.get(
      '/:id/attempt',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.controller.getAttempt,
    );

    this.patch(
      '/:id/attempt',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.validator.validate({ body: submitQuizSchema }),
      this.controller.saveProgress,
    );

    this.post(
      '/:id/submit',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.validator.validate({ body: submitQuizSchema }),
      this.controller.submit,
    );
  }
}
