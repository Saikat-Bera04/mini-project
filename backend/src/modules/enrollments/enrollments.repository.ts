import type { Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';
import { Pagination } from '../../core/Pagination';
import type { EnrollmentWithRelations } from './enrollments.mapper';

export class EnrollmentRepository extends BaseRepository {
  async list(
    pagination: Pagination,
    filters: { studentId?: string; courseId?: string },
  ): Promise<{ items: EnrollmentWithRelations[]; total: number }> {
    const where: Prisma.EnrollmentWhereInput = {
      ...(filters.studentId ? { studentId: filters.studentId } : {}),
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
    };

    const [items, total] = await Promise.all([
      this.prisma.enrollment.findMany({
        where,
        include: {
          student: { include: { studentProfile: true } },
          course: true,
        },
        ...this.buildPaginationArgs(pagination, ['createdAt', 'status']),
      }),
      this.prisma.enrollment.count({ where }),
    ]);

    return { items, total };
  }

  async findCourseWithCount(courseId: string) {
    return this.prisma.course.findUnique({
      where: { id: courseId },
      include: {
        _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
      },
    });
  }

  async findByStudentAndCourse(studentId: string, courseId: string) {
    return this.prisma.enrollment.findUnique({
      where: { studentId_courseId: { studentId, courseId } },
    });
  }

  async upsertActive(studentId: string, courseId: string): Promise<EnrollmentWithRelations> {
    return this.prisma.enrollment.upsert({
      where: { studentId_courseId: { studentId, courseId } },
      create: { studentId, courseId, status: 'ACTIVE' },
      update: { status: 'ACTIVE' },
      include: {
        student: { include: { studentProfile: true } },
        course: true,
      },
    });
  }

  async markDropped(studentId: string, courseId: string): Promise<EnrollmentWithRelations> {
    return this.prisma.enrollment.update({
      where: { studentId_courseId: { studentId, courseId } },
      data: { status: 'DROPPED' },
      include: {
        student: { include: { studentProfile: true } },
        course: true,
      },
    });
  }

  async bulkEnrollSection(
    sectionId: string,
    courseId: string,
  ): Promise<{ enrolledCount: number; skippedCount: number }> {
    return this.prisma.$transaction(async (tx) => {
      const students = await tx.studentProfile.findMany({
        where: { sectionId, user: { status: 'ACTIVE' } },
        select: { userId: true },
      });

      const existing = await tx.enrollment.findMany({
        where: {
          courseId,
          studentId: { in: students.map((s) => s.userId) },
        },
        select: { studentId: true, status: true },
      });
      const existingMap = new Map(existing.map((e) => [e.studentId, e.status]));

      let enrolledCount = 0;
      let skippedCount = 0;

      for (const s of students) {
        const status = existingMap.get(s.userId);
        if (status === 'ACTIVE') {
          skippedCount++;
          continue;
        }
        if (status === 'DROPPED') {
          await tx.enrollment.update({
            where: { studentId_courseId: { studentId: s.userId, courseId } },
            data: { status: 'ACTIVE' },
          });
          enrolledCount++;
        } else {
          await tx.enrollment.create({
            data: { studentId: s.userId, courseId, status: 'ACTIVE' },
          });
          enrolledCount++;
        }
      }

      return { enrolledCount, skippedCount };
    });
  }
}
