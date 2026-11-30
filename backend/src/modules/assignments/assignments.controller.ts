import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { AssignmentService } from './assignments.service';

export class AssignmentController extends BaseController {
  constructor(private readonly service: AssignmentService) {
    super();
  }

  listByCourse = this.handle(async (req: Request, res: Response) => {
    const items = await this.service.listByCourse(req.user!, this.param(req, 'courseId'));
    this.ok(res, items);
  });

  getById = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.getById(req.user!, this.param(req, 'id'));
    this.ok(res, item);
  });

  create = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.create(req.user!, this.param(req, 'courseId'), req.body);
    this.created(res, item);
  });

  update = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.update(req.user!, this.param(req, 'id'), req.body);
    this.ok(res, item);
  });

  delete = this.handle(async (req: Request, res: Response) => {
    await this.service.delete(req.user!, this.param(req, 'id'));
    this.noContent(res);
  });
}
