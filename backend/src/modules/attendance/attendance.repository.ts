import type { AttendanceStatus } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';

export class AttendanceRepository extends BaseRepository {
  async getRosterWithAttendance(courseId: string, date: Date, sectionId?: string) {
    const [enrollments, records] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: {
          courseId,
          status: 'ACTIVE',
          ...(sectionId ? { student: { studentProfile: { sectionId } } } : {}),
        },
        include: { student: { include: { studentProfile: { include: { section: true } } } } },
        orderBy: [{ student: { studentProfile: { rollNumber: 'asc' } } }, { student: { name: 'asc' } }],
      }),
      this.prisma.attendance.findMany({
        where: { courseId, date },
      }),
    ]);
    return { enrollments, records };
  }

  async upsertDay(
    courseId: string,
    date: Date,
    markedById: string,
    records: Array<{ studentId: string; status: AttendanceStatus }>,
  ) {
    await this.prisma.$transaction(
      records.map((r) =>
        this.prisma.attendance.upsert({
          where: {
            studentId_courseId_date: {
              studentId: r.studentId,
              courseId,
              date,
            },
          },
          create: {
            courseId,
            studentId: r.studentId,
            date,
            status: r.status,
            markedById,
          },
          update: {
            status: r.status,
            markedById,
          },
        }),
      ),
    );
  }

  async listForStudent(studentId: string) {
    const [enrollments, records] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: { studentId, status: 'ACTIVE' },
        include: { course: true },
      }),
      this.prisma.attendance.findMany({
        where: { studentId },
      }),
    ]);
    return { enrollments, records };
  }
}
