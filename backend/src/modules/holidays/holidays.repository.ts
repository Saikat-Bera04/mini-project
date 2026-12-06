import type { HolidayCategory, Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';

export class HolidayRepository extends BaseRepository {
  list(filters: { year?: number; category?: HolidayCategory }) {
    const where: Prisma.HolidayWhereInput = {
      ...(filters.year ? { year: filters.year } : {}),
      ...(filters.category ? { category: filters.category } : {}),
    };
    return this.prisma.holiday.findMany({ where, orderBy: [{ date: 'asc' }, { name: 'asc' }] });
  }

  years() {
    return this.prisma.holiday.findMany({ distinct: ['year'], select: { year: true }, orderBy: { year: 'asc' } });
  }

  findById(id: string) {
    return this.prisma.holiday.findUnique({ where: { id } });
  }

  create(data: Prisma.HolidayCreateInput) {
    return this.prisma.holiday.create({ data });
  }

  update(id: string, data: Prisma.HolidayUpdateInput) {
    return this.prisma.holiday.update({ where: { id }, data });
  }

  delete(id: string) {
    return this.prisma.holiday.delete({ where: { id } });
  }
}
