import type { Prisma } from '@prisma/client';
import { FeeCalculator, Role } from '../../shared';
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

export const OFFLINE_METHOD_LABEL: Record<string, string> = {
  CASH: 'Cash',
  BANK_TRANSFER: 'Bank transfer',
  CHEQUE: 'Cheque',
  DD: 'Demand draft',
  UPI: 'UPI',
};

/** Offline payment ids are stored as METHOD[:reference]#stamp; pull the admin's reference back out. */
export function offlineReference(paymentId: string | null): string | null {
  const m = paymentId?.match(/^[A-Z_]+:(.*)#[0-9a-z]+$/);
  return m?.[1] ?? null;
}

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

  /** Admin records a fee paid at the office (cash, bank transfer, cheque, DD, UPI to college account). */
  async recordOffline(
    actorId: string,
    invoiceId: string,
    input: { method: string; reference?: string; paidOn?: string },
    ip?: string | null,
  ) {
    const invoice = await this.repo.findInvoiceForStudent(invoiceId);
    if (!invoice) throw new NotFoundError('Invoice not found');
    if (invoice.status === 'PAID') throw new PaymentError('This invoice is already paid', 'INVOICE_SETTLED');
    if (invoice.status === 'CANCELLED') {
      throw new PaymentError('This invoice was cancelled. Re-open it first.', 'INVOICE_CANCELLED');
    }

    const now = this.clock.now();
    let paidAt = now;
    if (input.paidOn) {
      paidAt = new Date(input.paidOn);
      if (Number.isNaN(paidAt.getTime()) || paidAt > now) {
        throw new PaymentError('Payment date must be a valid date, not in the future', 'INVALID_DATE');
      }
    }
    const fine = FeeCalculator.computeLateFinePaise(
      invoice.dueDate,
      paidAt,
      invoice.feeStructure.lateFinePaisePerDay,
      invoice.feeStructure.lateFineCapPaise,
    );

    const stamp = now.getTime().toString(36);
    const orderId = `offline_${invoice.id}_${stamp}`;
    const reference = input.reference?.trim();
    const updated = await this.repo.markPaidAtomic({
      razorpayOrderId: orderId,
      // unique column: keep the admin's reference readable but unique per payment
      razorpayPaymentId: `${input.method}${reference ? `:${reference}` : ''}#${stamp}`,
      method: input.method,
      verifiedVia: 'OFFLINE',
      actorId,
      now,
      paidAt,
      createFor: { invoiceId: invoice.id, amountPaise: invoice.amountPaise + fine },
      ip,
    });
    if (!updated) throw new PaymentError('This invoice was paid or cancelled just now', 'INVOICE_SETTLED');

    await this.emitEvent('PaymentCaptured', {
      title: 'Fee payment recorded',
      body: `The office recorded your payment of INR ${(updated.amountPaise / 100).toFixed(2)}. Receipt ${updated.receiptNumber}.`,
      recipientIds: [invoice.studentId],
    });

    const full = await this.repo.findPaymentById(updated.id);
    return this.mapper.toDto(full!);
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
      offline:
        payment.verifiedVia === 'OFFLINE'
          ? {
              method: OFFLINE_METHOD_LABEL[payment.method ?? ''] ?? payment.method ?? 'Offline',
              reference: offlineReference(payment.razorpayPaymentId),
            }
          : null,
    });
  }
}
