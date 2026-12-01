import type { Role, UserStatus } from '@prisma/client';
import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import { Pagination } from '../../core/Pagination';
import type { UserService } from './users.service';

export class UserController extends BaseController {
  constructor(private readonly service: UserService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const role = typeof req.query.role === 'string' ? (req.query.role as Role) : undefined;
    const status =
      typeof req.query.status === 'string' ? (req.query.status as UserStatus) : undefined;
    const departmentId =
      typeof req.query.departmentId === 'string' ? req.query.departmentId : undefined;
    const sectionId = typeof req.query.sectionId === 'string' ? req.query.sectionId : undefined;
    const { items, total } = await this.service.list(pagination, {
      role,
      status,
      departmentId,
      sectionId,
    });
    this.paginated(res, items, total, pagination);
  });

  getById = this.handle(async (req: Request, res: Response) => {
    const user = await this.service.getById(this.param(req, 'id'));
    this.ok(res, user);
  });

  create = this.handle(async (req: Request, res: Response) => {
    const user = await this.service.create(req.user!.id, req.body, req.ip ?? null);
    this.created(res, user);
  });

  update = this.handle(async (req: Request, res: Response) => {
    const user = await this.service.update(req.user!.id, this.param(req, 'id'), req.body, req.ip ?? null);
    this.ok(res, user);
  });

  approve = this.handle(async (req: Request, res: Response) => {
    const user = await this.service.approve(req.user!.id, this.param(req, 'id'), req.ip ?? null);
    this.ok(res, user);
  });

  reject = this.handle(async (req: Request, res: Response) => {
    await this.service.reject(req.user!.id, this.param(req, 'id'), req.ip ?? null);
    this.noContent(res);
  });

  suspend = this.handle(async (req: Request, res: Response) => {
    const user = await this.service.suspend(req.user!.id, this.param(req, 'id'), req.ip ?? null);
    this.ok(res, user);
  });

  resetPassword = this.handle(async (req: Request, res: Response) => {
    await this.service.resetPassword(
      req.user!.id,
      this.param(req, 'id'),
      req.body.newPassword,
      req.ip ?? null,
    );
    this.ok(res, { reset: true });
  });

  importCsv = this.handle(async (req: Request, res: Response) => {
    const csv = typeof req.body?.csv === 'string' ? req.body.csv : '';
    const result = await this.service.importCsv(req.user!.id, csv, req.ip ?? null);
    this.ok(res, result);
  });

  importFile = this.handle(async (req: Request, res: Response) => {
    const result = await this.service.importSpreadsheet(
      req.user!.id,
      req.file?.buffer ?? Buffer.alloc(0),
      req.ip ?? null,
    );
    this.ok(res, result);
  });

  auditLogs = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const entity = typeof req.query.entity === 'string' ? req.query.entity : undefined;
    const { items, total } = await this.service.listAuditLogs(pagination, entity);
    this.paginated(res, items, total, pagination);
  });
}
