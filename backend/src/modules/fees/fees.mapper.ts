import type { Department, FeeInvoice, FeeStructure, Payment, StudentProfile, User } from '@prisma/client';
import {
  FeeCalculator,
  type FeeCategory,
  type FeeInvoiceDto,
  type FeeInvoiceStatus,
  type FeeStructureDto,
  type PaymentDto,
  type PaymentStatus,
  type VerifiedVia,
} from '@portal/shared';

export type FeeStructureWithDept = FeeStructure & { department?: Department | null };
export type FeeInvoiceWithRelations = FeeInvoice & {
  feeStructure: FeeStructure;
  student?: User & { studentProfile?: StudentProfile | null };
  payments?: Payment[];
};

export class FeeMapper {
  toStructureDto(entity: FeeStructureWithDept): FeeStructureDto {
    return {
      id: entity.id,
      name: entity.name,
      category: entity.category as FeeCategory,
      amountPaise: entity.amountPaise,
      departmentId: entity.departmentId,
      departmentName: entity.department?.name ?? null,
      semester: entity.semester,
      academicYear: entity.academicYear,
      dueDate: entity.dueDate.toISOString(),
      lateFinePaisePerDay: entity.lateFinePaisePerDay,
      lateFineCapPaise: entity.lateFineCapPaise,
    };
  }

  toPaymentDto(p: Payment): PaymentDto {
    return {
      id: p.id,
      invoiceId: p.invoiceId,
      razorpayOrderId: p.razorpayOrderId,
      razorpayPaymentId: p.razorpayPaymentId,
      amountPaise: p.amountPaise,
      status: p.status as PaymentStatus,
      method: p.method,
      receiptNumber: p.receiptNumber,
      verifiedVia: p.verifiedVia as VerifiedVia | null,
      createdAt: p.createdAt.toISOString(),
    };
  }

  toInvoiceDto(entity: FeeInvoiceWithRelations, now: Date): FeeInvoiceDto {
    const fine =
      entity.status === 'PAID' || entity.status === 'CANCELLED'
        ? 0
        : FeeCalculator.computeLateFinePaise(
            entity.dueDate,
            now,
            entity.feeStructure.lateFinePaisePerDay,
            entity.feeStructure.lateFineCapPaise,
          );

    const effectiveStatus: FeeInvoiceStatus =
      entity.status === 'DUE' && now.getTime() > entity.dueDate.getTime()
        ? 'OVERDUE'
        : (entity.status as FeeInvoiceStatus);

    const capturedPayment = entity.payments?.find((p) => p.status === 'CAPTURED') ?? null;

    return {
      id: entity.id,
      studentId: entity.studentId,
      studentName: entity.student?.name,
      rollNumber: entity.student?.studentProfile?.rollNumber,
      feeStructureId: entity.feeStructureId,
      feeName: entity.feeStructure.name,
      category: entity.feeStructure.category as FeeCategory,
      amountPaise: entity.amountPaise,
      lateFinePaise: fine,
      totalPaise: entity.amountPaise + fine,
      status: effectiveStatus,
      dueDate: entity.dueDate.toISOString(),
      paidAt: entity.paidAt?.toISOString() ?? null,
      payment: capturedPayment ? this.toPaymentDto(capturedPayment) : null,
    };
  }
}
