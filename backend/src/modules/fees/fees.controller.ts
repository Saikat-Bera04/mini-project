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

  deleteStructure = this.handle(async (req: Request, res: Response) => {
    await this.service.deleteStructure(req.user!.id, this.param(req, 'id'), req.ip ?? null);
    this.noContent(res);
  });

  cancelInvoice = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.setInvoiceCancelled(req.user!.id, this.param(req, 'id'), true, req.ip ?? null);
    this.ok(res, item);
  });

  reopenInvoice = this.handle(async (req: Request, res: Response) => {
    const item = await this.service.setInvoiceCancelled(req.user!.id, this.param(req, 'id'), false, req.ip ?? null);
    this.ok(res, item);
  });

  listAllInvoices = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const q = (k: string) => (typeof req.query[k] === 'string' && req.query[k] ? (req.query[k] as string) : undefined);
    const status = q('status') as FeeInvoiceStatus | undefined;
    const { items, total } = await this.service.listInvoices(pagination, {
      status: status && ['DUE', 'PAID', 'OVERDUE', 'CANCELLED'].includes(status) ? status : undefined,
      feeStructureId: q('feeStructureId'),
      sectionId: q('sectionId'),
    });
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
