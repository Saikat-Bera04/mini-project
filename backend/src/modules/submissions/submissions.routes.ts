import { Router } from 'express';
import multer from 'multer';
import { gradeSubmissionSchema, Role } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RateLimiterFactory } from '../../middleware/RateLimiterFactory';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { SubmissionController } from './submissions.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

export class SubmissionRouter extends BaseRouter {
  constructor(
    private readonly controller: SubmissionController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
    private readonly rateLimiters: RateLimiterFactory,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get(
      '/assignments/:assignmentId/me',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.controller.mySubmission,
    );

    this.get(
      '/assignments/:assignmentId/matrix',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.controller.matrix,
    );

    this.post(
      '/assignments/:assignmentId',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.rateLimiters.uploadLimiter(),
      upload.single('file'),
      this.controller.submit,
    );

    this.patch(
      '/:id/grade',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.validator.validate({ body: gradeSubmissionSchema }),
      this.controller.grade,
    );
  }
}
