import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { ExamService } from './exams.service';

export class ExamController extends BaseController {
  constructor(private readonly service: ExamService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const items = await this.service.list(req.user!);
    this.ok(res, items);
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
