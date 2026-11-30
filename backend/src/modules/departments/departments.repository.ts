import type { Department, Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';
import { Pagination } from '../../core/Pagination';

export class DepartmentRepository extends BaseRepository {
  async list(pagination: Pagination): Promise<{ items: Department[]; total: number }> {
    const where: Prisma.DepartmentWhereInput = pagination.search
      ? {
          OR: [
            { name: { contains: pagination.search, mode: 'insensitive' } },
            { code: { contains: pagination.search, mode: 'insensitive' } },
          ],
        }
      : {};

    const [items, total] = await Promise.all([
      this.prisma.department.findMany({
        where,
        ...this.buildPaginationArgs(pagination, ['name', 'code', 'createdAt'], { name: 'asc' }),
      }),
      this.prisma.department.count({ where }),
    ]);
    return { items, total };
  }

  async findById(id: string): Promise<Department | null> {
    return this.prisma.department.findUnique({ where: { id } });
  }

  async findByCode(code: string): Promise<Department | null> {
    return this.prisma.department.findUnique({ where: { code } });
  }

  async create(data: { name: string; code: string }): Promise<Department> {
    return this.prisma.department.create({ data });
  }

  async update(id: string, data: { name?: string; code?: string }): Promise<Department> {
    return this.prisma.department.update({ where: { id }, data });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.department.delete({ where: { id } });
  }
}
