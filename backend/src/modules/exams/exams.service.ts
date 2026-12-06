import type { ExamStatus, ExamType } from '@prisma/client';
import { Role } from '../../shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';
import { ExamMapper } from './exams.mapper';
import type { ExamRepository } from './exams.repository';

const TYPE_LABEL: Record<string, string> = { INTERNAL: 'Internal', MIDTERM: 'Mid-term', FINAL: 'Final' };
const fmtDate = (d: Date) =>
  d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

/**
 * Exam dates flow: teacher proposes (PENDING) → admin approves (APPROVED, published to students)
 * or rejects with a reason (REJECTED, teacher can propose again).
 */
export class ExamService extends BaseService {
  private readonly mapper = new ExamMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: ExamRepository,
    private readonly ownership: OwnershipGuard,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(user: { id: string; role: Role }, status?: ExamStatus) {
    const items = await this.repo.listForUser(user, status);
    return items.map((e) => (user.role === Role.STUDENT ? this.mapper.toStudentDto(e) : this.mapper.toDto(e)));
  }

  /** Teachers only: propose an exam date for a course they teach. */
  async propose(
    actor: { id: string; role: Role },
    input: { courseId: string; type: ExamType; date: string; startTime: string; endTime: string; room: string },
    ip?: string | null,
  ) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, input.courseId);
    const date = new Date(input.date);
    if (Number.isNaN(date.getTime())) throw new ValidationError('Exam date is not a valid date');
    const today = new Date(this.clock.now().toISOString().slice(0, 10));
    if (date < today) throw new ValidationError('Exam date cannot be in the past');
    if (input.endTime <= input.startTime) throw new ValidationError('End time must be after start time');
    const clash = await this.repo.findClash(input.courseId, date, input.startTime, input.endTime);
    if (clash) {
      throw new ConflictError(
        `This subject already has an exam at ${clash.startTime}–${clash.endTime} that day (${clash.status.toLowerCase()})`,
        'EXAM_CLASH',
      );
    }

    const created = await this.repo.create({
      courseId: input.courseId,
      type: input.type,
      date,
      startTime: input.startTime,
      endTime: input.endTime,
      room: input.room,
      requestedById: actor.id,
    });
    await this.auditLogger.log({
      actorId: actor.id,
      action: 'EXAM_PROPOSED',
      entity: 'ExamSchedule',
      entityId: created.id,
      after: { courseId: input.courseId, date: input.date, startTime: input.startTime, endTime: input.endTime },
      ip,
    });
    await this.emitEvent('ExamRequested', {
      title: `Exam date needs approval: ${created.course?.code ?? ''}`,
      body: `${created.requestedBy?.name ?? 'A teacher'} proposed a ${TYPE_LABEL[created.type]} exam for ${created.course?.name ?? 'a subject'} on ${fmtDate(date)}, ${input.startTime}–${input.endTime}.`,
      link: '/admin/exams',
      recipientIds: await this.repo.adminIds(),
    });
    return this.mapper.toDto(created);
  }

  /** Admins only: approve (publish to students) or reject a proposed exam date. */
  async review(
    actor: { id: string; role: Role },
    id: string,
    decision: 'APPROVED' | 'REJECTED',
    note: string | undefined,
    ip?: string | null,
  ) {
    const exam = await this.repo.findById(id);
    if (!exam) throw new NotFoundError('Exam not found');
    if (decision === 'REJECTED' && !note?.trim()) {
      throw new ValidationError('Give a reason so the teacher knows what to change');
    }
    if (exam.status === decision) return this.mapper.toDto(exam);

    const updated = await this.repo.review(id, {
      status: decision,
      reviewedById: actor.id,
      reviewedAt: this.clock.now(),
      reviewNote: note?.trim() || null,
    });
    await this.auditLogger.log({
      actorId: actor.id,
      action: decision === 'APPROVED' ? 'EXAM_APPROVED' : 'EXAM_REJECTED',
      entity: 'ExamSchedule',
      entityId: id,
      before: { status: exam.status },
      after: { status: decision, note: note ?? null },
      ip,
    });

    const what = `${TYPE_LABEL[exam.type]} exam · ${exam.course?.name ?? ''} · ${fmtDate(exam.date)}, ${exam.startTime}–${exam.endTime}, ${exam.room}`;
    const teacherIds = await this.repo.teacherIds(exam.courseId);
    if (decision === 'APPROVED') {
      await this.emitEvent('ExamApproved', {
        title: `New exam: ${exam.course?.name ?? 'exam'}`,
        body: what,
        link: '/student/exams',
        recipientIds: await this.repo.enrolledStudentIds(exam.courseId),
      });
      await this.emitEvent('ExamApproved', {
        title: 'Exam date approved',
        body: `${what}. Students can now see it.`,
        link: '/instructor/exams',
        recipientIds: teacherIds,
      });
    } else {
      await this.emitEvent('ExamRejected', {
        title: 'Exam date not approved',
        body: `${what}. Reason: ${note!.trim()}`,
        link: '/instructor/exams',
        recipientIds: teacherIds,
      });
    }
    return this.mapper.toDto(updated);
  }

  /**
   * Teachers can withdraw their own proposals that are not approved yet.
   * Once approved (published) only an admin can remove it.
   */
  async delete(actor: { id: string; role: Role }, id: string, ip?: string | null): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Exam not found');
    if (actor.role !== Role.ADMIN) {
      await this.ownership.assertCourseInstructor(actor.id, actor.role, existing.courseId);
      if (existing.status === 'APPROVED') {
        throw new ForbiddenError('This exam is already published. Ask the admin to cancel it.');
      }
    }
    await this.repo.delete(id);
    await this.auditLogger.log({
      actorId: actor.id,
      action: 'EXAM_DELETED',
      entity: 'ExamSchedule',
      entityId: id,
      before: { status: existing.status, date: existing.date.toISOString() },
      ip,
    });
  }
}
