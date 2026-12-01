import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import type { GradeService } from './grades.service';

export class GradeController extends BaseController {
  constructor(private readonly service: GradeService) {
    super();
  }

  listAssessments = this.handle(async (req: Request, res: Response) => {
    const items = await this.service.listAssessments(req.user!, this.param(req, 'courseId'));
    this.ok(res, items);
  });

  createAssessment = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.createAssessment(req.user!, this.param(req, 'courseId'), req.body);
    this.created(res, item);
  });

  courseGradebook = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.getCourseGradebook(req.user!, this.param(req, 'courseId'));
    this.ok(res, data);
  });

  enterMarks = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.enterAssessmentMarks(
      req.user!,
      this.param(req, 'assessmentId'),
      req.body.entries,
      req.ip ?? null,
    );
    this.ok(res, data);
  });

  importMarks = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.importMarksFromSpreadsheet(
      req.user!,
      this.param(req, 'assessmentId'),
      req.file?.buffer ?? Buffer.alloc(0),
      req.ip ?? null,
    );
    this.ok(res, data);
  });

  release = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.releaseGrades(
      req.user!,
      this.param(req, 'courseId'),
      req.body,
      req.ip ?? null,
    );
    this.ok(res, data);
  });

  finalize = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.finalizeCourseResults(
      req.user!,
      this.param(req, 'courseId'),
      req.ip ?? null,
    );
    this.ok(res, data);
  });

  myGradebook = this.handle(async (req: Request, res: Response) => {
    const data = await this.service.getStudentGradebook(req.user!.id);
    this.ok(res, data);
  });

  myMarksheetPdf = this.handle(async (req: Request, res: Response) => {
    const pdf = await this.service.generateMarksheetPdf(req.user!.id);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="marksheet.pdf"');
    res.status(200).send(pdf);
  });
}
