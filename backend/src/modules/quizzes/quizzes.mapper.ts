import type { Course, Question, Quiz, QuizAttempt } from '@prisma/client';
import {
  QuizTimer,
  type QuestionAdminDto,
  type QuestionPublicDto,
  type QuizAttemptDto,
  type QuizAttemptStatus,
  type QuizDto,
} from '@portal/shared';

export type QuizWithRelations = Quiz & {
  course?: Course;
  questions?: Question[];
  attempts?: QuizAttempt[];
  _count?: { questions: number };
};

export class QuizMapper {
  toDto(quiz: QuizWithRelations, now: Date): QuizDto {
    const attempt = quiz.attempts?.[0] ?? null;
    return {
      id: quiz.id,
      courseId: quiz.courseId,
      courseCode: quiz.course?.code,
      courseName: quiz.course?.name,
      title: quiz.title,
      instructions: quiz.instructions,
      timeLimitMinutes: quiz.timeLimitMinutes,
      opensAt: quiz.opensAt.toISOString(),
      closesAt: quiz.closesAt.toISOString(),
      totalMarks: quiz.totalMarks,
      published: quiz.published,
      shuffleQuestions: quiz.shuffleQuestions,
      questionCount: quiz._count?.questions ?? quiz.questions?.length,
      myAttempt: attempt ? this.toAttemptDto(attempt, now) : null,
    };
  }

  toPublicQuestion(q: Question): QuestionPublicDto {
    return {
      id: q.id,
      text: q.text,
      options: q.options,
      marks: q.marks,
      order: q.order,
    };
  }

  toAdminQuestion(q: Question): QuestionAdminDto {
    return {
      ...this.toPublicQuestion(q),
      correctIndex: q.correctIndex,
    };
  }

  toAttemptDto(attempt: QuizAttempt, now: Date): QuizAttemptDto {
    return {
      id: attempt.id,
      quizId: attempt.quizId,
      studentId: attempt.studentId,
      startedAt: attempt.startedAt.toISOString(),
      deadlineAt: attempt.deadlineAt.toISOString(),
      submittedAt: attempt.submittedAt?.toISOString() ?? null,
      answers: (attempt.answers as Record<string, number>) ?? {},
      score: attempt.score,
      status: attempt.status as QuizAttemptStatus,
      remainingSeconds:
        attempt.status === 'IN_PROGRESS'
          ? QuizTimer.remainingSeconds(attempt.deadlineAt, now)
          : 0,
    };
  }
}
