import type { Course, ExamSchedule } from '@prisma/client';
import type { ExamScheduleDto, ExamStatus, ExamType } from '../../shared';

export type ExamWithCourse = ExamSchedule & {
  course?: Course & { instructor?: { name: string } | null };
  requestedBy?: { name: string } | null;
  reviewedBy?: { name: string } | null;
};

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
      status: entity.status as ExamStatus,
      requestedByName: entity.requestedBy?.name ?? null,
      reviewedByName: entity.reviewedBy?.name ?? null,
      reviewedAt: entity.reviewedAt?.toISOString() ?? null,
      reviewNote: entity.reviewNote,
      teacherName: entity.course?.instructor?.name ?? null,
    };
  }

  /** Students never see who proposed/reviewed an exam */
  toStudentDto(entity: ExamWithCourse): ExamScheduleDto {
    const dto = this.toDto(entity);
    return { ...dto, requestedByName: null, reviewedByName: null, reviewNote: null };
  }
}
