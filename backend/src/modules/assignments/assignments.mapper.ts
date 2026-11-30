import type { Assignment, Course } from '@prisma/client';
import type { AssignmentDto, LatePolicy } from '@portal/shared';

export type AssignmentWithCourse = Assignment & { course?: Course };

export class AssignmentMapper {
  toDto(entity: AssignmentWithCourse): AssignmentDto {
    return {
      id: entity.id,
      courseId: entity.courseId,
      courseCode: entity.course?.code,
      courseName: entity.course?.name,
      title: entity.title,
      description: entity.description,
      dueAt: entity.dueAt.toISOString(),
      maxMarks: entity.maxMarks,
      attachmentKey: entity.attachmentKey,
      latePolicy: entity.latePolicy as LatePolicy,
      published: entity.published,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
