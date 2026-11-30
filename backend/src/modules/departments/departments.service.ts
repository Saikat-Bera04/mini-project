import type { DepartmentDto } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { ConflictError, NotFoundError } from '../../core/errors/AppError';
import { Pagination } from '../../core/Pagination';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { DepartmentMapper } from './departments.mapper';
import type { DepartmentRepository } from './departments.repository';

export class DepartmentService extends BaseService {
  private readonly mapper = new DepartmentMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: DepartmentRepository,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(pagination: Pagination): Promise<{ items: DepartmentDto[]; total: number }> {
    const { items, total } = await this.repo.list(pagination);
    return { items: items.map((d) => this.mapper.toDto(d)), total };
  }

  async create(
    actorId: string,
    input: { name: string; code: string },
    ip?: string | null,
  ): Promise<DepartmentDto> {
    const existing = await this.repo.findByCode(input.code);
    if (existing) {
      throw new ConflictError('Department code already exists');
    }
    const created = await this.repo.create(input);
    await this.auditLogger.log({
      actorId,
      action: 'DEPARTMENT_CREATE',
      entity: 'Department',
      entityId: created.id,
      after: created,
      ip,
    });
    return this.mapper.toDto(created);
  }

  async update(
    actorId: string,
    id: string,
    input: { name?: string; code?: string },
    ip?: string | null,
  ): Promise<DepartmentDto> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Department not found');

    if (input.code && input.code !== existing.code) {
      const dup = await this.repo.findByCode(input.code);
      if (dup) throw new ConflictError('Department code already exists');
    }

    const updated = await this.repo.update(id, input);
    await this.auditLogger.log({
      actorId,
      action: 'DEPARTMENT_UPDATE',
      entity: 'Department',
      entityId: id,
      before: existing,
      after: updated,
      ip,
    });
    return this.mapper.toDto(updated);
  }

  async delete(actorId: string, id: string, ip?: string | null): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Department not found');
    await this.repo.delete(id);
    await this.auditLogger.log({
      actorId,
      action: 'DEPARTMENT_DELETE',
      entity: 'Department',
      entityId: id,
      before: existing,
      ip,
    });
  }
}
