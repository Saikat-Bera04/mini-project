import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { AttendanceService } from './attendance.service';

export class AttendanceController extends BaseController {
  constructor(private readonly service: AttendanceService) {
    super();
  }

  getDayRoster = this.handle(async (req: Request, res: Response) => {
    const roster = await this.service.getDayRoster(
      req.user!,
      this.param(req, 'courseId'),
      this.param(req, 'date'),
      typeof req.query.sectionId === 'string' && req.query.sectionId ? req.query.sectionId : undefined,
    );
    this.ok(res, roster);
  });

  markDay = this.handle(async (req: Request, res: Response) => {
    const result = await this.service.markDay(
      req.user!,
      this.param(req, 'courseId'),
      this.param(req, 'date'),
      req.body.records,
      req.ip ?? null,
    );
    this.ok(res, result);
  });

  importDay = this.handle(async (req: Request, res: Response) => {
    const result = await this.service.importDayFromSpreadsheet(
      req.user!,
      this.param(req, 'courseId'),
      this.param(req, 'date'),
      req.file?.buffer ?? Buffer.alloc(0),
      req.ip ?? null,
      typeof req.query.sectionId === 'string' && req.query.sectionId ? req.query.sectionId : undefined,
    );
    this.ok(res, result);
  });

  mySummary = this.handle(async (req: Request, res: Response) => {
    const summary = await this.service.getStudentSummary(req.user!.id);
    this.ok(res, summary);
  });
}
