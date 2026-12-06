import { taughtBy } from '../../core/courseAccess';
import type { Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';
import { Pagination } from '../../core/Pagination';
import type { CourseWithRelations } from './courses.mapper';

export class CourseRepository extends BaseRepository {
  async list(
    pagination: Pagination,
    filters: {
      departmentId?: string;
      instructorId?: string;
      enrolledStudentId?: string;
      openOnly?: boolean;
    },
  ): Promise<{ items: CourseWithRelations[]; total: number }> {
    const where: Prisma.CourseWhereInput = {
      ...(filters.departmentId ? { departmentId: filters.departmentId } : {}),
      ...(filters.instructorId ? taughtBy(filters.instructorId) : {}),
      ...(filters.openOnly ? { isOpenForEnrollment: true } : {}),
      ...(filters.enrolledStudentId
        ? {
            enrollments: {
              some: {
                studentId: filters.enrolledStudentId,
                status: 'ACTIVE',
              },
            },
          }
        : {}),
      ...(pagination.search
        ? {
            OR: [
              { code: { contains: pagination.search, mode: 'insensitive' } },
              { name: { contains: pagination.search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        include: {
          department: true,
          instructor: { select: { id: true, name: true } },
        coInstructors: { select: { id: true, name: true } },
          _count: {
            select: {
              enrollments: { where: { status: 'ACTIVE' } },
            },
          },
        },
        ...this.buildPaginationArgs(pagination, ['code', 'name', 'semester', 'createdAt'], {
          code: 'asc',
        }),
      }),
      this.prisma.course.count({ where }),
    ]);

    return { items, total };
  }

  async findById(id: string): Promise<CourseWithRelations | null> {
    return this.prisma.course.findUnique({
      where: { id },
      include: {
        department: true,
        instructor: { select: { id: true, name: true } },
        coInstructors: { select: { id: true, name: true } },
        _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
      },
    });
  }

  async findByCode(code: string) {
    return this.prisma.course.findUnique({ where: { code } });
  }

  async create(data: Prisma.CourseUncheckedCreateInput): Promise<CourseWithRelations> {
    return this.prisma.course.create({
      data,
      include: {
        department: true,
        instructor: { select: { id: true, name: true } },
        coInstructors: { select: { id: true, name: true } },
        _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
      },
    });
  }

  async update(
    id: string,
    data: Prisma.CourseUncheckedUpdateInput,
  ): Promise<CourseWithRelations> {
    return this.prisma.course.update({
      where: { id },
      data,
      include: {
        department: true,
        instructor: { select: { id: true, name: true } },
        coInstructors: { select: { id: true, name: true } },
        _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
      },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.course.delete({ where: { id } });
  }

  async listStudentsInCourse(courseId: string) {
    return this.prisma.enrollment.findMany({
      where: { courseId, status: 'ACTIVE' },
      include: {
        student: {
          include: {
            studentProfile: { include: { section: true } },
          },
        },
      },
      orderBy: { student: { name: 'asc' } },
    });
  }
}
