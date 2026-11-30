import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import { Pagination } from '../../core/Pagination';
import type { NotificationService } from './notifications.service';

export class NotificationController extends BaseController {
  constructor(private readonly service: NotificationService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const { items, total } = await this.service.list(req.user!.id, pagination);
    this.paginated(res, items, total, pagination);
  });

  unreadCount = this.handle(async (req: Request, res: Response) => {
    const count = await this.service.unreadCount(req.user!.id);
    this.ok(res, { count });
  });

  markRead = this.handle(async (req: Request, res: Response) => {
    await this.service.markRead(this.param(req, 'id'), req.user!.id);
    this.ok(res, { read: true });
  });

  markAllRead = this.handle(async (req: Request, res: Response) => {
    await this.service.markAllRead(req.user!.id);
    this.ok(res, { readAll: true });
  });
}
