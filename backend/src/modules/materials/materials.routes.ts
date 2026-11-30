import { Router } from 'express';
import multer from 'multer';
import { materialFileMetaSchema, materialLinkSchema, Role } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RateLimiterFactory } from '../../middleware/RateLimiterFactory';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { MaterialController } from './materials.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

export class MaterialRouter extends BaseRouter {
  constructor(
    private readonly controller: MaterialController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
    private readonly rateLimiters: RateLimiterFactory,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get('/courses/:courseId', this.auth.authenticate, this.controller.list);

    this.post(
      '/courses/:courseId/link',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.validator.validate({ body: materialLinkSchema }),
      this.controller.createLink,
    );

    this.post(
      '/courses/:courseId/file',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.rateLimiters.uploadLimiter(),
      upload.single('file'),
      this.validator.validate({ body: materialFileMetaSchema }),
      this.controller.uploadFile,
    );

    this.delete(
      '/:id',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.controller.delete,
    );
  }
}
