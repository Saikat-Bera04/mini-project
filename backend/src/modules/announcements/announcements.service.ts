import type { AnnouncementAudience } from '@prisma/client';
import { Role } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { ForbiddenError, NotFoundError, ValidationError } from '../../core/errors/AppError';
import { Pagination } from '../../core/Pagination';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';
import { AnnouncementMapper } from './announcements.mapper';
import type { AnnouncementRepository } from './announcements.repository';

export class AnnouncementService extends BaseService {
  private readonly mapper = new AnnouncementMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: AnnouncementRepository,
    private readonly ownership: OwnershipGuard,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(
    user: { id: string; role: Role; departmentId: string | null },
    pagination: Pagination,
  ) {
    const { items, total } = await this.repo.listVisible(user, pagination);
    return { items: items.map((a) => this.mapper.toDto(a)), total };
  }

  async create(
    actor: { id: string; role: Role },
    input: {
      title: string;
      body: string;
      audience: AnnouncementAudience;
      departmentId?: string | null;
      courseId?: string | null;
      pinned: boolean;
    },
  ) {
    if (actor.role === Role.INSTRUCTOR) {
      if (input.audience !== 'COURSE' || !input.courseId) {
        throw new ForbiddenError('Instructors can only post announcements to their own courses');
      }
      await this.ownership.assertCourseInstructor(actor.id, actor.role, input.courseId);
    }

    if (input.audience === 'DEPARTMENT' && !input.departmentId) {
      throw new ValidationError('Department is required for department announcements');
    }
    if (input.audience === 'COURSE' && !input.courseId) {
      throw new ValidationError('Course is required for course announcements');
    }

    const created = await this.repo.create({
      authorId: actor.id,
      title: input.title,
      body: input.body,
      audience: input.audience,
      departmentId: input.audience === 'DEPARTMENT' ? (input.departmentId ?? null) : null,
      courseId: input.audience === 'COURSE' ? (input.courseId ?? null) : null,
      pinned: input.pinned,
      publishedAt: this.clock.now(),
    });

    const recipientIds = await this.repo.resolveAudienceUserIds(
      created.audience,
      created.departmentId,
      created.courseId,
    );

    await this.emitEvent('AnnouncementPosted', {
      announcementId: created.id,
      title: created.title,
      body: created.body.slice(0, 120),
      recipientIds: recipientIds.filter((id) => id !== actor.id),
    });

    return this.mapper.toDto(created);
  }

  async delete(actor: { id: string; role: Role }, id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Announcement not found');
    if (actor.role !== Role.ADMIN && existing.authorId !== actor.id) {
      throw new ForbiddenError('You can only delete your own announcements');
    }
    await this.repo.delete(id);
  }
}
