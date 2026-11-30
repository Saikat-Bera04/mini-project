import type { PasswordResetToken, RefreshToken, User } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';
import type { UserWithProfile } from './auth.mapper';

export class AuthRepository extends BaseRepository {
  async findByIdentifier(identifier: string): Promise<UserWithProfile | null> {
    const trimmed = identifier.trim();
    return this.prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: trimmed, mode: 'insensitive' } },
          { studentProfile: { rollNumber: { equals: trimmed, mode: 'insensitive' } } },
        ],
      },
      include: { studentProfile: true },
    });
  }

  async findById(id: string): Promise<UserWithProfile | null> {
    return this.prisma.user.findUnique({
      where: { id },
      include: { studentProfile: true },
    });
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findFirst({
      where: { email: { equals: email.trim(), mode: 'insensitive' } },
    });
  }

  async findByRollNumber(rollNumber: string): Promise<{ id: string } | null> {
    return this.prisma.studentProfile.findFirst({
      where: { rollNumber: { equals: rollNumber.trim(), mode: 'insensitive' } },
      select: { id: true },
    });
  }

  async findDepartmentAndSection(departmentId: string, sectionId: string) {
    const [department, section] = await Promise.all([
      this.prisma.department.findUnique({ where: { id: departmentId }, select: { id: true } }),
      this.prisma.section.findUnique({
        where: { id: sectionId },
        select: { id: true, departmentId: true, semester: true, academicYear: true },
      }),
    ]);
    return { department, section };
  }

  async createPendingStudent(input: {
    name: string;
    email: string;
    passwordHash: string;
    departmentId: string;
    sectionId: string;
    rollNumber: string;
    semester: number;
    batchYear: number;
    phone?: string;
  }): Promise<UserWithProfile> {
    return this.prisma.user.create({
      data: {
        name: input.name,
        email: input.email.toLowerCase(),
        passwordHash: input.passwordHash,
        role: 'STUDENT',
        status: 'PENDING',
        departmentId: input.departmentId,
        studentProfile: {
          create: {
            rollNumber: input.rollNumber,
            sectionId: input.sectionId,
            semester: input.semester,
            batchYear: input.batchYear,
            phone: input.phone ?? null,
          },
        },
      },
      include: { studentProfile: true },
    });
  }

  async updateLastLogin(userId: string, at: Date): Promise<void> {
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastLoginAt: at },
    });
  }

  async createRefreshToken(data: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
    userAgent?: string | null;
    ip?: string | null;
  }): Promise<RefreshToken> {
    return this.prisma.refreshToken.create({ data });
  }

  async findRefreshToken(tokenHash: string): Promise<RefreshToken | null> {
    return this.prisma.refreshToken.findUnique({ where: { tokenHash } });
  }

  async revokeRefreshToken(id: string, revokedAt: Date): Promise<void> {
    await this.prisma.refreshToken.update({
      where: { id },
      data: { revokedAt },
    });
  }

  async revokeAllUserRefreshTokens(userId: string, revokedAt: Date): Promise<void> {
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt },
    });
  }

  async createPasswordResetToken(data: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<PasswordResetToken> {
    return this.prisma.passwordResetToken.create({ data });
  }

  async findPasswordResetToken(tokenHash: string): Promise<PasswordResetToken | null> {
    return this.prisma.passwordResetToken.findUnique({ where: { tokenHash } });
  }

  async completePasswordReset(
    tokenId: string,
    userId: string,
    passwordHash: string,
    now: Date,
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.passwordResetToken.update({
        where: { id: tokenId },
        data: { usedAt: now },
      }),
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);
  }

  async updatePasswordAndRevokeOthers(
    userId: string,
    passwordHash: string,
    currentTokenHash: string | null,
    now: Date,
  ): Promise<void> {
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: {
          userId,
          revokedAt: null,
          ...(currentTokenHash ? { tokenHash: { not: currentTokenHash } } : {}),
        },
        data: { revokedAt: now },
      }),
    ]);
  }

  async listPublicDepartmentsAndSections() {
    const [departments, sections] = await Promise.all([
      this.prisma.department.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.section.findMany({ orderBy: [{ semester: 'asc' }, { name: 'asc' }] }),
    ]);
    return { departments, sections };
  }
}
