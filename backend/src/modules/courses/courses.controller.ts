import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import { Pagination } from '../../core/Pagination';
import type { CourseService } from './courses.service';

export class CourseController extends BaseController {
  constructor(private readonly service: CourseService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const departmentId =
      typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined;
    const scope = typeof req.query.scope === 'string' ? req.query.scope : undefined;
    const { items, total } = await this.service.list(req.user!, pagination, {
      departmentId,
      scope,
    });
    this.paginated(res, items, total, pagination);
  });

  getById = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.getById(this.param(req, 'id'));
    this.ok(res, item);
  });

  create = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.create(req.user!, req.body, req.ip ?? null);
    this.created(res, item);
  });

  update = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.update(req.user!, this.param(req, 'id'), req.body, req.ip ?? null);
    this.ok(res, item);
  });

  delete = this.handle(async (req: Request, res: Response) => {
    await this.service.delete(req.user!.id, this.param(req, 'id'), req.ip ?? null);
    this.noContent(res);
  });

  listStudents = this.handle(async (req: Request, res: Response) => {
    const students = await this.service.listStudents(req.user!, this.param(req, 'id'));
    this.ok(res, students);
  });
}
