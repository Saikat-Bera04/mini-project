import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { QuizService } from './quizzes.service';

export class QuizController extends BaseController {
  constructor(private readonly service: QuizService) {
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

  delete = this.handle(async (req: Request, res: Response) => {
    await this.service.delete(req.user!, this.param(req, 'id'));
    this.noContent(res);
  });

  start = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.startAttempt(req.user!.id, this.param(req, 'id'));
    this.created(res, data);
  });

  getAttempt = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.getAttempt(req.user!.id, this.param(req, 'id'));
    this.ok(res, data);
  });

  saveProgress = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.saveProgress(req.user!.id, this.param(req, 'id'), req.body.answers);
    this.ok(res, data);
  });

  submit = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.submitAttempt(req.user!.id, this.param(req, 'id'), req.body.answers);
    this.ok(res, data);
  });
}
