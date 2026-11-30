import { BaseRepository } from '../../core/BaseRepository';
import type { ProfileWithUser } from './profiles.mapper';

export class ProfileRepository extends BaseRepository {
  async findByUserId(userId: string): Promise<ProfileWithUser | null> {
    return this.prisma.studentProfile.findUnique({
      where: { userId },
      include: {
        user: { include: { department: true } },
        section: true,
      },
    });
  }

  async updateEditableFields(
    userId: string,
    data: {
      phone?: string | null;
      dob?: Date | null;
      address?: string | null;
      guardianName?: string | null;
      guardianPhone?: string | null;
      guardianRelation?: string | null;
      photoKey?: string;
    },
  ): Promise<ProfileWithUser> {
    return this.prisma.studentProfile.update({
      where: { userId },
      data,
      include: {
        user: { include: { department: true } },
        section: true,
      },
    });
  }
}
