import type { Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';
import { Pagination } from '../../core/Pagination';
import type { SectionWithDepartment } from './sections.mapper';

export class SectionRepository extends BaseRepository {
  async list(
    pagination: Pagination,
    departmentId?: string,
  ): Promise<{ items: SectionWithDepartment[]; total: number }> {
    const where: Prisma.SectionWhereInput = {
      ...(departmentId ? { departmentId } : {}),
      ...(pagination.search
        ? {
            OR: [
              { name: { contains: pagination.search, mode: 'insensitive' } },
              { academicYear: { contains: pagination.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.section.findMany({
        where,
        include: { department: true },
        ...this.buildPaginationArgs(pagination, ['name', 'semester', 'academicYear', 'createdAt'], {
          name: 'asc',
        }),
      }),
      this.prisma.section.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id: string): Promise<SectionWithDepartment | null> {
    return this.prisma.section.findUnique({ where: { id }, include: { department: true } });
  }

  async create(data: {
    name: string;
    departmentId: string;
    semester: number;
    academicYear: string;
  }): Promise<SectionWithDepartment> {
    return this.prisma.section.create({ data, include: { department: true } });
  }

  async update(
    id: string,
    data: Partial<{ name: string; departmentId: string; semester: number; academicYear: string }>,
  ): Promise<SectionWithDepartment> {
    return this.prisma.section.update({ where: { id }, data, include: { department: true } });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.section.delete({ where: { id } });
  }
}
