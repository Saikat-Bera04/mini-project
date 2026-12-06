import type { Request, Response } from 'express';
import { BaseController } from '../../core/http/BaseController';
import { Pagination } from '../../core/Pagination';
import type { PaymentService } from './payments.service';

export class PaymentController extends BaseController {
  constructor(private readonly service: PaymentService) {
    super();
  }

  list = this.handle(async (req: Request, res: Response) => {
    const pagination = new Pagination(req.query);
    const { items, total } = await this.service.list(pagination);
    this.paginated(res, items, total, pagination);
  });

  createOrder = this.handle(async (req: Request, res: Response) => {
    const order = await this.service.createOrder(req.user!.id, req.body.invoiceId);
    this.created(res, order);
  });

  recordOffline = this.handle(async (req: Request, res: Response) => {
    const payment = await this.service.recordOffline(
      req.user!.id,
      this.param(req, 'invoiceId'),
      req.body,
      req.ip ?? null,
    );
    this.created(res, payment);
  });

  verify = this.handle(async (req: Request, res: Response) => {
    const payment = await this.service.verifyCheckout(req.user!.id, req.body, req.ip ?? null);
    this.ok(res, payment);
  });

  webhook = this.handle(async (req: Request, res: Response) => {
    const rawBody = Buffer.isBuffer(req.body)
      ? req.body
      : Buffer.from(JSON.stringify(req.body ?? {}));
    const signature = req.get('x-razorpay-signature') ?? '';
    const eventId = req.get('x-razorpay-event-id') ?? undefined;
    const result = await this.service.handleWebhook(
      rawBody,
      signature,
      eventId,
      req.ip ?? null,
    );
    this.ok(res, result);
  });

  receiptPdf = this.handle(async (req: Request, res: Response) => {
    const pdf = await this.service.getReceiptPdf(req.user!, this.param(req, 'id'));
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="receipt.pdf"');
    res.status(200).send(pdf);
  });
}
