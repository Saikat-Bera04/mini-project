import type { Department, Section } from '@prisma/client';
import type { SectionDto } from '@portal/shared';

export type SectionWithDepartment = Section & { department?: Department };

export class SectionMapper {
  toDto(entity: SectionWithDepartment): SectionDto {
    return {
      id: entity.id,
      name: entity.name,
      departmentId: entity.departmentId,
      departmentName: entity.department?.name,
      semester: entity.semester,
      academicYear: entity.academicYear,
    };
  }
}
