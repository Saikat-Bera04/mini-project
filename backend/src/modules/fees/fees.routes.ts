import { Router } from 'express';
import { feeStructureSchema, paginationQuerySchema, Role } from '../../shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { FeeController } from './fees.controller';

export class FeeRouter extends BaseRouter {
  constructor(
    private readonly controller: FeeController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
  ) {
    super();
  }

  protected register(_router: Router): void {
    const adminOnly = [this.auth.authenticate, this.roleGuard.allow(Role.ADMIN)];

    this.get(
      '/structures',
      ...adminOnly,
      this.validator.validate({ query: paginationQuerySchema }),
      this.controller.listStructures,
    );

    this.post(
      '/structures',
      ...adminOnly,
      this.validator.validate({ body: feeStructureSchema }),
      this.controller.createStructure,
    );

    this.post('/structures/:id/issue', ...adminOnly, this.controller.issueInvoices);
    this.delete('/structures/:id', ...adminOnly, this.controller.deleteStructure);
    this.post('/invoices/:id/cancel', ...adminOnly, this.controller.cancelInvoice);
    this.post('/invoices/:id/reopen', ...adminOnly, this.controller.reopenInvoice);

    this.get(
      '/invoices',
      ...adminOnly,
      this.validator.validate({ query: paginationQuerySchema }),
      this.controller.listAllInvoices,
    );

    this.get(
      '/invoices/me',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.validator.validate({ query: paginationQuerySchema }),
      this.controller.myInvoices,
    );
  }
}
