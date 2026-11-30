import { Router } from 'express';
import {
  changePasswordSchema,
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { CsrfMiddleware } from '../../middleware/CsrfMiddleware';
import type { RateLimiterFactory } from '../../middleware/RateLimiterFactory';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { AuthController } from './auth.controller';

export class AuthRouter extends BaseRouter {
  constructor(
    private readonly controller: AuthController,
    private readonly auth: AuthMiddleware,
    private readonly csrf: CsrfMiddleware,
    private readonly validator: ValidationMiddleware,
    private readonly rateLimiters: RateLimiterFactory,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get('/csrf', this.csrf.issueToken);
    this.get('/options', this.controller.publicOptions);
    this.get('/me', this.auth.authenticate, this.controller.me);

    this.post(
      '/login',
      this.rateLimiters.loginLimiter(),
      this.validator.validate({ body: loginSchema }),
      this.controller.login,
    );
    this.post('/refresh', this.controller.refresh);
    this.post('/logout', this.controller.logout);
    this.post(
      '/register',
      this.rateLimiters.registerLimiter(),
      this.validator.validate({ body: registerSchema }),
      this.controller.register,
    );
    this.post(
      '/forgot-password',
      this.rateLimiters.forgotPasswordLimiter(),
      this.validator.validate({ body: forgotPasswordSchema }),
      this.controller.forgotPassword,
    );
    this.post(
      '/reset-password',
      this.validator.validate({ body: resetPasswordSchema }),
      this.controller.resetPassword,
    );
    this.post(
      '/change-password',
      this.auth.authenticate,
      this.validator.validate({ body: changePasswordSchema }),
      this.controller.changePassword,
    );
  }
}
