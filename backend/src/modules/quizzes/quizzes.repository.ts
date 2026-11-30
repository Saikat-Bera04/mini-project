import type { Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';
import type { QuizWithRelations } from './quizzes.mapper';

export class QuizRepository extends BaseRepository {
  async listByCourse(
    courseId: string,
    publishedOnly: boolean,
    studentId?: string,
  ): Promise<QuizWithRelations[]> {
    return this.prisma.quiz.findMany({
      where: {
        courseId,
        ...(publishedOnly ? { published: true } : {}),
      },
      include: {
        course: true,
        _count: { select: { questions: true } },
        ...(studentId ? { attempts: { where: { studentId } } } : {}),
      },
      orderBy: { opensAt: 'asc' },
    });
  }

  async findById(id: string) {
    return this.prisma.quiz.findUnique({
      where: { id },
      include: {
        course: true,
        questions: { orderBy: { order: 'asc' } },
      },
    });
  }

  async createQuiz(data: {
    courseId: string;
    title: string;
    instructions: string | null;
    timeLimitMinutes: number;
    opensAt: Date;
    closesAt: Date;
    totalMarks: number;
    published: boolean;
    shuffleQuestions: boolean;
    questions: Array<{
      text: string;
      options: string[];
      correctIndex: number;
      marks: number;
      order: number;
    }>;
  }) {
    return this.prisma.quiz.create({
      data: {
        courseId: data.courseId,
        title: data.title,
        instructions: data.instructions,
        timeLimitMinutes: data.timeLimitMinutes,
        opensAt: data.opensAt,
        closesAt: data.closesAt,
        totalMarks: data.totalMarks,
        published: data.published,
        shuffleQuestions: data.shuffleQuestions,
        questions: {
          create: data.questions,
        },
      },
      include: {
        course: true,
        questions: { orderBy: { order: 'asc' } },
      },
    });
  }

  async deleteQuiz(id: string): Promise<void> {
    await this.prisma.quiz.delete({ where: { id } });
  }

  async findAttempt(quizId: string, studentId: string) {
    return this.prisma.quizAttempt.findUnique({
      where: { quizId_studentId: { quizId, studentId } },
    });
  }

  async createAttempt(data: {
    quizId: string;
    studentId: string;
    startedAt: Date;
    deadlineAt: Date;
  }) {
    return this.prisma.quizAttempt.create({ data });
  }

  async saveAnswers(attemptId: string, answers: Record<string, number>) {
    return this.prisma.quizAttempt.update({
      where: { id: attemptId },
      data: { answers: answers as Prisma.InputJsonValue },
    });
  }

  async finalizeAttempt(input: {
    attemptId: string;
    quizId: string;
    courseId: string;
    studentId: string;
    answers: Record<string, number>;
    score: number;
    totalMarks: number;
    status: 'SUBMITTED' | 'AUTO_SUBMITTED';
    submittedAt: Date;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.quizAttempt.update({
        where: { id: input.attemptId },
        data: {
          answers: input.answers as Prisma.InputJsonValue,
          score: input.score,
          status: input.status,
          submittedAt: input.submittedAt,
        },
      });

      await tx.grade.upsert({
        where: {
          studentId_sourceType_sourceId: {
            studentId: input.studentId,
            sourceType: 'QUIZ',
            sourceId: input.quizId,
          },
        },
        create: {
          studentId: input.studentId,
          courseId: input.courseId,
          sourceType: 'QUIZ',
          sourceId: input.quizId,
          marks: input.score,
          maxMarks: input.totalMarks,
          released: true,
        },
        update: {
          marks: input.score,
          maxMarks: input.totalMarks,
        },
      });

      return updated;
    });
  }

  async findExpiredInProgress(cutoff: Date) {
    return this.prisma.quizAttempt.findMany({
      where: {
        status: 'IN_PROGRESS',
        deadlineAt: { lt: cutoff },
      },
      include: {
        quiz: { include: { questions: true } },
      },
      take: 50,
    });
  }

  async listEnrolledStudentIds(courseId: string): Promise<string[]> {
    const rows = await this.prisma.enrollment.findMany({
      where: { courseId, status: 'ACTIVE' },
      select: { studentId: true },
    });
    return rows.map((r) => r.studentId);
  }
}
