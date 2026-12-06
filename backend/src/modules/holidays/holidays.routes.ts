import { Router } from 'express';
import { holidaySchema, Role } from '../../shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { HolidayController } from './holidays.controller';

export class HolidayRouter extends BaseRouter {
  constructor(
    private readonly controller: HolidayController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
  ) {
    super();
  }

  protected register(_router: Router): void {
    const adminOnly = [this.auth.authenticate, this.roleGuard.allow(Role.ADMIN)];
    this.get('/', this.auth.authenticate, this.controller.list);
    this.post('/', ...adminOnly, this.validator.validate({ body: holidaySchema }), this.controller.create);
    this.patch('/:id', ...adminOnly, this.validator.validate({ body: holidaySchema.partial() }), this.controller.update);
    this.delete('/:id', ...adminOnly, this.controller.delete);
  }
}
