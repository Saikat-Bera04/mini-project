import type { Prisma, VerifiedVia } from '@prisma/client';
import { ReceiptNumberGenerator } from '../../shared';
import { BaseRepository } from '../../core/BaseRepository';
import { Pagination } from '../../core/Pagination';
import type { PaymentWithInvoice } from './payments.mapper';

export class PaymentRepository extends BaseRepository {
  async list(pagination: Pagination): Promise<{ items: PaymentWithInvoice[]; total: number }> {
    const [items, total] = await Promise.all([
      this.prisma.payment.findMany({
        include: {
          invoice: {
            include: {
              feeStructure: true,
              student: { include: { studentProfile: true } },
            },
          },
        },
        ...this.buildPaginationArgs(pagination, ['createdAt', 'status'], { createdAt: 'desc' }),
      }),
      this.prisma.payment.count(),
    ]);
    return { items, total };
  }

  async findInvoiceForStudent(invoiceId: string) {
    return this.prisma.feeInvoice.findUnique({
      where: { id: invoiceId },
      include: { feeStructure: true },
    });
  }

  async findPaymentById(id: string): Promise<PaymentWithInvoice | null> {
    return this.prisma.payment.findUnique({
      where: { id },
      include: {
        invoice: {
          include: {
            feeStructure: true,
            student: { include: { studentProfile: true } },
          },
        },
      },
    });
  }

  async findPaymentByOrderId(orderId: string) {
    return this.prisma.payment.findUnique({
      where: { razorpayOrderId: orderId },
      include: { invoice: true },
    });
  }

  async createOrderRecord(data: {
    invoiceId: string;
    razorpayOrderId: string;
    amountPaise: number;
  }) {
    return this.prisma.payment.create({
      data: {
        invoiceId: data.invoiceId,
        razorpayOrderId: data.razorpayOrderId,
        amountPaise: data.amountPaise,
        status: 'CREATED',
      },
    });
  }

  async markPaidAtomic(input: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    method?: string | null;
    verifiedVia: VerifiedVia;
    actorId: string;
    now: Date;
    /** When the money was actually received (defaults to now) */
    paidAt?: Date;
    /** Office payments: create the payment row in the same transaction, so a failure leaves nothing behind */
    createFor?: { invoiceId: string; amountPaise: number };
    ip?: string | null;
  }) {
    return this.prisma.$transaction(async (tx) => {
      if (input.createFor) {
        const fresh = await tx.feeInvoice.findUnique({ where: { id: input.createFor.invoiceId }, select: { status: true } });
        // re-check inside the transaction: two admins recording the same invoice must not both succeed
        if (!fresh || fresh.status === 'PAID' || fresh.status === 'CANCELLED') return null;
        await tx.payment.create({
          data: {
            invoiceId: input.createFor.invoiceId,
            razorpayOrderId: input.razorpayOrderId,
            amountPaise: input.createFor.amountPaise,
            status: 'CREATED',
          },
        });
      }
      const payment = await tx.payment.findUnique({
        where: { razorpayOrderId: input.razorpayOrderId },
        include: { invoice: true },
      });
      if (!payment) return null;
      if (payment.status === 'CAPTURED') {
        return payment;
      }

      const counter = await tx.receiptCounter.upsert({
        where: { id: 1 },
        create: { id: 1, lastNumber: 1 },
        update: { lastNumber: { increment: 1 } },
      });

      const receiptNumber = ReceiptNumberGenerator.format(
        input.now.getUTCFullYear(),
        counter.lastNumber,
      );

      const updatedPayment = await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: 'CAPTURED',
          razorpayPaymentId: input.razorpayPaymentId,
          method: input.method ?? payment.method,
          receiptNumber,
          verifiedVia: input.verifiedVia,
        },
        include: { invoice: true },
      });

      await tx.feeInvoice.update({
        where: { id: payment.invoiceId },
        data: {
          status: 'PAID',
          paidAt: input.paidAt ?? input.now,
        },
      });

      await tx.auditLog.create({
        data: {
          actorId: input.actorId,
          action: 'PAYMENT_CAPTURED',
          entity: 'Payment',
          entityId: updatedPayment.id,
          before: { status: payment.status },
          after: {
            status: 'CAPTURED',
            receiptNumber,
            verifiedVia: input.verifiedVia,
          },
          ip: input.ip ?? null,
        },
      });

      return updatedPayment;
    }, { maxWait: 10_000, timeout: 20_000 });
  }

  async markFailed(razorpayOrderId: string, razorpayPaymentId?: string | null) {
    await this.prisma.payment.updateMany({
      where: { razorpayOrderId, status: 'CREATED' },
      data: {
        status: 'FAILED',
        ...(razorpayPaymentId ? { razorpayPaymentId } : {}),
      },
    });
  }

  async recordWebhookEvent(
    eventId: string,
    type: string,
    payload: Prisma.InputJsonValue,
    now: Date,
  ): Promise<boolean> {
    try {
      await this.prisma.webhookEvent.create({
        data: {
          provider: 'razorpay',
          eventId,
          type,
          payload,
          processedAt: now,
        },
      });
      return true;
    } catch {
      return false;
    }
  }
}
