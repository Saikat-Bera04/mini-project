import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import { Pagination } from '../../core/Pagination';
import type { AnnouncementService } from './announcements.service';

export class AnnouncementController extends BaseController {
  constructor(private readonly service: AnnouncementService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const { items, total } = await this.service.list(req.user!, pagination);
    this.paginated(res, items, total, pagination);
  });

  create = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.create(req.user!, req.body);
    this.created(res, item);
  });

  delete = this.handle(async (req: Request, res: Response) => {
    await this.service.delete(req.user!, this.param(req, 'id'));
    this.noContent(res);
  });
}
