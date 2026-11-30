import { Router } from 'express';
import { paginationQuerySchema } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { NotificationController } from './notifications.controller';

export class NotificationRouter extends BaseRouter {
  constructor(
    private readonly controller: NotificationController,
    private readonly auth: AuthMiddleware,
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
    this.get('/unread-count', this.auth.authenticate, this.controller.unreadCount);
    this.post('/read-all', this.auth.authenticate, this.controller.markAllRead);
    this.post('/:id/read', this.auth.authenticate, this.controller.markRead);
  }
}
