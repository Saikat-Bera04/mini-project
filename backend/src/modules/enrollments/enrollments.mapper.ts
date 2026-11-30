import type { Course, Enrollment, StudentProfile, User } from '@prisma/client';
import type { EnrollmentDto, EnrollmentStatus } from '@portal/shared';

export type EnrollmentWithRelations = Enrollment & {
  student?: User & { studentProfile?: StudentProfile | null };
  course?: Course;
};

export class EnrollmentMapper {
  toDto(entity: EnrollmentWithRelations): EnrollmentDto {
    return {
      id: entity.id,
      studentId: entity.studentId,
      studentName: entity.student?.name,
      rollNumber: entity.student?.studentProfile?.rollNumber,
      courseId: entity.courseId,
      courseCode: entity.course?.code,
      courseName: entity.course?.name,
      status: entity.status as EnrollmentStatus,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
