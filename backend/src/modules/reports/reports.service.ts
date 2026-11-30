import type { FeeCategory } from '@prisma/client';
import { Role } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { CsvWriter } from '../../infrastructure/csv/CsvWriter';
import type { PdfService } from '../../infrastructure/pdf/PdfService';
import type { ReportRepository } from './reports.repository';

export interface ReportTable {
  title: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

export class ReportService extends BaseService {
  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: ReportRepository,
    private readonly pdfService: PdfService,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async attendanceReport(
    actor: { id: string; role: Role },
    query: { courseId?: string; departmentId?: string; from?: string; to?: string },
  ): Promise<ReportTable> {
    const rows = await this.repo.attendanceRecords({
      courseId: query.courseId,
      departmentId: query.departmentId,
      instructorId: actor.role === Role.INSTRUCTOR ? actor.id : undefined,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
    });

    return {
      title: 'Attendance Report',
      headers: ['Date', 'Course', 'Student ID', 'Student Name', 'Status'],
      rows: rows.map((r) => [
        r.date.toISOString().slice(0, 10),
        `${r.course.code} - ${r.course.name}`,
        r.student.studentProfile?.rollNumber ?? 'N/A',
        r.student.name,
        r.status,
      ]),
    };
  }

  async gradesReport(
    actor: { id: string; role: Role },
    query: { courseId?: string; departmentId?: string },
  ): Promise<ReportTable> {
    const rows = await this.repo.gradeResults({
      courseId: query.courseId,
      departmentId: query.departmentId,
      instructorId: actor.role === Role.INSTRUCTOR ? actor.id : undefined,
    });

    return {
      title: 'Grades Report',
      headers: ['Course', 'Student ID', 'Student Name', 'Percent', 'Letter', 'Points'],
      rows: rows.map((r) => [
        `${r.course.code} - ${r.course.name}`,
        r.student.studentProfile?.rollNumber ?? 'N/A',
        r.student.name,
        `${r.totalPercent.toFixed(1)}%`,
        r.letter,
        r.gradePoint,
      ]),
    };
  }

  async submissionsReport(
    actor: { id: string; role: Role },
    query: { courseId?: string; departmentId?: string },
  ): Promise<ReportTable> {
    const rows = await this.repo.submissionRows({
      courseId: query.courseId,
      departmentId: query.departmentId,
      instructorId: actor.role === Role.INSTRUCTOR ? actor.id : undefined,
    });

    return {
      title: 'Assignment Submissions Report',
      headers: ['Course', 'Assignment', 'Student ID', 'Student', 'Submitted At', 'Late', 'Marks'],
      rows: rows.map((r) => [
        r.assignment.course.code,
        r.assignment.title,
        r.student.studentProfile?.rollNumber ?? 'N/A',
        r.student.name,
        r.submittedAt.toISOString().slice(0, 16),
        r.isLate ? 'Yes' : 'No',
        r.marks !== null ? `${r.marks}/${r.assignment.maxMarks}` : 'Ungraded',
      ]),
    };
  }

  async feesReport(query: {
    departmentId?: string;
    category?: FeeCategory;
    from?: string;
    to?: string;
  }): Promise<ReportTable> {
    const rows = await this.repo.feeInvoices({
      departmentId: query.departmentId,
      category: query.category,
      from: query.from ? new Date(query.from) : undefined,
      to: query.to ? new Date(query.to) : undefined,
    });

    return {
      title: 'Fee Collection Report',
      headers: ['Department', 'Fee', 'Category', 'Student ID', 'Student', 'Amount (INR)', 'Status'],
      rows: rows.map((r) => [
        r.student.department?.name ?? 'All',
        r.feeStructure.name,
        r.feeStructure.category,
        r.student.studentProfile?.rollNumber ?? 'N/A',
        r.student.name,
        (r.amountPaise / 100).toFixed(2),
        r.status,
      ]),
    };
  }

  toCsv(table: ReportTable): string {
    return CsvWriter.serialize(table.headers, table.rows);
  }

  async toPdf(table: ReportTable): Promise<Buffer> {
    return this.pdfService.renderReport({
      title: table.title,
      subtitle: `${table.rows.length} record(s)`,
      headers: table.headers,
      rows: table.rows,
      generatedAt: this.clock.now(),
    });
  }
}
