import type { IClock } from './Clock';
import type { AuditLogger } from '../infrastructure/audit/AuditLogger';

export interface DomainEvent {
  type: string;
  payload: Record<string, unknown>;
}

export interface IDomainEventBus {
  emit(event: DomainEvent): Promise<void>;
  subscribe(type: string, handler: (event: DomainEvent) => Promise<void>): void;
}

export class DomainEventBus implements IDomainEventBus {
  private readonly handlers = new Map<string, Array<(event: DomainEvent) => Promise<void>>>();

  subscribe(type: string, handler: (event: DomainEvent) => Promise<void>): void {
    const existing = this.handlers.get(type) ?? [];
    existing.push(handler);
    this.handlers.set(type, existing);
  }

  async emit(event: DomainEvent): Promise<void> {
    const listeners = this.handlers.get(event.type) ?? [];
    for (const listener of listeners) {
      await listener(event);
    }
  }
}

export abstract class BaseService {
  constructor(
    protected readonly clock: IClock,
    protected readonly auditLogger: AuditLogger,
    protected readonly eventBus: IDomainEventBus,
  ) {}

  protected async emitEvent(type: string, payload: Record<string, unknown>): Promise<void> {
    await this.eventBus.emit({ type, payload });
  }
}
