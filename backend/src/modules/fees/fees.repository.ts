import type { FeeCategory, FeeInvoiceStatus, Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';
import { Pagination } from '../../core/Pagination';
import type { FeeInvoiceWithRelations, FeeStructureWithDept } from './fees.mapper';

export interface InvoiceFilters {
  studentId?: string;
  status?: FeeInvoiceStatus;
  feeStructureId?: string;
  sectionId?: string;
}

export interface StructureStats {
  issued: number;
  paid: number;
  cancelled: number;
  collectedPaise: number;
}

export class FeeRepository extends BaseRepository {
  async listStructures(pagination: Pagination): Promise<{ items: FeeStructureWithDept[]; total: number }> {
    const where: Prisma.FeeStructureWhereInput = pagination.search
      ? { name: { contains: pagination.search, mode: 'insensitive' } }
      : {};

    const [items, total] = await Promise.all([
      this.prisma.feeStructure.findMany({
        where,
        include: { department: true },
        ...this.buildPaginationArgs(pagination, ['dueDate', 'name', 'createdAt'], { createdAt: 'desc' }),
      }),
      this.prisma.feeStructure.count({ where }),
    ]);
    return { items, total };
  }

  /** Issued / paid / cancelled counts and money collected, per fee structure. */
  async statsFor(structureIds: string[]): Promise<Map<string, StructureStats>> {
    const map = new Map<string, StructureStats>();
    if (structureIds.length === 0) return map;
    for (const id of structureIds) map.set(id, { issued: 0, paid: 0, cancelled: 0, collectedPaise: 0 });

    const [byStatus, collected] = await Promise.all([
      this.prisma.feeInvoice.groupBy({
        by: ['feeStructureId', 'status'],
        where: { feeStructureId: { in: structureIds } },
        _count: { _all: true },
      }),
      this.prisma.payment.findMany({
        where: { status: 'CAPTURED', invoice: { feeStructureId: { in: structureIds } } },
        select: { amountPaise: true, invoice: { select: { feeStructureId: true } } },
      }),
    ]);
    for (const row of byStatus) {
      const s = map.get(row.feeStructureId)!;
      s.issued += row._count._all;
      if (row.status === 'PAID') s.paid += row._count._all;
      if (row.status === 'CANCELLED') s.cancelled += row._count._all;
    }
    for (const p of collected) map.get(p.invoice.feeStructureId)!.collectedPaise += p.amountPaise;
    return map;
  }

  async sectionNames(ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const rows = await this.prisma.section.findMany({ where: { id: { in: ids } }, select: { id: true, name: true } });
    return new Map(rows.map((r) => [r.id, r.name]));
  }

  async findStructure(id: string) {
    return this.prisma.feeStructure.findUnique({ where: { id }, include: { department: true } });
  }

  async findStudentsByRoll(rollNumbers: string[]) {
    return this.prisma.studentProfile.findMany({
      where: { rollNumber: { in: rollNumbers } },
      select: { userId: true, rollNumber: true },
    });
  }

  async countSections(ids: string[]) {
    return this.prisma.section.count({ where: { id: { in: ids } } });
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
    description: string | null;
    sectionIds: string[];
    studentIds: string[];
  }): Promise<FeeStructureWithDept> {
    return this.prisma.feeStructure.create({ data, include: { department: true } });
  }

  /** Deletes the structure with its unpaid invoices. Refuses (returns false) if anything was paid. */
  async deleteStructureIfUnpaid(id: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const paid = await tx.feeInvoice.count({ where: { feeStructureId: id, status: 'PAID' } });
      if (paid > 0) return false;
      await tx.feeInvoice.deleteMany({ where: { feeStructureId: id } });
      await tx.feeStructure.delete({ where: { id } });
      return true;
    }, { maxWait: 10_000, timeout: 20_000 });
  }

  async issueInvoicesForStructure(structure: FeeStructureWithDept, now: Date) {
    const profileFilter: Prisma.StudentProfileWhereInput = {
      ...(structure.semester ? { semester: structure.semester } : {}),
      ...(structure.sectionIds.length > 0 ? { sectionId: { in: structure.sectionIds } } : {}),
    };
    const students = await this.prisma.user.findMany({
      where: {
        role: 'STUDENT',
        status: 'ACTIVE',
        ...(structure.departmentId ? { departmentId: structure.departmentId } : {}),
        ...(structure.studentIds.length > 0 ? { id: { in: structure.studentIds } } : {}),
        ...(Object.keys(profileFilter).length > 0 ? { studentProfile: profileFilter } : {}),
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

  async findInvoice(id: string) {
    return this.prisma.feeInvoice.findUnique({
      where: { id },
      include: { feeStructure: true, student: { include: { studentProfile: { include: { section: true } } } }, payments: true },
    });
  }

  async setInvoiceStatus(id: string, status: FeeInvoiceStatus) {
    return this.prisma.feeInvoice.update({ where: { id }, data: { status } });
  }

  /** DUE invoices past their due date are shown as OVERDUE, so filter the same way. */
  private statusWhere(status?: FeeInvoiceStatus): Prisma.FeeInvoiceWhereInput {
    const now = new Date();
    if (status === 'OVERDUE') return { status: { in: ['DUE', 'OVERDUE'] }, dueDate: { lt: now } };
    if (status === 'DUE') return { status: { in: ['DUE', 'OVERDUE'] }, dueDate: { gte: now } };
    return status ? { status } : {};
  }

  async listInvoices(
    pagination: Pagination,
    filters: InvoiceFilters,
  ): Promise<{ items: FeeInvoiceWithRelations[]; total: number }> {
    const search = pagination.search?.trim();
    const where: Prisma.FeeInvoiceWhereInput = {
      ...(filters.studentId ? { studentId: filters.studentId } : {}),
      ...this.statusWhere(filters.status),
      ...(filters.feeStructureId ? { feeStructureId: filters.feeStructureId } : {}),
      ...(filters.sectionId ? { student: { studentProfile: { sectionId: filters.sectionId } } } : {}),
      ...(search
        ? {
            OR: [
              { student: { name: { contains: search, mode: 'insensitive' } } },
              { student: { studentProfile: { rollNumber: { contains: search } } } },
              { feeStructure: { name: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.feeInvoice.findMany({
        where,
        include: {
          feeStructure: true,
          student: { include: { studentProfile: { include: { section: true } } } },
          payments: true,
        },
        ...this.buildPaginationArgs(pagination, ['dueDate', 'status', 'createdAt'], { createdAt: 'desc' }),
      }),
      this.prisma.feeInvoice.count({ where }),
    ]);

    return { items, total };
  }
}
