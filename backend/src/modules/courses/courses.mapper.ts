import { teacherNames } from '../../core/courseAccess';
import type { Course, Department, User } from '@prisma/client';
import type { CourseDto, GradingWeights } from '../../shared';

const BLOCK_COLORS = ['lime', 'lilac', 'cream', 'mint', 'pink', 'coral'] as const;

export type CourseWithRelations = Course & {
  department?: Department;
  instructor?: Pick<User, 'id' | 'name'>;
  coInstructors?: Array<Pick<User, 'id' | 'name'>>;
  _count?: { enrollments: number };
};

export class CourseMapper {
  private pickColor(code: string): string {
    let sum = 0;
    for (let i = 0; i < code.length; i++) {
      sum += code.charCodeAt(i);
    }
    return BLOCK_COLORS[sum % BLOCK_COLORS.length]!;
  }

  toDto(course: CourseWithRelations): CourseDto {
    return {
      id: course.id,
      code: course.code,
      name: course.name,
      description: course.description,
      credits: course.credits,
      semester: course.semester,
      academicYear: course.academicYear,
      departmentId: course.departmentId,
      departmentName: course.department?.name,
      instructorId: course.instructorId,
      instructorName: teacherNames(course.instructor, course.coInstructors),
      isOpenForEnrollment: course.isOpenForEnrollment,
      capacity: course.capacity,
      enrolledCount: course._count?.enrollments,
      startDate: course.startDate.toISOString(),
      endDate: course.endDate.toISOString(),
      gradingWeights: course.gradingWeights as unknown as GradingWeights,
      colorBlock: this.pickColor(course.code),
    };
  }
}
