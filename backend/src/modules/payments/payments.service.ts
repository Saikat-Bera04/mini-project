import type { Prisma } from '@prisma/client';
import { FeeCalculator, Role } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import {
  ForbiddenError,
  NotFoundError,
  PaymentError,
} from '../../core/errors/AppError';
import { Pagination } from '../../core/Pagination';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import type { IPaymentGateway } from '../../infrastructure/payments/IPaymentGateway';
import type { PdfService } from '../../infrastructure/pdf/PdfService';
import { PaymentMapper } from './payments.mapper';
import type { PaymentRepository } from './payments.repository';

export class PaymentService extends BaseService {
  private readonly mapper = new PaymentMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: PaymentRepository,
    private readonly gateway: IPaymentGateway,
    private readonly pdfService: PdfService,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(pagination: Pagination) {
    const { items, total } = await this.repo.list(pagination);
    return { items: items.map((p) => this.mapper.toDto(p)), total };
  }

  async createOrder(studentId: string, invoiceId: string) {
    const invoice = await this.repo.findInvoiceForStudent(invoiceId);
    if (!invoice) throw new NotFoundError('Invoice not found');
    if (invoice.studentId !== studentId) {
      throw new ForbiddenError('You can only pay your own invoices');
    }
    if (invoice.status === 'PAID' || invoice.status === 'CANCELLED') {
      throw new PaymentError('Invoice is already settled', 'INVOICE_SETTLED');
    }

    const now = this.clock.now();
    const fine = FeeCalculator.computeLateFinePaise(
      invoice.dueDate,
      now,
      invoice.feeStructure.lateFinePaisePerDay,
      invoice.feeStructure.lateFineCapPaise,
    );
    const totalPaise = invoice.amountPaise + fine;

    const order = await this.gateway.createOrder({
      amountPaise: totalPaise,
      currency: 'INR',
      receipt: invoice.id,
      notes: { invoiceId: invoice.id, studentId },
    });

    await this.repo.createOrderRecord({
      invoiceId: invoice.id,
      razorpayOrderId: order.orderId,
      amountPaise: totalPaise,
    });

    return {
      orderId: order.orderId,
      amount: totalPaise,
      currency: order.currency,
      keyId: this.gateway.keyId,
    };
  }

  async verifyCheckout(
    actorId: string,
    input: {
      razorpay_order_id: string;
      razorpay_payment_id: string;
      razorpay_signature: string;
    },
    ip?: string | null,
  ) {
    const valid = this.gateway.verifyPaymentSignature(
      input.razorpay_order_id,
      input.razorpay_payment_id,
      input.razorpay_signature,
    );
    if (!valid) {
      throw new PaymentError('Invalid payment signature', 'INVALID_SIGNATURE');
    }

    const updated = await this.repo.markPaidAtomic({
      razorpayOrderId: input.razorpay_order_id,
      razorpayPaymentId: input.razorpay_payment_id,
      verifiedVia: 'CHECKOUT',
      actorId,
      now: this.clock.now(),
      ip,
    });
    if (!updated) throw new NotFoundError('Payment order not found');

    await this.emitEvent('PaymentCaptured', {
      title: 'Fee payment received',
      body: `Receipt ${updated.receiptNumber} issued for INR ${(updated.amountPaise / 100).toFixed(2)}.`,
      recipientIds: [updated.invoice.studentId],
    });

    return this.mapper.toDto(updated);
  }

  async handleWebhook(
    rawBody: Buffer,
    signature: string,
    eventIdHeader?: string,
    ip?: string | null,
  ): Promise<{ processed: boolean; duplicate?: boolean }> {
    if (!this.gateway.verifyWebhookSignature(rawBody, signature)) {
      throw new PaymentError('Invalid webhook signature', 'INVALID_WEBHOOK_SIGNATURE');
    }

    const payload = JSON.parse(rawBody.toString('utf8')) as {
      event: string;
      payload?: {
        payment?: {
          entity?: {
            id?: string;
            order_id?: string;
            method?: string;
          };
        };
      };
    };

    const entity = payload.payload?.payment?.entity;
    const eventId = eventIdHeader || `${payload.event}:${entity?.order_id}:${entity?.id}`;

    const isNew = await this.repo.recordWebhookEvent(
      eventId,
      payload.event,
      payload as unknown as Prisma.InputJsonValue,
      this.clock.now(),
    );
    if (!isNew) {
      return { processed: true, duplicate: true };
    }

    if (payload.event === 'payment.captured' && entity?.order_id && entity?.id) {
      const existing = await this.repo.findPaymentByOrderId(entity.order_id);
      if (existing) {
        const updated = await this.repo.markPaidAtomic({
          razorpayOrderId: entity.order_id,
          razorpayPaymentId: entity.id,
          method: entity.method ?? null,
          verifiedVia: 'WEBHOOK',
          actorId: existing.invoice.studentId,
          now: this.clock.now(),
          ip,
        });
        if (updated) {
          await this.emitEvent('PaymentCaptured', {
            title: 'Fee payment confirmed',
            body: `Receipt ${updated.receiptNumber} issued.`,
            recipientIds: [updated.invoice.studentId],
          });
        }
      }
    } else if (payload.event === 'payment.failed' && entity?.order_id) {
      await this.repo.markFailed(entity.order_id, entity.id);
    }

    return { processed: true };
  }

  async getReceiptPdf(actor: { id: string; role: Role }, paymentId: string): Promise<Buffer> {
    const payment = await this.repo.findPaymentById(paymentId);
    if (!payment || !payment.invoice) {
      throw new NotFoundError('Payment not found');
    }
    if (actor.role !== Role.ADMIN && payment.invoice.studentId !== actor.id) {
      throw new ForbiddenError('You can only download your own receipts');
    }
    if (payment.status !== 'CAPTURED' || !payment.receiptNumber) {
      throw new PaymentError('Receipt is only available for captured payments');
    }

    return this.pdfService.renderReceipt({
      receiptNumber: payment.receiptNumber,
      studentName: payment.invoice.student?.name ?? 'Student',
      rollNumber: payment.invoice.student?.studentProfile?.rollNumber ?? 'N/A',
      feeName: payment.invoice.feeStructure?.name ?? 'Fee',
      category: payment.invoice.feeStructure?.category ?? 'OTHER',
      amountPaise: payment.amountPaise,
      paidAt: payment.invoice.paidAt ?? payment.updatedAt,
      razorpayPaymentId: payment.razorpayPaymentId ?? 'N/A',
      razorpayOrderId: payment.razorpayOrderId,
    });
  }
}
