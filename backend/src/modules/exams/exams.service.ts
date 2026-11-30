import type { ExamType } from '@prisma/client';
import type { Role } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { NotFoundError } from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';
import { ExamMapper } from './exams.mapper';
import type { ExamRepository } from './exams.repository';

export class ExamService extends BaseService {
  private readonly mapper = new ExamMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: ExamRepository,
    private readonly ownership: OwnershipGuard,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(user: { id: string; role: Role }) {
    const items = await this.repo.listForUser(user);
    return items.map((e) => this.mapper.toDto(e));
  }

  async create(
    actor: { id: string; role: Role },
    input: {
      courseId: string;
      type: ExamType;
      date: string;
      startTime: string;
      endTime: string;
      room: string;
    },
  ) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, input.courseId);
    const created = await this.repo.create({
      courseId: input.courseId,
      type: input.type,
      date: new Date(input.date),
      startTime: input.startTime,
      endTime: input.endTime,
      room: input.room,
    });
    return this.mapper.toDto(created);
  }

  async delete(actor: { id: string; role: Role }, id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Exam schedule not found');
    await this.ownership.assertCourseInstructor(actor.id, actor.role, existing.courseId);
    await this.repo.delete(id);
  }
}
