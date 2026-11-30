import type { FeeCategory, FeeInvoiceStatus } from '@prisma/client';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { NotFoundError } from '../../core/errors/AppError';
import { Pagination } from '../../core/Pagination';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { FeeMapper } from './fees.mapper';
import type { FeeRepository } from './fees.repository';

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
    return { items: items.map((s) => this.mapper.toStructureDto(s)), total };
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
    },
    ip?: string | null,
  ) {
    const created = await this.repo.createStructure({
      name: input.name,
      category: input.category,
      amountPaise: input.amountPaise,
      departmentId: input.departmentId ?? null,
      semester: input.semester ?? null,
      academicYear: input.academicYear,
      dueDate: new Date(input.dueDate),
      lateFinePaisePerDay: input.lateFinePaisePerDay ?? null,
      lateFineCapPaise: input.lateFineCapPaise ?? null,
    });

    await this.auditLogger.log({
      actorId,
      action: 'FEE_STRUCTURE_CREATE',
      entity: 'FeeStructure',
      entityId: created.id,
      after: { name: created.name, amountPaise: created.amountPaise },
      ip,
    });

    return this.mapper.toStructureDto(created);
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

  async listInvoices(
    pagination: Pagination,
    filters: { studentId?: string; status?: FeeInvoiceStatus },
  ) {
    const { items, total } = await this.repo.listInvoices(pagination, filters);
    const now = this.clock.now();
    return { items: items.map((i) => this.mapper.toInvoiceDto(i, now)), total };
  }
}
