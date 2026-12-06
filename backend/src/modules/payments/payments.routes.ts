import { Router } from 'express';
import {
  createPaymentOrderSchema,
  paginationQuerySchema,
  recordOfflinePaymentSchema,
  Role,
  verifyPaymentSchema,
} from '../../shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { PaymentController } from './payments.controller';

export class PaymentRouter extends BaseRouter {
  constructor(
    private readonly controller: PaymentController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get(
      '/',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN),
      this.validator.validate({ query: paginationQuerySchema }),
      this.controller.list,
    );

    this.post(
      '/orders',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.validator.validate({ body: createPaymentOrderSchema }),
      this.controller.createOrder,
    );

    this.post(
      '/verify',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.validator.validate({ body: verifyPaymentSchema }),
      this.controller.verify,
    );

    this.post(
      '/offline/:invoiceId',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN),
      this.validator.validate({ body: recordOfflinePaymentSchema }),
      this.controller.recordOffline,
    );

    this.post('/webhook', this.controller.webhook);

    this.get('/:id/receipt.pdf', this.auth.authenticate, this.controller.receiptPdf);
  }
}
