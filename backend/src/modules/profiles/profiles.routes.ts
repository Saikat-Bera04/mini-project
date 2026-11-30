import { Router } from 'express';
import multer from 'multer';
import { Role, updateProfileSchema } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RateLimiterFactory } from '../../middleware/RateLimiterFactory';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { ProfileController } from './profiles.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
});

export class ProfileRouter extends BaseRouter {
  constructor(
    private readonly controller: ProfileController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
    private readonly rateLimiters: RateLimiterFactory,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get(
      '/me',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.controller.getMe,
    );

    this.patch(
      '/me',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.validator.validate({ body: updateProfileSchema }),
      this.controller.updateMe,
    );

    this.post(
      '/me/photo',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.rateLimiters.uploadLimiter(),
      upload.single('photo'),
      this.controller.uploadPhoto,
    );
  }
}
