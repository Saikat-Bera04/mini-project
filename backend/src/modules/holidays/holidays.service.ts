import type { Holiday, HolidayCategory } from '@prisma/client';
import type { HolidayDto } from '../../shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { NotFoundError } from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import type { HolidayRepository } from './holidays.repository';

interface HolidayInput {
  date: string;
  name: string;
  category: HolidayCategory;
  description?: string | null;
}

export class HolidayService extends BaseService {
  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: HolidayRepository,
  ) {
    super(clock, auditLogger, eventBus);
  }

  private toDto(h: Holiday): HolidayDto {
    return {
      id: h.id,
      date: h.date.toISOString().slice(0, 10),
      name: h.name,
      category: h.category,
      description: h.description,
      year: h.year,
    };
  }

  async list(filters: { year?: number; category?: HolidayCategory }) {
    const [items, years] = await Promise.all([this.repo.list(filters), this.repo.years()]);
    return { items: items.map((h) => this.toDto(h)), years: years.map((y) => y.year) };
  }

  async create(actorId: string, input: HolidayInput, ip?: string | null) {
    const date = new Date(`${input.date}T00:00:00.000Z`);
    const created = await this.repo.create({
      date,
      year: date.getUTCFullYear(),
      name: input.name,
      category: input.category,
      description: input.description ?? null,
    });
    await this.auditLogger.log({ actorId, action: 'HOLIDAY_CREATE', entity: 'Holiday', entityId: created.id, after: input, ip });
    return this.toDto(created);
  }

  async update(actorId: string, id: string, input: Partial<HolidayInput>, ip?: string | null) {
    if (!(await this.repo.findById(id))) throw new NotFoundError('Holiday not found');
    const date = input.date ? new Date(`${input.date}T00:00:00.000Z`) : undefined;
    const updated = await this.repo.update(id, {
      ...(date ? { date, year: date.getUTCFullYear() } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
    });
    await this.auditLogger.log({ actorId, action: 'HOLIDAY_UPDATE', entity: 'Holiday', entityId: id, after: input, ip });
    return this.toDto(updated);
  }

  async delete(actorId: string, id: string, ip?: string | null) {
    if (!(await this.repo.findById(id))) throw new NotFoundError('Holiday not found');
    await this.repo.delete(id);
    await this.auditLogger.log({ actorId, action: 'HOLIDAY_DELETE', entity: 'Holiday', entityId: id, ip });
  }
}
