import type { FeeInvoiceStatus } from '@prisma/client';
import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import { Pagination } from '../../core/Pagination';
import type { FeeService } from './fees.service';

export class FeeController extends BaseController {
  constructor(private readonly service: FeeService) {
    super();
  }

  listStructures = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const { items, total } = await this.service.listStructures(pagination);
    this.paginated(res, items, total, pagination);
  });

  createStructure = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.createStructure(req.user!.id, req.body, req.ip ?? null);
    this.created(res, item);
  });

  issueInvoices = this.handle(async (req: Request, res: Response) => {
    const result = await this.service.issueInvoices(
      req.user!.id,
      this.param(req, 'id'),
      req.ip ?? null,
    );
    this.ok(res, result);
  });

  listAllInvoices = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const status =
      typeof req.query.status === 'string' ? (req.query.status as FeeInvoiceStatus) : undefined;
    const { items, total } = await this.service.listInvoices(pagination, { status });
    this.paginated(res, items, total, pagination);
  });

  myInvoices = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const { items, total } = await this.service.listInvoices(pagination, {
      studentId: req.user!.id,
    });
    this.paginated(res, items, total, pagination);
  });
}
