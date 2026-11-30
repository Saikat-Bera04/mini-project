import { Router } from 'express';
import { Role } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ReportController } from './reports.controller';

export class ReportRouter extends BaseRouter {
  constructor(
    private readonly controller: ReportController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
  ) {
    super();
  }

  protected register(_router: Router): void {
    const staffOnly = [this.auth.authenticate, this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR)];
    this.get('/attendance', ...staffOnly, this.controller.attendance);
    this.get('/grades', ...staffOnly, this.controller.grades);
    this.get('/submissions', ...staffOnly, this.controller.submissions);
    this.get(
      '/fees',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN),
      this.controller.fees,
    );
  }
}
