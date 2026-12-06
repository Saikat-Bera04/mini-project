import { taughtBy } from '../../core/courseAccess';
import { BaseRepository } from '../../core/BaseRepository';

export class DashboardRepository extends BaseRepository {
  async getStudentDashboardData(studentId: string, now: Date) {
    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    const dayOfWeek = now.getDay() === 0 ? 7 : now.getDay();

    const [
      user,
      enrollments,
      attendance,
      courseResults,
      invoices,
      assignments,
      quizzes,
      notices,
    ] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: studentId },
        include: { studentProfile: { include: { section: true } }, department: true },
      }),
      this.prisma.enrollment.findMany({
        where: { studentId, status: 'ACTIVE' },
        include: { course: true },
      }),
      this.prisma.attendance.findMany({ where: { studentId } }),
      this.prisma.courseResult.findMany({ where: { studentId } }),
      this.prisma.feeInvoice.findMany({
        where: { studentId, status: { in: ['DUE', 'OVERDUE'] } },
        include: { feeStructure: true },
        orderBy: { dueDate: 'asc' },
      }),
      this.prisma.assignment.findMany({
        where: {
          published: true,
          dueAt: { gte: now, lte: sevenDaysLater },
          course: { enrollments: { some: { studentId, status: 'ACTIVE' } } },
        },
        include: { course: true },
        orderBy: { dueAt: 'asc' },
      }),
      this.prisma.quiz.findMany({
        where: {
          published: true,
          closesAt: { gte: now, lte: sevenDaysLater },
          course: { enrollments: { some: { studentId, status: 'ACTIVE' } } },
        },
        include: { course: true },
        orderBy: { closesAt: 'asc' },
      }),
      this.prisma.announcement.findMany({
        where: {
          OR: [{ audience: 'ALL' }],
        },
        orderBy: [{ pinned: 'desc' }, { publishedAt: 'desc' }],
        take: 5,
      }),
    ]);

    const todaySlots = user?.studentProfile
      ? await this.prisma.timetableSlot.findMany({
          where: { sectionId: user.studentProfile.sectionId, dayOfWeek },
          include: { course: true },
          orderBy: { startTime: 'asc' },
        })
      : [];

    return {
      user,
      enrollments,
      attendance,
      courseResults,
      invoices,
      assignments,
      quizzes,
      notices,
      todaySlots,
    };
  }

  async getInstructorDashboardData(instructorId: string, now: Date) {
    const dayOfWeek = now.getDay() === 0 ? 7 : now.getDay();

    const [courses, ungradedCount, todaySlots, notices] = await Promise.all([
      this.prisma.course.findMany({
        where: taughtBy(instructorId),
        include: {
          department: true,
          _count: { select: { enrollments: { where: { status: 'ACTIVE' } } } },
        },
        orderBy: { code: 'asc' },
      }),
      this.prisma.submission.count({
        where: {
          marks: null,
          assignment: { course: taughtBy(instructorId) },
        },
      }),
      this.prisma.timetableSlot.findMany({
        where: { course: taughtBy(instructorId), dayOfWeek },
        include: { course: true, section: true },
        orderBy: { startTime: 'asc' },
      }),
      this.prisma.announcement.findMany({
        orderBy: [{ pinned: 'desc' }, { publishedAt: 'desc' }],
        take: 5,
      }),
    ]);

    return { courses, ungradedCount, todaySlots, notices };
  }

  async getAdminDashboardData() {
    const [
      studentCount,
      instructorCount,
      courseCount,
      pendingApprovals,
      departments,
      paidInvoices,
      attendanceRecords,
      auditLogs,
    ] = await Promise.all([
      this.prisma.user.count({ where: { role: 'STUDENT', status: 'ACTIVE' } }),
      this.prisma.user.count({ where: { role: 'INSTRUCTOR', status: 'ACTIVE' } }),
      this.prisma.course.count(),
      this.prisma.user.count({ where: { status: 'PENDING' } }),
      this.prisma.department.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.feeInvoice.findMany({
        where: { status: 'PAID' },
        include: { student: { select: { departmentId: true } } },
      }),
      this.prisma.attendance.findMany({
        select: { studentId: true, status: true },
      }),
      this.prisma.auditLog.findMany({
        include: { actor: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
        take: 8,
      }),
    ]);

    return {
      studentCount,
      instructorCount,
      courseCount,
      pendingApprovals,
      departments,
      paidInvoices,
      attendanceRecords,
      auditLogs,
    };
  }
}
