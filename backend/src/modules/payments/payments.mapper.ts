import type { FeeInvoice, FeeStructure, Payment, StudentProfile, User } from '@prisma/client';
import type { PaymentDto, PaymentStatus, VerifiedVia } from '@portal/shared';

export type PaymentWithInvoice = Payment & {
  invoice?: FeeInvoice & {
    feeStructure?: FeeStructure;
    student?: User & { studentProfile?: StudentProfile | null };
  };
};

export class PaymentMapper {
  toDto(entity: PaymentWithInvoice) {
    const base: PaymentDto & {
      studentName?: string;
      rollNumber?: string;
      feeName?: string;
    } = {
      id: entity.id,
      invoiceId: entity.invoiceId,
      razorpayOrderId: entity.razorpayOrderId,
      razorpayPaymentId: entity.razorpayPaymentId,
      amountPaise: entity.amountPaise,
      status: entity.status as PaymentStatus,
      method: entity.method,
      receiptNumber: entity.receiptNumber,
      verifiedVia: entity.verifiedVia as VerifiedVia | null,
      createdAt: entity.createdAt.toISOString(),
    };

    if (entity.invoice) {
      base.studentName = entity.invoice.student?.name;
      base.rollNumber = entity.invoice.student?.studentProfile?.rollNumber;
      base.feeName = entity.invoice.feeStructure?.name;
    }
    return base;
  }
}
