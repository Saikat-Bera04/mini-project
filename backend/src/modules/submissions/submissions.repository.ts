import { BaseRepository } from '../../core/BaseRepository';
import type { SubmissionWithStudent } from './submissions.mapper';

export class SubmissionRepository extends BaseRepository {
  async findAssignment(assignmentId: string) {
    return this.prisma.assignment.findUnique({ where: { id: assignmentId } });
  }

  async findById(id: string) {
    return this.prisma.submission.findUnique({
      where: { id },
      include: {
        assignment: true,
        student: { include: { studentProfile: true } },
      },
    });
  }

  async findByAssignmentAndStudent(
    assignmentId: string,
    studentId: string,
  ): Promise<SubmissionWithStudent | null> {
    return this.prisma.submission.findUnique({
      where: { assignmentId_studentId: { assignmentId, studentId } },
      include: { student: { include: { studentProfile: true } } },
    });
  }

  async listMatrix(assignmentId: string, courseId: string) {
    const [enrollments, submissions] = await Promise.all([
      this.prisma.enrollment.findMany({
        where: { courseId, status: 'ACTIVE' },
        include: { student: { include: { studentProfile: true } } },
        orderBy: { student: { name: 'asc' } },
      }),
      this.prisma.submission.findMany({
        where: { assignmentId },
        include: { student: { include: { studentProfile: true } } },
      }),
    ]);
    return { enrollments, submissions };
  }

  async upsertSubmission(data: {
    assignmentId: string;
    studentId: string;
    fileKey: string;
    fileName: string;
    submittedAt: Date;
    isLate: boolean;
  }): Promise<SubmissionWithStudent> {
    return this.prisma.submission.upsert({
      where: {
        assignmentId_studentId: {
          assignmentId: data.assignmentId,
          studentId: data.studentId,
        },
      },
      create: data,
      update: {
        fileKey: data.fileKey,
        fileName: data.fileName,
        submittedAt: data.submittedAt,
        isLate: data.isLate,
      },
      include: { student: { include: { studentProfile: true } } },
    });
  }

  async gradeSubmission(input: {
    submissionId: string;
    assignmentId: string;
    courseId: string;
    studentId: string;
    marks: number;
    maxMarks: number;
    feedback: string | null;
    gradedById: string;
    gradedAt: Date;
  }): Promise<SubmissionWithStudent> {
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.submission.update({
        where: { id: input.submissionId },
        data: {
          marks: input.marks,
          feedback: input.feedback,
          gradedById: input.gradedById,
          gradedAt: input.gradedAt,
        },
        include: { student: { include: { studentProfile: true } } },
      });

      await tx.grade.upsert({
        where: {
          studentId_sourceType_sourceId: {
            studentId: input.studentId,
            sourceType: 'ASSIGNMENT',
            sourceId: input.assignmentId,
          },
        },
        create: {
          studentId: input.studentId,
          courseId: input.courseId,
          sourceType: 'ASSIGNMENT',
          sourceId: input.assignmentId,
          marks: input.marks,
          maxMarks: input.maxMarks,
          released: true,
        },
        update: {
          marks: input.marks,
          maxMarks: input.maxMarks,
        },
      });

      return updated;
    });
  }
}
