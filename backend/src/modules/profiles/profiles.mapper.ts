import type { Department, Section, StudentProfile, User } from '@prisma/client';
import type { StudentProfileDto } from '@portal/shared';

export type ProfileWithUser = StudentProfile & {
  user: User & { department: Department | null };
  section: Section;
};

export class ProfileMapper {
  toDto(entity: ProfileWithUser): StudentProfileDto & { name: string; email: string } {
    return {
      id: entity.id,
      userId: entity.userId,
      name: entity.user.name,
      email: entity.user.email,
      rollNumber: entity.rollNumber,
      sectionId: entity.sectionId,
      sectionName: entity.section.name,
      departmentName: entity.user.department?.name,
      semester: entity.semester,
      batchYear: entity.batchYear,
      photoKey: entity.photoKey,
      phone: entity.phone,
      dob: entity.dob?.toISOString().slice(0, 10) ?? null,
      address: entity.address,
      guardianName: entity.guardianName,
      guardianPhone: entity.guardianPhone,
      guardianRelation: entity.guardianRelation,
    };
  }
}
