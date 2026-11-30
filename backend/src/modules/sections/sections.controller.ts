import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import { Pagination } from '../../core/Pagination';
import type { SectionService } from './sections.service';

export class SectionController extends BaseController {
  constructor(private readonly service: SectionService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const departmentId =
      typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined;
    const { items, total } = await this.service.list(pagination, departmentId);
    this.paginated(res, items, total, pagination);
  });

  create = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.create(req.user!.id, req.body, req.ip ?? null);
    this.created(res, item);
  });

  update = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.update(req.user!.id, this.param(req, 'id'), req.body, req.ip ?? null);
    this.ok(res, item);
  });

  delete = this.handle(async (req: Request, res: Response) => {
    await this.service.delete(req.user!.id, this.param(req, 'id'), req.ip ?? null);
    this.noContent(res);
  });
}
