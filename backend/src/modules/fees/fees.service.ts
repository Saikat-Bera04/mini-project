import type { FeeCategory } from '@prisma/client';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors/AppError';
import { Pagination } from '../../core/Pagination';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { FeeMapper } from './fees.mapper';
import type { FeeRepository, InvoiceFilters } from './fees.repository';

export class FeeService extends BaseService {
  private readonly mapper = new FeeMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: FeeRepository,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async listStructures(pagination: Pagination) {
    const { items, total } = await this.repo.listStructures(pagination);
    const [stats, sectionNames] = await Promise.all([
      this.repo.statsFor(items.map((s) => s.id)),
      this.repo.sectionNames([...new Set(items.flatMap((s) => s.sectionIds))]),
    ]);
    return {
      items: items.map((s) => this.mapper.toStructureDto(s, { stats: stats.get(s.id), sectionNames })),
      total,
    };
  }

  async createStructure(
    actorId: string,
    input: {
      name: string;
      category: FeeCategory;
      amountPaise: number;
      departmentId?: string | null;
      semester?: number | null;
      academicYear: string;
      dueDate: string;
      lateFinePaisePerDay?: number | null;
      lateFineCapPaise?: number | null;
      description?: string | null;
      sectionIds?: string[];
      rollNumbers?: string[];
      issueNow?: boolean;
    },
    ip?: string | null,
  ) {
    const dueDate = new Date(input.dueDate);
    if (Number.isNaN(dueDate.getTime())) throw new ValidationError('Due date is not a valid date');

    const sectionIds = [...new Set(input.sectionIds ?? [])];
    if (sectionIds.length > 0 && (await this.repo.countSections(sectionIds)) !== sectionIds.length) {
      throw new ValidationError('One or more selected sections do not exist');
    }

    const rolls = [...new Set((input.rollNumbers ?? []).map((r) => r.trim()).filter(Boolean))];
    let studentIds: string[] = [];
    if (rolls.length > 0) {
      const found = await this.repo.findStudentsByRoll(rolls);
      const foundRolls = new Set(found.map((f) => f.rollNumber));
      const missing = rolls.filter((r) => !foundRolls.has(r));
      if (missing.length > 0) {
        throw new ValidationError(
          `No student with roll number ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? ` and ${missing.length - 5} more` : ''}`,
        );
      }
      studentIds = found.map((f) => f.userId);
    }

    const created = await this.repo.createStructure({
      name: input.name,
      category: input.category,
      amountPaise: input.amountPaise,
      departmentId: input.departmentId ?? null,
      semester: input.semester ?? null,
      academicYear: input.academicYear,
      dueDate,
      lateFinePaisePerDay: input.lateFinePaisePerDay ?? null,
      lateFineCapPaise: input.lateFineCapPaise ?? null,
      description: input.description?.trim() || null,
      sectionIds,
      studentIds,
    });

    await this.auditLogger.log({
      actorId,
      action: 'FEE_STRUCTURE_CREATE',
      entity: 'FeeStructure',
      entityId: created.id,
      after: { name: created.name, amountPaise: created.amountPaise, sectionIds, students: studentIds.length },
      ip,
    });

    const issue = input.issueNow ? await this.issueInvoices(actorId, created.id, ip) : null;
    const sectionNames = await this.repo.sectionNames(sectionIds);
    const stats = (await this.repo.statsFor([created.id])).get(created.id);
    return { ...this.mapper.toStructureDto(created, { sectionNames, stats }), issue };
  }

  async deleteStructure(actorId: string, id: string, ip?: string | null) {
    const structure = await this.repo.findStructure(id);
    if (!structure) throw new NotFoundError('Fee not found');
    const deleted = await this.repo.deleteStructureIfUnpaid(id);
    if (!deleted) {
      throw new ConflictError(
        'Some students have already paid this fee, so it cannot be deleted. Cancel the unpaid invoices instead.',
        'FEE_HAS_PAYMENTS',
      );
    }
    await this.auditLogger.log({
      actorId,
      action: 'FEE_STRUCTURE_DELETE',
      entity: 'FeeStructure',
      entityId: id,
      before: { name: structure.name, amountPaise: structure.amountPaise },
      ip,
    });
  }

  /** Cancel (waive) an unpaid invoice, or re-open a cancelled one. */
  async setInvoiceCancelled(actorId: string, invoiceId: string, cancelled: boolean, ip?: string | null) {
    const invoice = await this.repo.findInvoice(invoiceId);
    if (!invoice) throw new NotFoundError('Invoice not found');
    if (invoice.status === 'PAID') throw new ConflictError('This invoice is already paid', 'INVOICE_PAID');

    const now = this.clock.now();
    const next = cancelled ? 'CANCELLED' : now > invoice.dueDate ? 'OVERDUE' : 'DUE';
    await this.repo.setInvoiceStatus(invoiceId, next);
    await this.auditLogger.log({
      actorId,
      action: cancelled ? 'FEE_INVOICE_CANCEL' : 'FEE_INVOICE_REOPEN',
      entity: 'FeeInvoice',
      entityId: invoiceId,
      before: { status: invoice.status },
      after: { status: next },
      ip,
    });
    const updated = await this.repo.findInvoice(invoiceId);
    return this.mapper.toInvoiceDto(updated!, now);
  }

  async issueInvoices(actorId: string, structureId: string, ip?: string | null) {
    const structure = await this.repo.findStructure(structureId);
    if (!structure) throw new NotFoundError('Fee structure not found');

    const now = this.clock.now();
    const res = await this.repo.issueInvoicesForStructure(structure, now);

    await this.auditLogger.log({
      actorId,
      action: 'FEE_INVOICES_ISSUE',
      entity: 'FeeStructure',
      entityId: structureId,
      after: { issuedCount: res.issuedCount, skippedCount: res.skippedCount },
      ip,
    });

    if (res.recipientIds.length > 0) {
      await this.emitEvent('FeeInvoiceIssued', {
        title: `New fee invoice: ${structure.name}`,
        body: `Amount: INR ${(structure.amountPaise / 100).toFixed(2)}`,
        recipientIds: res.recipientIds,
      });
    }

    return { issuedCount: res.issuedCount, skippedCount: res.skippedCount };
  }

  async listInvoices(pagination: Pagination, filters: InvoiceFilters) {
    const { items, total } = await this.repo.listInvoices(pagination, filters);
    const now = this.clock.now();
    return { items: items.map((i) => this.mapper.toInvoiceDto(i, now)), total };
  }
}
