import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { TimetableService } from './timetable.service';

export class TimetableController extends BaseController {
  constructor(private readonly service: TimetableService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const sectionId = typeof req.query.sectionId === 'string' ? req.query.sectionId : undefined;
    const items = await this.service.list(req.user!, sectionId);
    this.ok(res, items);
  });

  create = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.create(req.user!.id, req.body, req.ip ?? null);
    this.created(res, item);
  });

  delete = this.handle(async (req: Request, res: Response) => {
    await this.service.delete(req.user!.id, this.param(req, 'id'), req.ip ?? null);
    this.noContent(res);
  });
}
