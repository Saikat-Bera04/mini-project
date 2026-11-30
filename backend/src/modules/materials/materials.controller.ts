import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { MaterialService } from './materials.service';

export class MaterialController extends BaseController {
  constructor(private readonly service: MaterialService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const items = await this.service.list(req.user!, this.param(req, 'courseId'));
    this.ok(res, items);
  });

  createLink = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.createLink(req.user!, this.param(req, 'courseId'), req.body);
    this.created(res, item);
  });

  uploadFile = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.uploadFile(
      req.user!,
      this.param(req, 'courseId'),
      req.body,
      req.file,
    );
    this.created(res, item);
  });

  delete = this.handle(async (req: Request, res: Response) => {
    await this.service.delete(req.user!, this.param(req, 'id'));
    this.noContent(res);
  });
}
