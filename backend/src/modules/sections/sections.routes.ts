import { Router } from 'express';
import { paginationQuerySchema, Role, sectionSchema } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { SectionController } from './sections.controller';

export class SectionRouter extends BaseRouter {
  constructor(
    private readonly controller: SectionController,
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
      this.roleGuard.allow(Role.ADMIN),
      this.validator.validate({ body: sectionSchema }),
      this.controller.create,
    );
    this.patch(
      '/:id',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN),
      this.validator.validate({ body: sectionSchema.partial() }),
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
