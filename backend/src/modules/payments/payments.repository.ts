import type { Prisma, VerifiedVia } from '@prisma/client';
import { ReceiptNumberGenerator } from '@portal/shared';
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
    ip?: string | null;
  }) {
    return this.prisma.$transaction(async (tx) => {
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
          paidAt: input.now,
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
    });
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
