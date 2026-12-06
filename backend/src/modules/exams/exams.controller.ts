import type { ExamStatus } from '@prisma/client';
import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { ExamService } from './exams.service';

const STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];

export class ExamController extends BaseController {
  constructor(private readonly service: ExamService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const s = typeof req.query.status === 'string' ? req.query.status : '';
    const items = await this.service.list(req.user!, STATUSES.includes(s) ? (s as ExamStatus) : undefined);
    this.ok(res, items);
  });

  propose = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.propose(req.user!, req.body, req.ip ?? null);
    this.created(res, item);
  });

  approve = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.review(req.user!, this.param(req, 'id'), 'APPROVED', req.body?.note, req.ip ?? null);
    this.ok(res, item);
  });

  reject = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.review(req.user!, this.param(req, 'id'), 'REJECTED', req.body?.note, req.ip ?? null);
    this.ok(res, item);
  });

  delete = this.handle(async (req: Request, res: Response) => {
    await this.service.delete(req.user!, this.param(req, 'id'), req.ip ?? null);
    this.noContent(res);
  });
}
