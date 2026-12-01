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
import { SpreadsheetParser } from '../../infrastructure/files/SpreadsheetParser';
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

  async importDayFromSpreadsheet(
    actor: { id: string; role: Role },
    courseId: string,
    dateStr: string,
    buffer: Buffer,
    ip?: string | null,
  ) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const date = this.parseDateOnly(dateStr);
    const parser = new SpreadsheetParser();
    const rows = parser.parseBuffer(buffer);
    const { enrollments } = await this.repo.getRosterWithAttendance(courseId, date);

    const studentByKey = new Map<string, string>();
    for (const e of enrollments) {
      studentByKey.set(e.student.email.toLowerCase(), e.studentId);
      if (e.student.studentProfile?.rollNumber) {
        studentByKey.set(e.student.studentProfile.rollNumber.toLowerCase(), e.studentId);
      }
    }

    const parsedRecords: Array<{ studentId: string; status: AttendanceStatus }> = [];
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      const idVal = (row['rollnumber'] || row['studentid'] || row['email'] || '').toLowerCase();
      const rawStatus = (row['status'] || row['attendance'] || '').toUpperCase();
      const studentId = studentByKey.get(idVal);

      if (!studentId) {
        errors.push(`Row ${i + 2}: student "${idVal}" is not enrolled in this course`);
        continue;
      }

      let status: AttendanceStatus | null = null;
      if (rawStatus === 'P' || rawStatus === 'PRESENT') status = 'PRESENT';
      else if (rawStatus === 'A' || rawStatus === 'ABSENT') status = 'ABSENT';
      else if (rawStatus === 'L' || rawStatus === 'LATE') status = 'LATE';

      if (!status) {
        errors.push(`Row ${i + 2}: invalid status "${rawStatus}" (use P/A/L or PRESENT/ABSENT/LATE)`);
        continue;
      }

      parsedRecords.push({ studentId, status });
    }

    if (parsedRecords.length > 0) {
      await this.repo.upsertDay(courseId, date, actor.id, parsedRecords);
      await this.auditLogger.log({
        actorId: actor.id,
        action: 'ATTENDANCE_IMPORT',
        entity: 'Course',
        entityId: courseId,
        after: { date: dateStr, saved: parsedRecords.length },
        ip,
      });
    }

    return { saved: parsedRecords.length, skipped: rows.length - parsedRecords.length, errors };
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
