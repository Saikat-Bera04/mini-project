import { teacherNames } from '../../core/courseAccess';
import type { Course, Section, TimetableSlot, User } from '@prisma/client';
import type { TimetableSlotDto } from '../../shared';

export type SlotWithRelations = TimetableSlot & {
  section?: Section;
  course?: Course & { instructor?: Pick<User, 'name'>; coInstructors?: Array<Pick<User, 'name'>> };
};

export class TimetableMapper {
  toDto(entity: SlotWithRelations): TimetableSlotDto {
    return {
      id: entity.id,
      sectionId: entity.sectionId,
      sectionName: entity.section?.name,
      courseId: entity.courseId,
      courseCode: entity.course?.code,
      courseName: entity.course?.name,
      instructorName: teacherNames(entity.course?.instructor, entity.course?.coInstructors),
      dayOfWeek: entity.dayOfWeek,
      startTime: entity.startTime,
      endTime: entity.endTime,
      room: entity.room,
    };
  }
}
