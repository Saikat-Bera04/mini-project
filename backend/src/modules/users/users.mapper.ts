import type { AuditLog, Department, Section, StudentProfile, User } from '@prisma/client';
import type { AuditLogDto, Role, StudentProfileDto, UserDto, UserStatus } from '@portal/shared';

export type FullUser = User & {
  department: Department | null;
  studentProfile: (StudentProfile & { section: Section }) | null;
};

export type AuditWithActor = AuditLog & { actor: { name: string } };

export class UserMapper {
  toDto(user: FullUser): UserDto {
    const sp: StudentProfileDto | null = user.studentProfile
      ? {
          id: user.studentProfile.id,
          userId: user.studentProfile.userId,
          rollNumber: user.studentProfile.rollNumber,
          sectionId: user.studentProfile.sectionId,
          sectionName: user.studentProfile.section.name,
          departmentName: user.department?.name,
          semester: user.studentProfile.semester,
          batchYear: user.studentProfile.batchYear,
          photoKey: user.studentProfile.photoKey,
          phone: user.studentProfile.phone,
          dob: user.studentProfile.dob?.toISOString() ?? null,
          address: user.studentProfile.address,
          guardianName: user.studentProfile.guardianName,
          guardianPhone: user.studentProfile.guardianPhone,
          guardianRelation: user.studentProfile.guardianRelation,
        }
      : null;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as Role,
      status: user.status as UserStatus,
      departmentId: user.departmentId,
      departmentName: user.department?.name ?? null,
      lastLoginAt: user.lastLoginAt?.toISOString() ?? null,
      createdAt: user.createdAt.toISOString(),
      studentProfile: sp,
    };
  }

  toAuditDto(log: AuditWithActor): AuditLogDto {
    return {
      id: log.id,
      actorId: log.actorId,
      actorName: log.actor.name,
      action: log.action,
      entity: log.entity,
      entityId: log.entityId,
      before: log.before,
      after: log.after,
      ip: log.ip,
      createdAt: log.createdAt.toISOString(),
    };
  }
}
