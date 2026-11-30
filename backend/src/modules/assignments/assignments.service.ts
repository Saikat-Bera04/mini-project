import { LatePolicy, Role, type AssignmentDto } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { NotFoundError } from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';
import { AssignmentMapper } from './assignments.mapper';
import type { AssignmentRepository } from './assignments.repository';

export class AssignmentService extends BaseService {
  private readonly mapper = new AssignmentMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: AssignmentRepository,
    private readonly ownership: OwnershipGuard,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async listByCourse(
    actor: { id: string; role: Role },
    courseId: string,
  ): Promise<AssignmentDto[]> {
    await this.ownership.assertCourseAccess(actor.id, actor.role, courseId);
    const items = await this.repo.listByCourse(courseId, actor.role === Role.STUDENT);
    return items.map((a) => this.mapper.toDto(a));
  }

  async getById(actor: { id: string; role: Role }, id: string): Promise<AssignmentDto> {
    const item = await this.repo.findById(id);
    if (!item) throw new NotFoundError('Assignment not found');
    await this.ownership.assertCourseAccess(actor.id, actor.role, item.courseId);
    return this.mapper.toDto(item);
  }

  async create(
    actor: { id: string; role: Role },
    courseId: string,
    input: {
      title: string;
      description?: string | null;
      dueAt: string;
      maxMarks: number;
      latePolicy: LatePolicy;
      published: boolean;
    },
  ): Promise<AssignmentDto> {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const created = await this.repo.create({
      courseId,
      title: input.title,
      description: input.description ?? null,
      dueAt: new Date(input.dueAt),
      maxMarks: input.maxMarks,
      latePolicy: input.latePolicy,
      published: input.published,
    });

    if (created.published) {
      const studentIds = await this.repo.listEnrolledStudentIds(courseId);
      await this.emitEvent('AssignmentCreated', {
        courseId,
        assignmentId: created.id,
        title: created.title,
        recipientIds: studentIds,
      });
    }

    return this.mapper.toDto(created);
  }

  async update(
    actor: { id: string; role: Role },
    id: string,
    input: Partial<{
      title: string;
      description: string | null;
      dueAt: string;
      maxMarks: number;
      latePolicy: LatePolicy;
      published: boolean;
    }>,
  ): Promise<AssignmentDto> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Assignment not found');
    await this.ownership.assertCourseInstructor(actor.id, actor.role, existing.courseId);

    const updated = await this.repo.update(id, {
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.dueAt !== undefined ? { dueAt: new Date(input.dueAt) } : {}),
      ...(input.maxMarks !== undefined ? { maxMarks: input.maxMarks } : {}),
      ...(input.latePolicy !== undefined ? { latePolicy: input.latePolicy } : {}),
      ...(input.published !== undefined ? { published: input.published } : {}),
    });
    return this.mapper.toDto(updated);
  }

  async delete(actor: { id: string; role: Role }, id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Assignment not found');
    await this.ownership.assertCourseInstructor(actor.id, actor.role, existing.courseId);
    await this.repo.delete(id);
  }
}
