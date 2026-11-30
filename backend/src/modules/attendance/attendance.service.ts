import {
  AttendanceCalculator,
  AttendanceStatus,
  Role,
  type AttendanceSummaryDto,
} from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { ValidationError } from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';
import type { AttendanceRepository } from './attendance.repository';

export class AttendanceService extends BaseService {
  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: AttendanceRepository,
    private readonly ownership: OwnershipGuard,
  ) {
    super(clock, auditLogger, eventBus);
  }

  private parseDateOnly(dateStr: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new ValidationError('Invalid date format, expected YYYY-MM-DD');
    }
    return new Date(`${dateStr}T00:00:00.000Z`);
  }

  async getDayRoster(actor: { id: string; role: Role }, courseId: string, dateStr: string) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const date = this.parseDateOnly(dateStr);
    const { enrollments, records } = await this.repo.getRosterWithAttendance(courseId, date);
    const byStudent = new Map(records.map((r) => [r.studentId, r.status]));

    return enrollments.map((e) => ({
      studentId: e.studentId,
      studentName: e.student.name,
      rollNumber: e.student.studentProfile?.rollNumber ?? null,
      status: (byStudent.get(e.studentId) ?? 'PRESENT') as AttendanceStatus,
      marked: byStudent.has(e.studentId),
    }));
  }

  async markDay(
    actor: { id: string; role: Role },
    courseId: string,
    dateStr: string,
    records: Array<{ studentId: string; status: AttendanceStatus }>,
    ip?: string | null,
  ) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const date = this.parseDateOnly(dateStr);

    await this.repo.upsertDay(courseId, date, actor.id, records);
    await this.auditLogger.log({
      actorId: actor.id,
      action: 'ATTENDANCE_MARK',
      entity: 'Course',
      entityId: courseId,
      after: { date: dateStr, count: records.length },
      ip,
    });

    return { saved: records.length, date: dateStr };
  }

  async getStudentSummary(studentId: string): Promise<AttendanceSummaryDto[]> {
    const { enrollments, records } = await this.repo.listForStudent(studentId);
    return enrollments.map((e) => {
      const courseRecords = records
        .filter((r) => r.courseId === e.courseId)
        .map((r) => r.status as AttendanceStatus);
      const stats = AttendanceCalculator.calculate(courseRecords);
      return {
        courseId: e.courseId,
        courseCode: e.course.code,
        courseName: e.course.name,
        ...stats,
      };
    });
  }
}
