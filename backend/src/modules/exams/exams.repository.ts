import type { ExamStatus, ExamType, Prisma } from '@prisma/client';
import { taughtBy } from '../../core/courseAccess';
import { Role } from '../../shared';
import { BaseRepository } from '../../core/BaseRepository';
import type { ExamWithCourse } from './exams.mapper';

const include = {
  course: { include: { instructor: { select: { name: true } } } },
  requestedBy: { select: { name: true } },
  reviewedBy: { select: { name: true } },
} satisfies Prisma.ExamScheduleInclude;

export class ExamRepository extends BaseRepository {
  /**
   * Students: only APPROVED exams of courses they are enrolled in.
   * Teachers: every exam of their courses, with its approval status.
   * Admins: everything (optionally one status).
   */
  async listForUser(user: { id: string; role: Role }, status?: ExamStatus): Promise<ExamWithCourse[]> {
    let where: Prisma.ExamScheduleWhereInput;
    if (user.role === Role.STUDENT) {
      where = {
        status: 'APPROVED',
        course: { enrollments: { some: { studentId: user.id, status: 'ACTIVE' } } },
      };
    } else if (user.role === Role.INSTRUCTOR) {
      where = { course: taughtBy(user.id), ...(status ? { status } : {}) };
    } else {
      where = status ? { status } : {};
    }
    return this.prisma.examSchedule.findMany({
      where,
      include,
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  async findById(id: string): Promise<ExamWithCourse | null> {
    return this.prisma.examSchedule.findUnique({ where: { id }, include });
  }

  async create(data: {
    courseId: string;
    type: ExamType;
    date: Date;
    startTime: string;
    endTime: string;
    room: string;
    requestedById: string;
  }): Promise<ExamWithCourse> {
    return this.prisma.examSchedule.create({ data: { ...data, status: 'PENDING' }, include });
  }

  async review(id: string, data: { status: ExamStatus; reviewedById: string; reviewedAt: Date; reviewNote: string | null }) {
    return this.prisma.examSchedule.update({ where: { id }, data, include });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.examSchedule.delete({ where: { id } });
  }

  async adminIds(): Promise<string[]> {
    const rows = await this.prisma.user.findMany({ where: { role: 'ADMIN', status: 'ACTIVE' }, select: { id: true } });
    return rows.map((r) => r.id);
  }

  async teacherIds(courseId: string): Promise<string[]> {
    const c = await this.prisma.course.findUnique({
      where: { id: courseId },
      select: { instructorId: true, coInstructors: { select: { id: true } } },
    });
    return c ? [c.instructorId, ...c.coInstructors.map((x) => x.id)] : [];
  }

  async enrolledStudentIds(courseId: string): Promise<string[]> {
    const rows = await this.prisma.enrollment.findMany({
      where: { courseId, status: 'ACTIVE' },
      select: { studentId: true },
    });
    return rows.map((r) => r.studentId);
  }

  /** Another approved/pending exam for the same course on the same day overlapping these times */
  async findClash(courseId: string, date: Date, startTime: string, endTime: string, excludeId?: string) {
    return this.prisma.examSchedule.findFirst({
      where: {
        courseId,
        date,
        status: { in: ['PENDING', 'APPROVED'] },
        startTime: { lt: endTime },
        endTime: { gt: startTime },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
    });
  }
}
