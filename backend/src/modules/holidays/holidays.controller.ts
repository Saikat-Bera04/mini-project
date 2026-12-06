import type { HolidayCategory } from '@prisma/client';
import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { HolidayService } from './holidays.service';

const CATEGORIES = new Set(['NATIONAL', 'STATE', 'UNIVERSITY', 'SECTIONAL']);

export class HolidayController extends BaseController {
  constructor(private readonly service: HolidayService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const year = Number(req.query.year) || undefined;
    const cat = typeof req.query.category === 'string' ? req.query.category.toUpperCase() : '';
    const category = CATEGORIES.has(cat) ? (cat as HolidayCategory) : undefined;
    this.ok(res, await this.service.list({ year, category }));
  });

  create = this.handle(async (req: Request, res: Response) => {
    this.created(res, await this.service.create(req.user!.id, req.body, req.ip ?? null));
  });

  update = this.handle(async (req: Request, res: Response) => {
    this.ok(res, await this.service.update(req.user!.id, this.param(req, 'id'), req.body, req.ip ?? null));
  });

  delete = this.handle(async (req: Request, res: Response) => {
    await this.service.delete(req.user!.id, this.param(req, 'id'), req.ip ?? null);
    this.noContent(res);
  });
}
