import type { StudentProfile, User } from '@prisma/client';
import type { Role, SessionUser, UserStatus } from '@portal/shared';

export type UserWithProfile = User & {
  studentProfile: StudentProfile | null;
};

export class AuthMapper {
  toSessionUser(user: UserWithProfile): SessionUser {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role as Role,
      status: user.status as UserStatus,
      departmentId: user.departmentId,
      rollNumber: user.studentProfile?.rollNumber ?? null,
    };
  }
}
