import type { Role } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { TimetableMapper } from './timetable.mapper';
import type { TimetableRepository } from './timetable.repository';

export class TimetableService extends BaseService {
  private readonly mapper = new TimetableMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: TimetableRepository,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(user: { id: string; role: Role }, sectionId?: string) {
    const items = await this.repo.listForUser(user, sectionId);
    return items.map((s) => this.mapper.toDto(s));
  }

  async create(
    actorId: string,
    input: {
      sectionId: string;
      courseId: string;
      dayOfWeek: number;
      startTime: string;
      endTime: string;
      room: string;
    },
    ip?: string | null,
  ) {
    const created = await this.repo.create(input);
    await this.auditLogger.log({
      actorId,
      action: 'TIMETABLE_SLOT_CREATE',
      entity: 'TimetableSlot',
      entityId: created.id,
      after: input,
      ip,
    });
    return this.mapper.toDto(created);
  }

  async delete(actorId: string, id: string, ip?: string | null): Promise<void> {
    await this.repo.delete(id);
    await this.auditLogger.log({
      actorId,
      action: 'TIMETABLE_SLOT_DELETE',
      entity: 'TimetableSlot',
      entityId: id,
      ip,
    });
  }
}
