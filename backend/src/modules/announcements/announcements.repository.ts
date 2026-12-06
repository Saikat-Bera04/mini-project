import { taughtBy } from '../../core/courseAccess';
import type { AnnouncementAudience, Prisma } from '@prisma/client';
import { Role } from '../../shared';
import { BaseRepository } from '../../core/BaseRepository';
import { Pagination } from '../../core/Pagination';
import type { AnnouncementWithRelations } from './announcements.mapper';

export class AnnouncementRepository extends BaseRepository {
  async listVisible(
    user: { id: string; role: Role; departmentId: string | null },
    pagination: Pagination,
  ): Promise<{ items: AnnouncementWithRelations[]; total: number }> {
    let where: Prisma.AnnouncementWhereInput = {};

    if (user.role === Role.STUDENT) {
      const enrollments = await this.prisma.enrollment.findMany({
        where: { studentId: user.id, status: 'ACTIVE' },
        select: { courseId: true },
      });
      const courseIds = enrollments.map((e) => e.courseId);

      where = {
        OR: [
          { audience: 'ALL' },
          ...(user.departmentId ? [{ audience: 'DEPARTMENT' as const, departmentId: user.departmentId }] : []),
          ...(courseIds.length > 0 ? [{ audience: 'COURSE' as const, courseId: { in: courseIds } }] : []),
        ],
      };
    } else if (user.role === Role.INSTRUCTOR) {
      const courses = await this.prisma.course.findMany({
        where: taughtBy(user.id),
        select: { id: true },
      });
      const courseIds = courses.map((c) => c.id);
      where = {
        OR: [
          { audience: 'ALL' },
          ...(user.departmentId ? [{ audience: 'DEPARTMENT' as const, departmentId: user.departmentId }] : []),
          ...(courseIds.length > 0 ? [{ audience: 'COURSE' as const, courseId: { in: courseIds } }] : []),
        ],
      };
    }

    if (pagination.search) {
      where = {
        AND: [
          where,
          {
            OR: [
              { title: { contains: pagination.search, mode: 'insensitive' } },
              { body: { contains: pagination.search, mode: 'insensitive' } },
            ],
          },
        ],
      };
    }

    const [items, total] = await Promise.all([
      this.prisma.announcement.findMany({
        where,
        include: {
          author: { select: { id: true, name: true } },
          department: true,
          course: true,
        },
        orderBy: [{ pinned: 'desc' }, { publishedAt: 'desc' }],
        skip: pagination.skip,
        take: pagination.take,
      }),
      this.prisma.announcement.count({ where }),
    ]);

    return { items, total };
  }

  async create(data: {
    authorId: string;
    title: string;
    body: string;
    audience: AnnouncementAudience;
    departmentId: string | null;
    courseId: string | null;
    pinned: boolean;
    publishedAt: Date;
  }): Promise<AnnouncementWithRelations> {
    return this.prisma.announcement.create({
      data,
      include: {
        author: { select: { id: true, name: true } },
        department: true,
        course: true,
      },
    });
  }

  async findById(id: string) {
    return this.prisma.announcement.findUnique({ where: { id } });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.announcement.delete({ where: { id } });
  }

  async resolveAudienceUserIds(
    audience: AnnouncementAudience,
    departmentId: string | null,
    courseId: string | null,
  ): Promise<string[]> {
    if (audience === 'ALL') {
      const users = await this.prisma.user.findMany({
        where: { status: 'ACTIVE' },
        select: { id: true },
      });
      return users.map((u) => u.id);
    }
    if (audience === 'DEPARTMENT' && departmentId) {
      const users = await this.prisma.user.findMany({
        where: { status: 'ACTIVE', departmentId },
        select: { id: true },
      });
      return users.map((u) => u.id);
    }
    if (audience === 'COURSE' && courseId) {
      const enrollments = await this.prisma.enrollment.findMany({
        where: { courseId, status: 'ACTIVE' },
        select: { studentId: true },
      });
      return enrollments.map((e) => e.studentId);
    }
    return [];
  }
}
