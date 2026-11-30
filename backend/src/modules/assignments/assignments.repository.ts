import type { Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';
import type { AssignmentWithCourse } from './assignments.mapper';

export class AssignmentRepository extends BaseRepository {
  async listByCourse(courseId: string, publishedOnly: boolean): Promise<AssignmentWithCourse[]> {
    return this.prisma.assignment.findMany({
      where: {
        courseId,
        ...(publishedOnly ? { published: true } : {}),
      },
      include: { course: true },
      orderBy: { dueAt: 'asc' },
    });
  }

  async findById(id: string): Promise<AssignmentWithCourse | null> {
    return this.prisma.assignment.findUnique({
      where: { id },
      include: { course: true },
    });
  }

  async create(data: Prisma.AssignmentUncheckedCreateInput): Promise<AssignmentWithCourse> {
    return this.prisma.assignment.create({ data, include: { course: true } });
  }

  async update(
    id: string,
    data: Prisma.AssignmentUncheckedUpdateInput,
  ): Promise<AssignmentWithCourse> {
    return this.prisma.assignment.update({ where: { id }, data, include: { course: true } });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.assignment.delete({ where: { id } });
  }

  async listEnrolledStudentIds(courseId: string): Promise<string[]> {
    const rows = await this.prisma.enrollment.findMany({
      where: { courseId, status: 'ACTIVE' },
      select: { studentId: true },
    });
    return rows.map((r) => r.studentId);
  }
}
