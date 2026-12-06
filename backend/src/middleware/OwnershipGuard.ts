import type { PrismaClient } from '@prisma/client';
import { Role } from '../shared';
import { ForbiddenError, NotFoundError } from '../core/errors/AppError';

export class OwnershipGuard {
  constructor(private readonly prisma: PrismaClient) {}

  async assertCourseAccess(userId: string, role: Role, courseId: string): Promise<void> {
    if (role === Role.ADMIN) return;

    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        instructorId: true,
        coInstructors: { where: { id: userId }, select: { id: true } },
      },
    });
    if (!course) {
      throw new NotFoundError('Course not found');
    }

    if (role === Role.INSTRUCTOR) {
      if (course.instructorId !== userId && course.coInstructors.length === 0) {
        throw new ForbiddenError('You do not teach this course');
      }
      return;
    }

    const enrollment = await this.prisma.enrollment.findUnique({
      where: {
        studentId_courseId: {
          studentId: userId,
          courseId,
        },
      },
      select: { status: true },
    });

    if (!enrollment || enrollment.status !== 'ACTIVE') {
      throw new ForbiddenError('You are not enrolled in this course');
    }
  }

  async assertCourseInstructor(userId: string, role: Role, courseId: string): Promise<void> {
    if (role === Role.ADMIN) return;

    const course = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: {
        id: true,
        instructorId: true,
        coInstructors: { where: { id: userId }, select: { id: true } },
      },
    });
    if (!course) {
      throw new NotFoundError('Course not found');
    }
    if (
      role !== Role.INSTRUCTOR ||
      (course.instructorId !== userId && course.coInstructors.length === 0)
    ) {
      throw new ForbiddenError('You do not teach this course');
    }
  }

  assertSelfOrAdmin(userId: string, role: Role, targetUserId: string): void {
    if (role === Role.ADMIN) return;
    if (userId !== targetUserId) {
      throw new ForbiddenError('You can only access your own resources');
    }
  }
}
