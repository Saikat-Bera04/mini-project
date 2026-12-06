import * as XLSX from 'xlsx';
import {
  AttendanceCalculator,
  AttendanceStatus,
  Role,
  type AttendanceSummaryDto,
} from '../../shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { ValidationError } from '../../core/errors/AppError';
import type { GeminiClient } from '../../infrastructure/ai/GeminiClient';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { SpreadsheetParser } from '../../infrastructure/files/SpreadsheetParser';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';
import type { AttendanceRepository } from './attendance.repository';

type Rec = { studentId: string; status: AttendanceStatus };

const ID_KEYS = ['rollnumber', 'rollno.', 'rollno', 'roll', 'universityrollno.', 'universityrollnumber', 'studentid', 'email'];
const STATUS_KEYS = ['status', 'attendance', 'attendancestatus', 'p/a', 'present/absent', 'mark'];

function toStatus(raw: string): AttendanceStatus | null {
  const v = raw.trim().toUpperCase();
  if (['P', 'PRESENT', '1', 'Y', 'YES', 'TRUE', '✓', '✔'].includes(v)) return 'PRESENT';
  if (['A', 'ABSENT', '0', 'N', 'NO', 'FALSE', 'AB', 'X'].includes(v)) return 'ABSENT';
  if (['L', 'LATE'].includes(v)) return 'LATE';
  return null;
}

export class AttendanceService extends BaseService {
  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: AttendanceRepository,
    private readonly ownership: OwnershipGuard,
    private readonly gemini: GeminiClient,
  ) {
    super(clock, auditLogger, eventBus);
  }

  private parseDateOnly(dateStr: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      throw new ValidationError('Invalid date format, expected YYYY-MM-DD');
    }
    return new Date(`${dateStr}T00:00:00.000Z`);
  }

  async getDayRoster(actor: { id: string; role: Role }, courseId: string, dateStr: string, sectionId?: string) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const date = this.parseDateOnly(dateStr);
    const { enrollments, records } = await this.repo.getRosterWithAttendance(courseId, date, sectionId);
    const byStudent = new Map(records.map((r) => [r.studentId, r.status]));

    return enrollments.map((e) => ({
      studentId: e.studentId,
      studentName: e.student.name,
      rollNumber: e.student.studentProfile?.rollNumber ?? null,
      sectionId: e.student.studentProfile?.sectionId ?? null,
      sectionName: e.student.studentProfile?.section.name ?? null,
      status: (byStudent.get(e.studentId) ?? 'PRESENT') as AttendanceStatus,
      marked: byStudent.has(e.studentId),
    }));
  }

  async markDay(
    actor: { id: string; role: Role },
    courseId: string,
    dateStr: string,
    records: Rec[],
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

  /**
   * Import one day's attendance from an Excel/CSV sheet.
   * 1. If the sheet has a roll-number column and a status column, read it directly.
   * 2. Otherwise (registers, P/A grids, odd headers) ask Gemini to map it onto the roster.
   */
  async importDayFromSpreadsheet(
    actor: { id: string; role: Role },
    courseId: string,
    dateStr: string,
    buffer: Buffer,
    ip?: string | null,
    sectionId?: string,
  ) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const date = this.parseDateOnly(dateStr);
    const rows = new SpreadsheetParser().parseBuffer(buffer);
    const { enrollments } = await this.repo.getRosterWithAttendance(courseId, date, sectionId);
    if (enrollments.length === 0) throw new ValidationError('No students are enrolled for this selection');

    const studentByKey = new Map<string, string>();
    for (const e of enrollments) {
      studentByKey.set(e.student.email.toLowerCase(), e.studentId);
      const roll = e.student.studentProfile?.rollNumber;
      if (roll) studentByKey.set(roll.toLowerCase(), e.studentId);
    }

    const errors: string[] = [];
    let method: 'columns' | 'gemini' = 'columns';
    let notes: string | null = null;
    const byStudent = new Map<string, AttendanceStatus>();

    const keys = Object.keys(rows[0] ?? {});
    const idKey = ID_KEYS.find((k) => keys.includes(k));
    const statusKey = STATUS_KEYS.find((k) => keys.includes(k)) ?? (keys.includes(dateStr) ? dateStr : undefined);

    if (idKey && statusKey) {
      rows.forEach((row, i) => {
        const idVal = (row[idKey] ?? '').trim().toLowerCase();
        if (!idVal) return;
        const studentId = studentByKey.get(idVal);
        const status = toStatus(row[statusKey] ?? '');
        if (!studentId) errors.push(`Row ${i + 2}: "${idVal}" is not in this class`);
        else if (!status) errors.push(`Row ${i + 2}: unknown status "${row[statusKey]}"`);
        else byStudent.set(studentId, status);
      });
    }

    // Fall back to Gemini when the layout could not be read directly
    if (byStudent.size === 0) {
      if (!this.gemini.isConfigured) {
        throw new ValidationError(
          'Could not find "rollNumber" and "status" columns in the sheet. Add those columns, or set GEMINI_API_KEY so the sheet can be read automatically.',
        );
      }
      method = 'gemini';
      errors.length = 0;
      const ai = await this.extractWithGemini(buffer, dateStr, enrollments);
      notes = ai.notes ?? null;
      for (const r of ai.records ?? []) {
        const studentId = studentByKey.get(String(r.rollNumber ?? '').trim().toLowerCase());
        const status = toStatus(String(r.status ?? ''));
        if (studentId && status) byStudent.set(studentId, status);
        else if (r.rollNumber) errors.push(`Gemini: could not use "${r.rollNumber}" → "${r.status}"`);
      }
    }

    const parsed: Rec[] = [...byStudent].map(([studentId, status]) => ({ studentId, status }));
    if (parsed.length > 0) {
      await this.repo.upsertDay(courseId, date, actor.id, parsed);
      await this.auditLogger.log({
        actorId: actor.id,
        action: 'ATTENDANCE_IMPORT',
        entity: 'Course',
        entityId: courseId,
        after: { date: dateStr, saved: parsed.length, method },
        ip,
      });
    }

    return {
      saved: parsed.length,
      skipped: Math.max(0, enrollments.length - parsed.length),
      notMarked: enrollments.filter((e) => !byStudent.has(e.studentId)).map((e) => e.student.studentProfile?.rollNumber ?? e.student.name),
      errors: errors.slice(0, 50),
      method,
      notes,
    };
  }

  private async extractWithGemini(
    buffer: Buffer,
    dateStr: string,
    enrollments: Array<{ student: { name: string; studentProfile: { rollNumber: string } | null } }>,
  ) {
    const wb = XLSX.read(buffer, { type: 'buffer', raw: true });
    const sheetText = wb.SheetNames.slice(0, 3)
      .map((n) => `### Sheet: ${n}\n${XLSX.utils.sheet_to_csv(wb.Sheets[n]!, { blankrows: false })}`)
      .join('\n\n')
      .slice(0, 60_000);
    const roster = enrollments
      .map((e) => `${e.student.studentProfile?.rollNumber ?? ''} | ${e.student.name}`)
      .join('\n');

    const prompt = `You convert college attendance spreadsheets into structured data.

Class roster (roll number | name):
${roster}

Target date: ${dateStr}

Spreadsheet contents (CSV):
${sheetText}

Task: decide each roster student's attendance status for the target date.
- Match students by roll number first; use the name only when the roll number is missing. Roll numbers may be written in full, partially, or as numbers.
- Status must be PRESENT, ABSENT or LATE. P/✓/1/Y = PRESENT, A/✗/0/N/AB = ABSENT, L = LATE.
- If the sheet has one column per date, use the column for the target date (any date format). If there is only one attendance column, use it.
- If the sheet is just a list of present students (no status values), those listed are PRESENT and every other roster student is ABSENT. If it is a list of absentees, those listed are ABSENT and everyone else is PRESENT.
- Only include roster students. Never invent roll numbers. Leave a student out if the sheet gives no information about them.

Reply with JSON only: {"records":[{"rollNumber":"...","status":"PRESENT"}],"notes":"one short sentence on how the sheet was read"}`;

    return this.gemini.generateJson<{ records?: Array<{ rollNumber?: string; status?: string }>; notes?: string }>(prompt);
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
