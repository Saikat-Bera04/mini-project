import type { Department, FeeInvoice, FeeStructure, Payment, Section, StudentProfile, User } from '@prisma/client';
import {
  FeeCalculator,
  type FeeCategory,
  type FeeInvoiceDto,
  type FeeInvoiceStatus,
  type FeeStructureDto,
  type PaymentDto,
  type PaymentStatus,
  type VerifiedVia,
} from '../../shared';

export type FeeStructureWithDept = FeeStructure & { department?: Department | null };
export type FeeInvoiceWithRelations = FeeInvoice & {
  feeStructure: FeeStructure;
  student?: User & { studentProfile?: (StudentProfile & { section?: Section | null }) | null };
  payments?: Payment[];
};

export class FeeMapper {
  toStructureDto(
    entity: FeeStructureWithDept,
    extra?: { sectionNames?: Map<string, string>; stats?: FeeStructureDto['stats'] },
  ): FeeStructureDto {
    const sectionNames = entity.sectionIds.map((id) => extra?.sectionNames?.get(id) ?? '?').sort();
    const audience =
      entity.studentIds.length > 0
        ? `${entity.studentIds.length} selected student${entity.studentIds.length === 1 ? '' : 's'}`
        : sectionNames.length > 0
          ? `Section${sectionNames.length === 1 ? '' : 's'} ${sectionNames.join(', ')}`
          : `All ${entity.department?.name ? `${entity.department.name} ` : ''}students${entity.semester ? ` (sem ${entity.semester})` : ''}`;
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
      description: entity.description,
      sectionIds: entity.sectionIds,
      sectionNames,
      studentCount: entity.studentIds.length,
      audience,
      stats: extra?.stats,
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
      sectionName: entity.student?.studentProfile?.section?.name,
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
