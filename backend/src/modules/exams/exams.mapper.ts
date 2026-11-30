import type { Course, ExamSchedule } from '@prisma/client';
import type { ExamScheduleDto, ExamType } from '@portal/shared';

export type ExamWithCourse = ExamSchedule & { course?: Course };

export class ExamMapper {
  toDto(entity: ExamWithCourse): ExamScheduleDto {
    return {
      id: entity.id,
      courseId: entity.courseId,
      courseCode: entity.course?.code,
      courseName: entity.course?.name,
      type: entity.type as ExamType,
      date: entity.date.toISOString(),
      startTime: entity.startTime,
      endTime: entity.endTime,
      room: entity.room,
    };
  }
}
