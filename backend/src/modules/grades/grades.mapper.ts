import type { Assessment, Course, CourseResult, Grade } from '@prisma/client';
import type {
  AssessmentDto,
  AssessmentType,
  CourseResultDto,
  GradeDto,
  GradeSourceType,
} from '@portal/shared';

export class GradeMapper {
  toAssessmentDto(entity: Assessment): AssessmentDto {
    return {
      id: entity.id,
      courseId: entity.courseId,
      title: entity.title,
      type: entity.type as AssessmentType,
      maxMarks: entity.maxMarks,
      heldOn: entity.heldOn.toISOString(),
    };
  }

  toGradeDto(entity: Grade, sourceTitle?: string): GradeDto {
    return {
      id: entity.id,
      studentId: entity.studentId,
      courseId: entity.courseId,
      sourceType: entity.sourceType as GradeSourceType,
      sourceId: entity.sourceId,
      sourceTitle,
      marks: entity.marks,
      maxMarks: entity.maxMarks,
      released: entity.released,
    };
  }

  toCourseResultDto(entity: CourseResult & { course?: Course }): CourseResultDto {
    return {
      id: entity.id,
      studentId: entity.studentId,
      courseId: entity.courseId,
      courseCode: entity.course?.code,
      courseName: entity.course?.name,
      totalPercent: entity.totalPercent,
      letter: entity.letter,
      gradePoint: entity.gradePoint,
      credits: entity.credits,
      semester: entity.semester,
      finalizedAt: entity.finalizedAt?.toISOString() ?? null,
    };
  }
}
