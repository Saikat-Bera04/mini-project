import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { DashboardService } from './dashboard.service';

export class DashboardController extends BaseController {
  constructor(private readonly service: DashboardService) {
    super();
  }

  getDashboard = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.getForUser(req.user!);
    this.ok(res, data);
  });
}
