import { taughtBy } from '../../core/courseAccess';
import type { ExamType } from '@prisma/client';
import { Role } from '../../shared';
import { BaseRepository } from '../../core/BaseRepository';
import type { ExamWithCourse } from './exams.mapper';

export class ExamRepository extends BaseRepository {
  async listForUser(user: { id: string; role: Role }): Promise<ExamWithCourse[]> {
    if (user.role === Role.STUDENT) {
      return this.prisma.examSchedule.findMany({
        where: {
          course: {
            enrollments: { some: { studentId: user.id, status: 'ACTIVE' } },
          },
        },
        include: { course: true },
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      });
    }

    if (user.role === Role.INSTRUCTOR) {
      return this.prisma.examSchedule.findMany({
        where: { course: taughtBy(user.id) },
        include: { course: true },
        orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
      });
    }

    return this.prisma.examSchedule.findMany({
      include: { course: true },
      orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
    });
  }

  async findById(id: string) {
    return this.prisma.examSchedule.findUnique({ where: { id } });
  }

  async create(data: {
    courseId: string;
    type: ExamType;
    date: Date;
    startTime: string;
    endTime: string;
    room: string;
  }): Promise<ExamWithCourse> {
    return this.prisma.examSchedule.create({ data, include: { course: true } });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.examSchedule.delete({ where: { id } });
  }
}
