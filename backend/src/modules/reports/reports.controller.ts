import type { FeeCategory } from '@prisma/client';
import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { ReportService, ReportTable } from './reports.service';

export class ReportController extends BaseController {
  constructor(private readonly service: ReportService) {
    super();
  }

  private async respond(req: Request, res: Response, table: ReportTable, slug: string) {
    const format = typeof req.query.format === 'string' ? req.query.format.toLowerCase() : 'json';
    if (format === 'csv') {
      const csv = this.service.toCsv(table);
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="${slug}.csv"`);
      res.status(200).send(csv);
      return;
    }
    if (format === 'pdf') {
      const pdf = await this.service.toPdf(table);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${slug}.pdf"`);
      res.status(200).send(pdf);
      return;
    }
    this.ok(res, table);
  }

  attendance = this.handle(async (req: Request, res: Response) => {
    const table = await this.service.attendanceReport(req.user!, {
      courseId: typeof req.query.courseId === 'string' ? req.query.courseId : undefined,
      departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
    });
    await this.respond(req, res, table, 'attendance-report');
  });

  grades = this.handle(async (req: Request, res: Response) => {
    const table = await this.service.gradesReport(req.user!, {
      courseId: typeof req.query.courseId === 'string' ? req.query.courseId : undefined,
      departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
    });
    await this.respond(req, res, table, 'grades-report');
  });

  submissions = this.handle(async (req: Request, res: Response) => {
    const table = await this.service.submissionsReport(req.user!, {
      courseId: typeof req.query.courseId === 'string' ? req.query.courseId : undefined,
      departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
    });
    await this.respond(req, res, table, 'submissions-report');
  });

  fees = this.handle(async (req: Request, res: Response) => {
    const table = await this.service.feesReport({
      departmentId: typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined,
      category:
        typeof req.query.category === 'string' ? (req.query.category as FeeCategory) : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
    });
    await this.respond(req, res, table, 'fees-report');
  });
}
