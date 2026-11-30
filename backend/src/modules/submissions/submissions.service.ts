import crypto from 'node:crypto';
import {
  LatePolicy,
  LateSubmissionPolicy,
  Role,
  type SubmissionDto,
} from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { NotFoundError, ValidationError } from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { FileValidator } from '../../infrastructure/files/FileValidator';
import type { IStorageProvider } from '../../infrastructure/storage/IStorageProvider';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';
import { SubmissionMapper } from './submissions.mapper';
import type { SubmissionRepository } from './submissions.repository';

export class SubmissionService extends BaseService {
  private readonly mapper = new SubmissionMapper();
  private static readonly MAX_BYTES = 10 * 1024 * 1024;

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: SubmissionRepository,
    private readonly ownership: OwnershipGuard,
    private readonly storage: IStorageProvider,
    private readonly fileValidator: FileValidator,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async getMySubmission(studentId: string, assignmentId: string): Promise<SubmissionDto | null> {
    const assignment = await this.repo.findAssignment(assignmentId);
    if (!assignment) throw new NotFoundError('Assignment not found');
    await this.ownership.assertCourseAccess(studentId, Role.STUDENT, assignment.courseId);

    const sub = await this.repo.findByAssignmentAndStudent(assignmentId, studentId);
    return sub ? this.mapper.toDto(sub) : null;
  }

  async getMatrix(actor: { id: string; role: Role }, assignmentId: string) {
    const assignment = await this.repo.findAssignment(assignmentId);
    if (!assignment) throw new NotFoundError('Assignment not found');
    await this.ownership.assertCourseInstructor(actor.id, actor.role, assignment.courseId);

    const { enrollments, submissions } = await this.repo.listMatrix(
      assignmentId,
      assignment.courseId,
    );
    const subByStudent = new Map(submissions.map((s) => [s.studentId, s]));

    return enrollments.map((e) => {
      const sub = subByStudent.get(e.studentId);
      const status = !sub ? 'MISSING' : sub.isLate ? 'LATE' : 'SUBMITTED';
      return {
        studentId: e.studentId,
        studentName: e.student.name,
        rollNumber: e.student.studentProfile?.rollNumber ?? null,
        status,
        submission: sub ? this.mapper.toDto(sub) : null,
      };
    });
  }

  async submit(
    studentId: string,
    assignmentId: string,
    file?: Express.Multer.File,
  ): Promise<SubmissionDto> {
    const assignment = await this.repo.findAssignment(assignmentId);
    if (!assignment) throw new NotFoundError('Assignment not found');
    await this.ownership.assertCourseAccess(studentId, Role.STUDENT, assignment.courseId);

    if (!file) {
      throw new ValidationError('Submission file is required');
    }

    const now = this.clock.now();
    const evaluation = LateSubmissionPolicy.evaluate(
      assignment.dueAt,
      now,
      assignment.latePolicy as LatePolicy,
    );
    if (!evaluation.allowed) {
      throw new ValidationError('Submission deadline has passed', undefined, 'DEADLINE_PASSED');
    }

    const validated = await this.fileValidator.validateBuffer(
      file.buffer,
      FileValidator.SUBMISSION_ALLOWED_MIMES,
      SubmissionService.MAX_BYTES,
    );

    const existing = await this.repo.findByAssignmentAndStudent(assignmentId, studentId);
    if (existing) {
      await this.storage.delete(existing.fileKey);
    }

    const fileKey = `submissions/${crypto.randomUUID()}.${validated.ext}`;
    await this.storage.save(fileKey, file.buffer);

    const saved = await this.repo.upsertSubmission({
      assignmentId,
      studentId,
      fileKey,
      fileName: file.originalname,
      submittedAt: now,
      isLate: evaluation.isLate,
    });

    return this.mapper.toDto(saved);
  }

  async grade(
    actor: { id: string; role: Role },
    submissionId: string,
    input: { marks: number; feedback?: string | null },
    ip?: string | null,
  ): Promise<SubmissionDto> {
    const existing = await this.repo.findById(submissionId);
    if (!existing) throw new NotFoundError('Submission not found');
    await this.ownership.assertCourseInstructor(
      actor.id,
      actor.role,
      existing.assignment.courseId,
    );

    if (input.marks > existing.assignment.maxMarks) {
      throw new ValidationError(`Marks cannot exceed ${existing.assignment.maxMarks}`);
    }

    const graded = await this.repo.gradeSubmission({
      submissionId,
      assignmentId: existing.assignmentId,
      courseId: existing.assignment.courseId,
      studentId: existing.studentId,
      marks: input.marks,
      maxMarks: existing.assignment.maxMarks,
      feedback: input.feedback ?? null,
      gradedById: actor.id,
      gradedAt: this.clock.now(),
    });

    await this.auditLogger.log({
      actorId: actor.id,
      action: 'SUBMISSION_GRADE',
      entity: 'Submission',
      entityId: submissionId,
      before: { marks: existing.marks },
      after: { marks: graded.marks },
      ip,
    });

    await this.emitEvent('GradeReleased', {
      courseId: existing.assignment.courseId,
      title: existing.assignment.title,
      recipientIds: [existing.studentId],
    });

    return this.mapper.toDto(graded);
  }
}
