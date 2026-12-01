import type { Prisma, Role, UserStatus } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';
import { Pagination } from '../../core/Pagination';
import type { AuditWithActor, FullUser } from './users.mapper';

export class UserRepository extends BaseRepository {
  async list(
    pagination: Pagination,
    filters: { role?: Role; status?: UserStatus; departmentId?: string; sectionId?: string },
  ): Promise<{ items: FullUser[]; total: number }> {
    const where: Prisma.UserWhereInput = {
      ...(filters.role ? { role: filters.role } : {}),
      ...(filters.status ? { status: filters.status } : {}),
      ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
      ...(filters.sectionId ? { studentProfile: { sectionId: filters.sectionId } } : {}),
      ...(pagination.search
        ? {
            OR: [
              { name: { contains: pagination.search, mode: 'insensitive' } },
              { email: { contains: pagination.search, mode: 'insensitive' } },
              {
                studentProfile: {
                  rollNumber: { contains: pagination.search, mode: 'insensitive' },
                },
              },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        include: {
          department: true,
          studentProfile: { include: { section: true } },
        },
        skip: pagination.skip,
        take: pagination.take,
        // Explicit ?sort= wins; otherwise staff first, then students in roll-number order
        orderBy: pagination.sort
          ? pagination.toOrderBy(['name', 'email', 'role', 'status', 'createdAt'])
          : [{ role: 'asc' }, { studentProfile: { rollNumber: 'asc' } }, { name: 'asc' }],
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, total };
  }

  async findById(id: string): Promise<FullUser | null> {
    return this.prisma.user.findUnique({
      where: { id },
      include: {
        department: true,
        studentProfile: { include: { section: true } },
      },
    });
  }

  async findByEmail(email: string) {
    return this.prisma.user.findFirst({
      where: { email: { equals: email.trim(), mode: 'insensitive' } },
    });
  }

  async createUser(data: {
    name: string;
    email: string;
    passwordHash: string;
    role: Role;
    status: UserStatus;
    departmentId: string | null;
    studentProfile?: {
      rollNumber: string;
      sectionId: string;
      semester: number;
      batchYear: number;
    };
  }): Promise<FullUser> {
    return this.prisma.user.create({
      data: {
        name: data.name,
        email: data.email.toLowerCase(),
        passwordHash: data.passwordHash,
        role: data.role,
        status: data.status,
        departmentId: data.departmentId,
        ...(data.studentProfile
          ? { studentProfile: { create: data.studentProfile } }
          : {}),
      },
      include: {
        department: true,
        studentProfile: { include: { section: true } },
      },
    });
  }

  async updateUser(
    id: string,
    data: {
      name?: string;
      email?: string;
      role?: Role;
      status?: UserStatus;
      departmentId?: string | null;
      studentProfile?: {
        rollNumber?: string;
        sectionId?: string;
        semester?: number;
        batchYear?: number;
      };
    },
  ): Promise<FullUser> {
    return this.prisma.user.update({
      where: { id },
      data: {
        ...(data.name !== undefined ? { name: data.name } : {}),
        ...(data.email !== undefined ? { email: data.email.toLowerCase() } : {}),
        ...(data.role !== undefined ? { role: data.role } : {}),
        ...(data.status !== undefined ? { status: data.status } : {}),
        ...(data.departmentId !== undefined ? { departmentId: data.departmentId } : {}),
        ...(data.studentProfile
          ? { studentProfile: { update: data.studentProfile } }
          : {}),
      },
      include: {
        department: true,
        studentProfile: { include: { section: true } },
      },
    });
  }

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await this.prisma.user.update({
      where: { id },
      data: { passwordHash },
    });
  }

  async deleteUser(id: string): Promise<void> {
    await this.prisma.user.delete({ where: { id } });
  }

  async listAuditLogs(
    pagination: Pagination,
    entity?: string,
  ): Promise<{ items: AuditWithActor[]; total: number }> {
    const where: Prisma.AuditLogWhereInput = {
      ...(entity ? { entity } : {}),
      ...(pagination.search
        ? {
            OR: [
              { action: { contains: pagination.search, mode: 'insensitive' } },
              { entity: { contains: pagination.search, mode: 'insensitive' } },
              { actor: { name: { contains: pagination.search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        include: { actor: { select: { name: true } } },
        ...this.buildPaginationArgs(pagination, ['createdAt', 'action', 'entity'], {
          createdAt: 'desc',
        }),
      }),
      this.prisma.auditLog.count({ where }),
    ]);

    return { items, total };
  }

  async getLookupMaps() {
    const [departments, sections] = await Promise.all([
      this.prisma.department.findMany(),
      this.prisma.section.findMany(),
    ]);
    return { departments, sections };
  }
}
