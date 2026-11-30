import {
  AttendanceCalculator,
  AttendanceStatus,
  FeeCalculator,
  GpaCalculator,
  Role,
} from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { CourseMapper } from '../courses/courses.mapper';
import type { DashboardRepository } from './dashboard.repository';

export class DashboardService extends BaseService {
  private readonly courseMapper = new CourseMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: DashboardRepository,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async getForUser(user: { id: string; role: Role }) {
    const now = this.clock.now();

    if (user.role === Role.STUDENT) {
      const data = await this.repo.getStudentDashboardData(user.id, now);
      const courseAttendance = data.enrollments.map((e) => {
        const statuses = data.attendance
          .filter((a) => a.courseId === e.courseId)
          .map((a) => a.status as AttendanceStatus);
        const stats = AttendanceCalculator.calculate(statuses);
        return {
          courseId: e.courseId,
          courseCode: e.course.code,
          courseName: e.course.name,
          ...stats,
        };
      });

      const allStatuses = data.attendance.map((a) => a.status as AttendanceStatus);
      const overallAttendance = AttendanceCalculator.calculate(allStatuses);

      const gpa = GpaCalculator.calculate(
        data.courseResults.map((r) => ({
          credits: r.credits,
          gradePoint: r.gradePoint,
          semester: r.semester,
        })),
      );

      let pendingFeesPaise = 0;
      for (const inv of data.invoices) {
        const fine = FeeCalculator.computeLateFinePaise(
          inv.dueDate,
          now,
          inv.feeStructure.lateFinePaisePerDay,
          inv.feeStructure.lateFineCapPaise,
        );
        pendingFeesPaise += inv.amountPaise + fine;
      }

      const deadlines = [
        ...data.assignments.map((a) => ({
          id: a.id,
          kind: 'ASSIGNMENT' as const,
          title: a.title,
          courseCode: a.course.code,
          courseId: a.courseId,
          dueAt: a.dueAt.toISOString(),
        })),
        ...data.quizzes.map((q) => ({
          id: q.id,
          kind: 'QUIZ' as const,
          title: q.title,
          courseCode: q.course.code,
          courseId: q.courseId,
          dueAt: q.closesAt.toISOString(),
        })),
      ].sort((a, b) => a.dueAt.localeCompare(b.dueAt));

      return {
        role: Role.STUDENT,
        overallAttendancePercent: overallAttendance.percent,
        coursesBelowThreshold: courseAttendance.filter((c) => c.belowThreshold),
        cgpa: gpa.gpa,
        pendingFeesPaise,
        nextFeeDueDate: data.invoices[0]?.dueDate.toISOString() ?? null,
        deadlines,
        notices: data.notices.map((n) => ({
          id: n.id,
          title: n.title,
          pinned: n.pinned,
          publishedAt: n.publishedAt.toISOString(),
        })),
        todayClasses: data.todaySlots.map((s) => ({
          id: s.id,
          courseCode: s.course.code,
          courseName: s.course.name,
          startTime: s.startTime,
          endTime: s.endTime,
          room: s.room,
        })),
      };
    }

    if (user.role === Role.INSTRUCTOR) {
      const data = await this.repo.getInstructorDashboardData(user.id, now);
      return {
        role: Role.INSTRUCTOR,
        courses: data.courses.map((c) => this.courseMapper.toDto(c)),
        ungradedSubmissionsCount: data.ungradedCount,
        todayClasses: data.todaySlots.map((s) => ({
          id: s.id,
          courseCode: s.course.code,
          courseName: s.course.name,
          sectionName: s.section.name,
          startTime: s.startTime,
          endTime: s.endTime,
          room: s.room,
        })),
        notices: data.notices.map((n) => ({
          id: n.id,
          title: n.title,
          pinned: n.pinned,
          publishedAt: n.publishedAt.toISOString(),
        })),
      };
    }

    const data = await this.repo.getAdminDashboardData();
    const feeByDept = data.departments.map((dept) => {
      const totalPaise = data.paidInvoices
        .filter((inv) => inv.student.departmentId === dept.id)
        .reduce((sum, inv) => sum + inv.amountPaise, 0);
      return {
        department: dept.code,
        name: dept.name,
        amountInr: Math.round(totalPaise / 100),
      };
    });

    const byStudent = new Map<string, AttendanceStatus[]>();
    for (const rec of data.attendanceRecords) {
      const arr = byStudent.get(rec.studentId) ?? [];
      arr.push(rec.status as AttendanceStatus);
      byStudent.set(rec.studentId, arr);
    }
    let belowCount = 0;
    for (const list of byStudent.values()) {
      if (AttendanceCalculator.calculate(list).belowThreshold) {
        belowCount++;
      }
    }
    const below75Percent =
      byStudent.size > 0 ? Math.round((belowCount / byStudent.size) * 100) : 0;

    return {
      role: Role.ADMIN,
      counts: {
        students: data.studentCount,
        instructors: data.instructorCount,
        courses: data.courseCount,
        pendingApprovals: data.pendingApprovals,
      },
      feeByDepartment: feeByDept,
      attendanceHealth: {
        trackedStudents: byStudent.size,
        belowThresholdCount: belowCount,
        belowThresholdPercent: below75Percent,
      },
      recentAuditLogs: data.auditLogs.map((l) => ({
        id: l.id,
        actorName: l.actor.name,
        action: l.action,
        entity: l.entity,
        createdAt: l.createdAt.toISOString(),
      })),
    };
  }
}
