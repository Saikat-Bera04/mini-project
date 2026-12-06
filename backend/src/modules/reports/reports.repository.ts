import { taughtBy } from '../../core/courseAccess';
import type { FeeCategory, Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';

export class ReportRepository extends BaseRepository {
  async attendanceRecords(filters: {
    courseId?: string;
    departmentId?: string;
    instructorId?: string;
    from?: Date;
    to?: Date;
  }) {
    const where: Prisma.AttendanceWhereInput = {
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
      ...(filters.departmentId ? { course: { departmentId: filters.departmentId } } : {}),
      ...(filters.instructorId ? { course: taughtBy(filters.instructorId) } : {}),
      ...(filters.from || filters.to
        ? {
            date: {
              ...(filters.from ? { gte: filters.from } : {}),
              ...(filters.to ? { lte: filters.to } : {}),
            },
          }
        : {}),
    };

    return this.prisma.attendance.findMany({
      where,
      include: {
        course: true,
        student: { include: { studentProfile: true } },
      },
      orderBy: [{ date: 'desc' }, { course: { code: 'asc' } }],
      take: 1000,
    });
  }

  async gradeResults(filters: {
    courseId?: string;
    departmentId?: string;
    instructorId?: string;
  }) {
    const where: Prisma.CourseResultWhereInput = {
      ...(filters.courseId ? { courseId: filters.courseId } : {}),
      ...(filters.departmentId ? { course: { departmentId: filters.departmentId } } : {}),
      ...(filters.instructorId ? { course: taughtBy(filters.instructorId) } : {}),
    };

    return this.prisma.courseResult.findMany({
      where,
      include: {
        course: true,
        student: { include: { studentProfile: true } },
      },
      orderBy: [{ course: { code: 'asc' } }, { totalPercent: 'desc' }],
      take: 1000,
    });
  }

  async submissionRows(filters: {
    courseId?: string;
    departmentId?: string;
    instructorId?: string;
  }) {
    const where: Prisma.SubmissionWhereInput = {
      ...(filters.courseId ? { assignment: { courseId: filters.courseId } } : {}),
      ...(filters.departmentId
        ? { assignment: { course: { departmentId: filters.departmentId } } }
        : {}),
      ...(filters.instructorId
        ? { assignment: { course: taughtBy(filters.instructorId) } }
        : {}),
    };

    return this.prisma.submission.findMany({
      where,
      include: {
        assignment: { include: { course: true } },
        student: { include: { studentProfile: true } },
      },
      orderBy: { submittedAt: 'desc' },
      take: 1000,
    });
  }

  async feeInvoices(filters: {
    departmentId?: string;
    category?: FeeCategory;
    from?: Date;
    to?: Date;
  }) {
    const where: Prisma.FeeInvoiceWhereInput = {
      ...(filters.departmentId ? { student: { departmentId: filters.departmentId } } : {}),
      ...(filters.category ? { feeStructure: { category: filters.category } } : {}),
      ...(filters.from || filters.to
        ? {
            createdAt: {
              ...(filters.from ? { gte: filters.from } : {}),
              ...(filters.to ? { lte: filters.to } : {}),
            },
          }
        : {}),
    };

    return this.prisma.feeInvoice.findMany({
      where,
      include: {
        feeStructure: { include: { department: true } },
        student: { include: { studentProfile: true, department: true } },
      },
      orderBy: { dueDate: 'desc' },
      take: 1000,
    });
  }
}
