import type { AssessmentType, GradeSourceType } from '@prisma/client';
import {
  GpaCalculator,
  GradingPolicy,
  Role,
  type GradingWeights,
} from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { NotFoundError, ValidationError } from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { SpreadsheetParser } from '../../infrastructure/files/SpreadsheetParser';
import type { PdfService } from '../../infrastructure/pdf/PdfService';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';
import { GradeMapper } from './grades.mapper';
import type { GradeRepository } from './grades.repository';

export class GradeService extends BaseService {
  private readonly mapper = new GradeMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: GradeRepository,
    private readonly ownership: OwnershipGuard,
    private readonly pdfService: PdfService,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async listAssessments(actor: { id: string; role: Role }, courseId: string) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const items = await this.repo.listAssessments(courseId);
    return items.map((a) => this.mapper.toAssessmentDto(a));
  }

  async createAssessment(
    actor: { id: string; role: Role },
    courseId: string,
    input: { title: string; type: AssessmentType; maxMarks: number; heldOn: string },
  ) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const created = await this.repo.createAssessment({
      courseId,
      title: input.title,
      type: input.type,
      maxMarks: input.maxMarks,
      heldOn: new Date(input.heldOn),
    });
    return this.mapper.toAssessmentDto(created);
  }

  async getCourseGradebook(actor: { id: string; role: Role }, courseId: string) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const data = await this.repo.getCourseGradebookData(courseId);
    if (!data.course) throw new NotFoundError('Course not found');

    return {
      courseId: data.course.id,
      courseCode: data.course.code,
      courseName: data.course.name,
      assessments: data.assessments.map((a) => this.mapper.toAssessmentDto(a)),
      students: data.enrollments.map((e) => ({
        studentId: e.studentId,
        studentName: e.student.name,
        rollNumber: e.student.studentProfile?.rollNumber ?? null,
        grades: data.grades
          .filter((g) => g.studentId === e.studentId)
          .map((g) => this.mapper.toGradeDto(g)),
        result:
          data.results.find((r) => r.studentId === e.studentId)
            ? this.mapper.toCourseResultDto(
                data.results.find((r) => r.studentId === e.studentId)!,
              )
            : null,
      })),
    };
  }

  async enterAssessmentMarks(
    actor: { id: string; role: Role },
    assessmentId: string,
    entries: Array<{ studentId: string; marks: number }>,
    ip?: string | null,
  ) {
    const assessment = await this.repo.findAssessment(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    await this.ownership.assertCourseInstructor(actor.id, actor.role, assessment.courseId);

    for (const entry of entries) {
      if (entry.marks > assessment.maxMarks) {
        throw new ValidationError(`Marks cannot exceed ${assessment.maxMarks}`);
      }
    }

    await this.repo.upsertAssessmentMarks(
      assessment.courseId,
      assessment.id,
      assessment.maxMarks,
      entries,
    );

    await this.auditLogger.log({
      actorId: actor.id,
      action: 'GRADES_ENTER',
      entity: 'Assessment',
      entityId: assessmentId,
      after: { count: entries.length },
      ip,
    });

    return { saved: entries.length };
  }

  async importMarksFromSpreadsheet(
    actor: { id: string; role: Role },
    assessmentId: string,
    buffer: Buffer,
    ip?: string | null,
  ) {
    const assessment = await this.repo.findAssessment(assessmentId);
    if (!assessment) throw new NotFoundError('Assessment not found');
    await this.ownership.assertCourseInstructor(actor.id, actor.role, assessment.courseId);

    const parser = new SpreadsheetParser();
    const rows = parser.parseBuffer(buffer);
    const data = await this.repo.getCourseGradebookData(assessment.courseId);

    const studentByKey = new Map<string, string>();
    for (const e of data.enrollments) {
      studentByKey.set(e.student.email.toLowerCase(), e.studentId);
      if (e.student.studentProfile?.rollNumber) {
        studentByKey.set(e.student.studentProfile.rollNumber.toLowerCase(), e.studentId);
      }
    }

    const entries: Array<{ studentId: string; marks: number }> = [];
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      const idVal = (row['rollnumber'] || row['studentid'] || row['email'] || '').toLowerCase();
      const rawMarks = row['marks'] ?? row['score'] ?? '';
      const studentId = studentByKey.get(idVal);

      if (!studentId) {
        errors.push(`Row ${i + 2}: student "${idVal}" is not enrolled in this course`);
        continue;
      }

      const marks = Number(rawMarks);
      if (rawMarks === '' || Number.isNaN(marks) || marks < 0 || marks > assessment.maxMarks) {
        errors.push(`Row ${i + 2}: invalid marks "${rawMarks}" (must be 0..${assessment.maxMarks})`);
        continue;
      }

      entries.push({ studentId, marks });
    }

    if (entries.length > 0) {
      await this.repo.upsertAssessmentMarks(
        assessment.courseId,
        assessment.id,
        assessment.maxMarks,
        entries,
      );
      await this.auditLogger.log({
        actorId: actor.id,
        action: 'GRADES_IMPORT',
        entity: 'Assessment',
        entityId: assessmentId,
        after: { saved: entries.length },
        ip,
      });
    }

    return { saved: entries.length, skipped: rows.length - entries.length, errors };
  }

  async releaseGrades(
    actor: { id: string; role: Role },
    courseId: string,
    input: { sourceType: GradeSourceType; sourceId: string; released: boolean },
    ip?: string | null,
  ) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const { count, studentIds } = await this.repo.setReleaseStatus(
      courseId,
      input.sourceType,
      input.sourceId,
      input.released,
    );

    await this.auditLogger.log({
      actorId: actor.id,
      action: input.released ? 'GRADES_RELEASE' : 'GRADES_UNRELEASE',
      entity: 'Course',
      entityId: courseId,
      after: input,
      ip,
    });

    if (input.released && studentIds.length > 0) {
      await this.emitEvent('GradeReleased', {
        courseId,
        title: `${input.sourceType} grades released`,
        recipientIds: studentIds,
      });
    }

    return { updated: count };
  }

  async finalizeCourseResults(actor: { id: string; role: Role }, courseId: string, ip?: string | null) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const data = await this.repo.getCourseGradebookData(courseId);
    if (!data.course) throw new NotFoundError('Course not found');

    const weights = data.course.gradingWeights as unknown as GradingWeights;
    const assessmentTypeMap = new Map(data.assessments.map((a) => [a.id, a.type]));
    const now = this.clock.now();

    const computed = data.enrollments.map((e) => {
      const studentGrades = data.grades.filter((g) => g.studentId === e.studentId);

      const avgPct = (list: typeof studentGrades): number | null => {
        if (list.length === 0) return null;
        const earned = list.reduce((s, g) => s + g.marks, 0);
        const max = list.reduce((s, g) => s + g.maxMarks, 0);
        return max > 0 ? (earned / max) * 100 : null;
      };

      const assignmentsPct = avgPct(
        studentGrades.filter((g) => g.sourceType === 'ASSIGNMENT'),
      );
      const quizzesPct = avgPct(studentGrades.filter((g) => g.sourceType === 'QUIZ'));
      const internalPct = avgPct(
        studentGrades.filter(
          (g) =>
            g.sourceType === 'ASSESSMENT' &&
            assessmentTypeMap.get(g.sourceId) !== 'FINAL',
        ),
      );
      const finalPct = avgPct(
        studentGrades.filter(
          (g) =>
            g.sourceType === 'ASSESSMENT' &&
            assessmentTypeMap.get(g.sourceId) === 'FINAL',
        ),
      );

      const totalPercent = GradingPolicy.computeWeightedTotal(
        {
          assignmentsPercent: assignmentsPct,
          quizzesPercent: quizzesPct,
          internalPercent: internalPct,
          finalPercent: finalPct,
        },
        weights,
      );

      const { letter, gradePoint } = GradingPolicy.toLetterGrade(totalPercent);
      return {
        studentId: e.studentId,
        courseId,
        totalPercent,
        letter,
        gradePoint,
        credits: data.course!.credits,
        semester: data.course!.semester,
        finalizedAt: now,
      };
    });

    await this.repo.upsertCourseResults(computed);
    await this.auditLogger.log({
      actorId: actor.id,
      action: 'COURSE_RESULTS_FINALIZE',
      entity: 'Course',
      entityId: courseId,
      after: { count: computed.length },
      ip,
    });

    return { finalized: computed.length };
  }

  async getStudentGradebook(studentId: string) {
    const { grades, results } = await this.repo.getStudentGradebook(studentId);
    const entries = results.map((r) => ({
      credits: r.credits,
      gradePoint: r.gradePoint,
      semester: r.semester,
    }));

    const cgpaSummary = GpaCalculator.calculate(entries);
    const sgpaBySemester = GpaCalculator.calculateBySemester(entries);

    return {
      grades: grades.map((g) => ({
        ...this.mapper.toGradeDto(g),
        courseCode: g.course.code,
        courseName: g.course.name,
      })),
      results: results.map((r) => this.mapper.toCourseResultDto(r)),
      sgpaBySemester,
      cgpa: cgpaSummary.gpa,
      earnedCredits: cgpaSummary.earnedCredits,
      attemptedCredits: cgpaSummary.attemptedCredits,
    };
  }

  async generateMarksheetPdf(studentId: string): Promise<Buffer> {
    const { student, results } = await this.repo.getStudentGradebook(studentId);
    if (!student) throw new NotFoundError('Student not found');

    const entries = results.map((r) => ({
      credits: r.credits,
      gradePoint: r.gradePoint,
      semester: r.semester,
    }));
    const cgpaSummary = GpaCalculator.calculate(entries);

    return this.pdfService.renderMarksheet({
      studentName: student.name,
      rollNumber: student.studentProfile?.rollNumber ?? 'N/A',
      departmentName: student.department?.name ?? 'N/A',
      sectionName: student.studentProfile?.section.name ?? 'N/A',
      courses: results.map((r) => ({
        code: r.course.code,
        name: r.course.name,
        credits: r.credits,
        semester: r.semester,
        totalPercent: r.totalPercent,
        letter: r.letter,
        gradePoint: r.gradePoint,
      })),
      cgpa: cgpaSummary.gpa,
      earnedCredits: cgpaSummary.earnedCredits,
      generatedAt: this.clock.now(),
    });
  }
}
