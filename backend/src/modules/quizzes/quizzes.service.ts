import { QuizTimer, Role } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';
import { QuizMapper } from './quizzes.mapper';
import type { QuizRepository } from './quizzes.repository';

export class QuizService extends BaseService {
  private readonly mapper = new QuizMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: QuizRepository,
    private readonly ownership: OwnershipGuard,
  ) {
    super(clock, auditLogger, eventBus);
  }

  private computeScore(
    questions: Array<{ id: string; correctIndex: number; marks: number }>,
    answers: Record<string, number>,
  ): number {
    let score = 0;
    for (const q of questions) {
      if (answers[q.id] === q.correctIndex) {
        score += q.marks;
      }
    }
    return score;
  }

  private async sweepExpiredAttempts(): Promise<void> {
    const now = this.clock.now();
    const cutoff = new Date(now.getTime() - QuizTimer.GRACE_SECONDS * 1000);
    const expired = await this.repo.findExpiredInProgress(cutoff);
    for (const attempt of expired) {
      const answers = (attempt.answers as Record<string, number>) ?? {};
      const score = this.computeScore(attempt.quiz.questions, answers);
      await this.repo.finalizeAttempt({
        attemptId: attempt.id,
        quizId: attempt.quizId,
        courseId: attempt.quiz.courseId,
        studentId: attempt.studentId,
        answers,
        score,
        totalMarks: attempt.quiz.totalMarks,
        status: 'AUTO_SUBMITTED',
        submittedAt: attempt.deadlineAt,
      });
    }
  }

  async listByCourse(actor: { id: string; role: Role }, courseId: string) {
    await this.sweepExpiredAttempts();
    await this.ownership.assertCourseAccess(actor.id, actor.role, courseId);
    const quizzes = await this.repo.listByCourse(
      courseId,
      actor.role === Role.STUDENT,
      actor.role === Role.STUDENT ? actor.id : undefined,
    );
    const now = this.clock.now();
    return quizzes.map((q) => this.mapper.toDto(q, now));
  }

  async getById(actor: { id: string; role: Role }, id: string) {
    await this.sweepExpiredAttempts();
    const quiz = await this.repo.findById(id);
    if (!quiz) throw new NotFoundError('Quiz not found');
    await this.ownership.assertCourseAccess(actor.id, actor.role, quiz.courseId);

    const now = this.clock.now();
    const dto = this.mapper.toDto(quiz, now);
    const questions =
      actor.role === Role.STUDENT
        ? quiz.questions.map((q) => this.mapper.toPublicQuestion(q))
        : quiz.questions.map((q) => this.mapper.toAdminQuestion(q));

    return { ...dto, questions };
  }

  async create(
    actor: { id: string; role: Role },
    courseId: string,
    input: {
      title: string;
      instructions?: string | null;
      timeLimitMinutes: number;
      opensAt: string;
      closesAt: string;
      published: boolean;
      shuffleQuestions: boolean;
      questions: Array<{
        text: string;
        options: string[];
        correctIndex: number;
        marks: number;
        order: number;
      }>;
    },
  ) {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const totalMarks = input.questions.reduce((sum, q) => sum + q.marks, 0);
    const created = await this.repo.createQuiz({
      courseId,
      title: input.title,
      instructions: input.instructions ?? null,
      timeLimitMinutes: input.timeLimitMinutes,
      opensAt: new Date(input.opensAt),
      closesAt: new Date(input.closesAt),
      totalMarks,
      published: input.published,
      shuffleQuestions: input.shuffleQuestions,
      questions: input.questions,
    });

    if (created.published) {
      const studentIds = await this.repo.listEnrolledStudentIds(courseId);
      await this.emitEvent('QuizOpened', {
        courseId,
        quizId: created.id,
        title: created.title,
        recipientIds: studentIds,
      });
    }

    return this.mapper.toDto(created, this.clock.now());
  }

  async delete(actor: { id: string; role: Role }, id: string): Promise<void> {
    const quiz = await this.repo.findById(id);
    if (!quiz) throw new NotFoundError('Quiz not found');
    await this.ownership.assertCourseInstructor(actor.id, actor.role, quiz.courseId);
    await this.repo.deleteQuiz(id);
  }

  async startAttempt(studentId: string, quizId: string) {
    await this.sweepExpiredAttempts();
    const quiz = await this.repo.findById(quizId);
    if (!quiz || !quiz.published) throw new NotFoundError('Quiz not found');
    await this.ownership.assertCourseAccess(studentId, Role.STUDENT, quiz.courseId);

    const now = this.clock.now();
    if (now.getTime() < quiz.opensAt.getTime() || now.getTime() > quiz.closesAt.getTime()) {
      throw new ValidationError('Quiz is not currently open', undefined, 'QUIZ_CLOSED');
    }

    const existing = await this.repo.findAttempt(quizId, studentId);
    if (existing) {
      throw new ConflictError('Quiz attempt already started', 'ATTEMPT_EXISTS');
    }

    const deadlineAt = QuizTimer.computeDeadline(now, quiz.timeLimitMinutes, quiz.closesAt);
    const attempt = await this.repo.createAttempt({
      quizId,
      studentId,
      startedAt: now,
      deadlineAt,
    });

    return {
      attempt: this.mapper.toAttemptDto(attempt, now),
      questions: quiz.questions.map((q) => this.mapper.toPublicQuestion(q)),
    };
  }

  async getAttempt(studentId: string, quizId: string) {
    await this.sweepExpiredAttempts();
    const quiz = await this.repo.findById(quizId);
    if (!quiz) throw new NotFoundError('Quiz not found');
    await this.ownership.assertCourseAccess(studentId, Role.STUDENT, quiz.courseId);

    const attempt = await this.repo.findAttempt(quizId, studentId);
    if (!attempt) throw new NotFoundError('No quiz attempt found');

    const now = this.clock.now();
    return {
      attempt: this.mapper.toAttemptDto(attempt, now),
      questions: quiz.questions.map((q) => this.mapper.toPublicQuestion(q)),
    };
  }

  async saveProgress(studentId: string, quizId: string, answers: Record<string, number>) {
    await this.sweepExpiredAttempts();
    const attempt = await this.repo.findAttempt(quizId, studentId);
    if (!attempt || attempt.status !== 'IN_PROGRESS') {
      throw new ValidationError('Attempt is no longer active');
    }
    const updated = await this.repo.saveAnswers(attempt.id, answers);
    return this.mapper.toAttemptDto(updated, this.clock.now());
  }

  async submitAttempt(studentId: string, quizId: string, answers: Record<string, number>) {
    await this.sweepExpiredAttempts();
    const quiz = await this.repo.findById(quizId);
    if (!quiz) throw new NotFoundError('Quiz not found');

    const attempt = await this.repo.findAttempt(quizId, studentId);
    if (!attempt) throw new NotFoundError('No quiz attempt found');

    if (attempt.status !== 'IN_PROGRESS') {
      return this.mapper.toAttemptDto(attempt, this.clock.now());
    }

    const now = this.clock.now();
    const withinGrace = QuizTimer.isWithinGrace(attempt.deadlineAt, now);
    const finalAnswers = withinGrace
      ? answers
      : ((attempt.answers as Record<string, number>) ?? {});
    const score = this.computeScore(quiz.questions, finalAnswers);

    const finalized = await this.repo.finalizeAttempt({
      attemptId: attempt.id,
      quizId: quiz.id,
      courseId: quiz.courseId,
      studentId,
      answers: finalAnswers,
      score,
      totalMarks: quiz.totalMarks,
      status: withinGrace ? 'SUBMITTED' : 'AUTO_SUBMITTED',
      submittedAt: now,
    });

    return this.mapper.toAttemptDto(finalized, now);
  }
}
