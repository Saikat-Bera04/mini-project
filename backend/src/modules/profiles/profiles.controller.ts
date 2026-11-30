import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { ProfileService } from './profiles.service';

export class ProfileController extends BaseController {
  constructor(private readonly service: ProfileService) {
    super();
  }

  getMe = this.handle(async (req: Request, res: Response) => {
    const profile = await this.service.getMe(req.user!.id);
    this.ok(res, profile);
  });

  updateMe = this.handle(async (req: Request, res: Response) => {
    const profile = await this.service.updateMe(req.user!.id, req.body);
    this.ok(res, profile);
  });

  uploadPhoto = this.handle(async (req: Request, res: Response) => {
    const profile = await this.service.uploadPhoto(req.user!.id, req.file);
    this.ok(res, profile);
  });
}
