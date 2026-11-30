import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { SubmissionService } from './submissions.service';

export class SubmissionController extends BaseController {
  constructor(private readonly service: SubmissionService) {
    super();
  }

  mySubmission = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.getMySubmission(req.user!.id, this.param(req, 'assignmentId'));
    this.ok(res, item);
  });

  matrix = this.handle(async (req: Request, res: Response) => {
    const rows = await this.service.getMatrix(req.user!, this.param(req, 'assignmentId'));
    this.ok(res, rows);
  });

  submit = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.submit(req.user!.id, this.param(req, 'assignmentId'), req.file);
    this.ok(res, item);
  });

  grade = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.grade(req.user!, this.param(req, 'id'), req.body, req.ip ?? null);
    this.ok(res, item);
  });
}
