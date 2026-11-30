import type { StudentProfile, Submission, User } from '@prisma/client';
import type { SubmissionDto } from '@portal/shared';

export type SubmissionWithStudent = Submission & {
  student?: User & { studentProfile?: StudentProfile | null };
};

export class SubmissionMapper {
  toDto(entity: SubmissionWithStudent): SubmissionDto {
    return {
      id: entity.id,
      assignmentId: entity.assignmentId,
      studentId: entity.studentId,
      studentName: entity.student?.name,
      rollNumber: entity.student?.studentProfile?.rollNumber,
      fileKey: entity.fileKey,
      fileName: entity.fileName,
      submittedAt: entity.submittedAt.toISOString(),
      isLate: entity.isLate,
      marks: entity.marks,
      feedback: entity.feedback,
      gradedAt: entity.gradedAt?.toISOString() ?? null,
      gradedById: entity.gradedById,
    };
  }
}
