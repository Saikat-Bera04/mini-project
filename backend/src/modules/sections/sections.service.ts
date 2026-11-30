import type { SectionDto } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { NotFoundError } from '../../core/errors/AppError';
import { Pagination } from '../../core/Pagination';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { SectionMapper } from './sections.mapper';
import type { SectionRepository } from './sections.repository';

export class SectionService extends BaseService {
  private readonly mapper = new SectionMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: SectionRepository,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(
    pagination: Pagination,
    departmentId?: string,
  ): Promise<{ items: SectionDto[]; total: number }> {
    const { items, total } = await this.repo.list(pagination, departmentId);
    return { items: items.map((s) => this.mapper.toDto(s)), total };
  }

  async create(
    actorId: string,
    input: { name: string; departmentId: string; semester: number; academicYear: string },
    ip?: string | null,
  ): Promise<SectionDto> {
    const created = await this.repo.create(input);
    await this.auditLogger.log({
      actorId,
      action: 'SECTION_CREATE',
      entity: 'Section',
      entityId: created.id,
      after: created,
      ip,
    });
    return this.mapper.toDto(created);
  }

  async update(
    actorId: string,
    id: string,
    input: Partial<{ name: string; departmentId: string; semester: number; academicYear: string }>,
    ip?: string | null,
  ): Promise<SectionDto> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Section not found');
    const updated = await this.repo.update(id, input);
    await this.auditLogger.log({
      actorId,
      action: 'SECTION_UPDATE',
      entity: 'Section',
      entityId: id,
      before: existing,
      after: updated,
      ip,
    });
    return this.mapper.toDto(updated);
  }

  async delete(actorId: string, id: string, ip?: string | null): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Section not found');
    await this.repo.delete(id);
    await this.auditLogger.log({
      actorId,
      action: 'SECTION_DELETE',
      entity: 'Section',
      entityId: id,
      before: existing,
      ip,
    });
  }
}
