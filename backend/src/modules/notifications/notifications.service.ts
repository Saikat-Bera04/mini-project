import { BaseService, type DomainEvent, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { Pagination } from '../../core/Pagination';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { NotificationMapper } from './notifications.mapper';
import type { NotificationRepository } from './notifications.repository';

export class NotificationService extends BaseService {
  private readonly mapper = new NotificationMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: NotificationRepository,
  ) {
    super(clock, auditLogger, eventBus);
    this.registerListeners();
  }

  private registerListeners(): void {
    const events = [
      'MaterialPublished',
      'AssignmentCreated',
      'GradeReleased',
      'QuizOpened',
      'FeeInvoiceIssued',
      'AnnouncementPosted',
      'PaymentCaptured',
      'ExamRequested',
      'ExamApproved',
      'ExamRejected',
    ];
    for (const type of events) {
      this.eventBus.subscribe(type, (ev) => this.handleDomainEvent(ev));
    }
  }

  private async handleDomainEvent(event: DomainEvent): Promise<void> {
    const recipientIds = (event.payload.recipientIds as string[] | undefined) ?? [];
    if (recipientIds.length === 0) return;

    const title = String(event.payload.title ?? event.type);
    const body = String(event.payload.body ?? `${event.type}: ${title}`);
    const link = (event.payload.link as string | undefined) ?? null;

    await this.repo.createMany(
      recipientIds.map((userId) => ({
        userId,
        type: event.type,
        title,
        body,
        link,
      })),
    );
  }

  async list(userId: string, pagination: Pagination) {
    const { items, total } = await this.repo.listForUser(userId, pagination);
    return { items: items.map((n) => this.mapper.toDto(n)), total };
  }

  async unreadCount(userId: string): Promise<number> {
    return this.repo.unreadCount(userId);
  }

  async markRead(id: string, userId: string): Promise<void> {
    await this.repo.markRead(id, userId, this.clock.now());
  }

  async markAllRead(userId: string): Promise<void> {
    await this.repo.markAllRead(userId, this.clock.now());
  }
}
