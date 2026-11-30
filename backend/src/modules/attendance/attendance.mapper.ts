import type { Attendance, StudentProfile, User } from '@prisma/client';
import type { AttendanceRecordDto, AttendanceStatus } from '@portal/shared';

export type AttendanceWithStudent = Attendance & {
  student?: User & { studentProfile?: StudentProfile | null };
};

export class AttendanceMapper {
  toDto(entity: AttendanceWithStudent): AttendanceRecordDto {
    return {
      id: entity.id,
      courseId: entity.courseId,
      studentId: entity.studentId,
      studentName: entity.student?.name,
      rollNumber: entity.student?.studentProfile?.rollNumber,
      date: entity.date.toISOString().slice(0, 10),
      status: entity.status as AttendanceStatus,
    };
  }
}
