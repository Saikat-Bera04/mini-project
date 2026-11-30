import type { FeeCategory, FeeInvoiceStatus, Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';
import { Pagination } from '../../core/Pagination';
import type { FeeInvoiceWithRelations, FeeStructureWithDept } from './fees.mapper';

export class FeeRepository extends BaseRepository {
  async listStructures(pagination: Pagination): Promise<{ items: FeeStructureWithDept[]; total: number }> {
    const where: Prisma.FeeStructureWhereInput = pagination.search
      ? { name: { contains: pagination.search, mode: 'insensitive' } }
      : {};

    const [items, total] = await Promise.all([
      this.prisma.feeStructure.findMany({
        where,
        include: { department: true },
        ...this.buildPaginationArgs(pagination, ['dueDate', 'name', 'createdAt']),
      }),
      this.prisma.feeStructure.count({ where }),
    ]);
    return { items, total };
  }

  async findStructure(id: string) {
    return this.prisma.feeStructure.findUnique({ where: { id }, include: { department: true } });
  }

  async createStructure(data: {
    name: string;
    category: FeeCategory;
    amountPaise: number;
    departmentId: string | null;
    semester: number | null;
    academicYear: string;
    dueDate: Date;
    lateFinePaisePerDay: number | null;
    lateFineCapPaise: number | null;
  }): Promise<FeeStructureWithDept> {
    return this.prisma.feeStructure.create({ data, include: { department: true } });
  }

  async issueInvoicesForStructure(structure: FeeStructureWithDept, now: Date) {
    const students = await this.prisma.user.findMany({
      where: {
        role: 'STUDENT',
        status: 'ACTIVE',
        ...(structure.departmentId ? { departmentId: structure.departmentId } : {}),
        ...(structure.semester
          ? { studentProfile: { semester: structure.semester } }
          : {}),
      },
      select: { id: true },
    });

    const existing = await this.prisma.feeInvoice.findMany({
      where: { feeStructureId: structure.id },
      select: { studentId: true },
    });
    const existingSet = new Set(existing.map((e) => e.studentId));
    const toCreate = students.filter((s) => !existingSet.has(s.id));

    if (toCreate.length > 0) {
      const status: FeeInvoiceStatus =
        now.getTime() > structure.dueDate.getTime() ? 'OVERDUE' : 'DUE';
      await this.prisma.feeInvoice.createMany({
        data: toCreate.map((s) => ({
          studentId: s.id,
          feeStructureId: structure.id,
          amountPaise: structure.amountPaise,
          status,
          dueDate: structure.dueDate,
        })),
        skipDuplicates: true,
      });
    }

    return {
      issuedCount: toCreate.length,
      skippedCount: existing.length,
      recipientIds: toCreate.map((s) => s.id),
    };
  }

  async listInvoices(
    pagination: Pagination,
    filters: { studentId?: string; status?: FeeInvoiceStatus },
  ): Promise<{ items: FeeInvoiceWithRelations[]; total: number }> {
    const where: Prisma.FeeInvoiceWhereInput = {
      ...(filters.studentId ? { studentId: filters.studentId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.feeInvoice.findMany({
        where,
        include: {
          feeStructure: true,
          student: { include: { studentProfile: true } },
          payments: true,
        },
        ...this.buildPaginationArgs(pagination, ['dueDate', 'status', 'createdAt']),
      }),
      this.prisma.feeInvoice.count({ where }),
    ]);

    return { items, total };
  }
}
