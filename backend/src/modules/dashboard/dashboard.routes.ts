import { Router } from 'express';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { DashboardController } from './dashboard.controller';

export class DashboardRouter extends BaseRouter {
  constructor(
    private readonly controller: DashboardController,
    private readonly auth: AuthMiddleware,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get('/', this.auth.authenticate, this.controller.getDashboard);
  }
}
