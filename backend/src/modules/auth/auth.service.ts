import type { Role, SessionUser } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import type { RecaptchaVerifier } from '../../infrastructure/captcha/RecaptchaVerifier';
import type { IMailer } from '../../infrastructure/mail/IMailer';
import type { PasswordHasher } from '../../infrastructure/security/PasswordHasher';
import type { TokenService } from '../../infrastructure/security/TokenService';
import { AuthMapper } from './auth.mapper';
import type { AuthRepository } from './auth.repository';

export interface AuthTokensResult {
  user: SessionUser;
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
}

export class AuthService extends BaseService {
  private readonly mapper = new AuthMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: AuthRepository,
    private readonly passwordHasher: PasswordHasher,
    private readonly tokenService: TokenService,
    private readonly mailer: IMailer,
    private readonly recaptcha: RecaptchaVerifier,
    private readonly frontendUrl: string,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async login(input: {
    identifier: string;
    password: string;
    remember: boolean;
    captchaToken?: string;
    userAgent?: string | null;
    ip?: string | null;
  }): Promise<AuthTokensResult> {
    const captchaOk = await this.recaptcha.verify(input.captchaToken, input.ip ?? undefined);
    if (!captchaOk) {
      throw new ValidationError('Captcha verification failed', undefined, 'CAPTCHA_FAILED');
    }

    const user = await this.repo.findByIdentifier(input.identifier);
    if (!user) {
      throw new UnauthorizedError('Invalid credentials', 'INVALID_CREDENTIALS');
    }

    const validPassword = await this.passwordHasher.verify(input.password, user.passwordHash);
    if (!validPassword) {
      throw new UnauthorizedError('Invalid credentials', 'INVALID_CREDENTIALS');
    }

    if (user.status === 'PENDING') {
      throw new ForbiddenError('Your account is awaiting admin approval.', 'ACCOUNT_PENDING');
    }
    if (user.status === 'SUSPENDED') {
      throw new ForbiddenError('Your account has been suspended.', 'ACCOUNT_SUSPENDED');
    }

    const now = this.clock.now();
    await this.repo.updateLastLogin(user.id, now);

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      role: user.role as Role,
      name: user.name,
      departmentId: user.departmentId,
    });

    const refresh = this.tokenService.signRefreshToken(user.id, input.remember);
    await this.repo.createRefreshToken({
      userId: user.id,
      tokenHash: this.tokenService.hashToken(refresh.token),
      expiresAt: refresh.expiresAt,
      userAgent: input.userAgent ?? null,
      ip: input.ip ?? null,
    });

    return {
      user: this.mapper.toSessionUser(user),
      accessToken,
      refreshToken: refresh.token,
      refreshExpiresAt: refresh.expiresAt,
    };
  }

  async refresh(input: {
    rawRefreshToken?: string;
    userAgent?: string | null;
    ip?: string | null;
  }): Promise<AuthTokensResult> {
    if (!input.rawRefreshToken) {
      throw new UnauthorizedError('Refresh token missing', 'INVALID_TOKEN');
    }

    let payload;
    try {
      payload = this.tokenService.verifyRefreshToken(input.rawRefreshToken);
    } catch {
      throw new UnauthorizedError('Invalid refresh token', 'INVALID_TOKEN');
    }

    const tokenHash = this.tokenService.hashToken(input.rawRefreshToken);
    const stored = await this.repo.findRefreshToken(tokenHash);
    const now = this.clock.now();

    if (!stored) {
      throw new UnauthorizedError('Refresh token not recognized', 'INVALID_TOKEN');
    }

    if (stored.revokedAt !== null) {
      // Reuse of a revoked token -> revoke all tokens for this user
      await this.repo.revokeAllUserRefreshTokens(stored.userId, now);
      throw new UnauthorizedError('Session compromised, please sign in again', 'TOKEN_REUSE');
    }

    if (stored.expiresAt.getTime() <= now.getTime()) {
      throw new UnauthorizedError('Refresh token expired', 'TOKEN_EXPIRED');
    }

    const user = await this.repo.findById(stored.userId);
    if (!user || user.status !== 'ACTIVE') {
      throw new UnauthorizedError('Account inactive', 'ACCOUNT_INACTIVE');
    }

    await this.repo.revokeRefreshToken(stored.id, now);

    const accessToken = this.tokenService.signAccessToken({
      sub: user.id,
      role: user.role as Role,
      name: user.name,
      departmentId: user.departmentId,
    });
    const nextRefresh = this.tokenService.signRefreshToken(user.id, payload.remember);
    await this.repo.createRefreshToken({
      userId: user.id,
      tokenHash: this.tokenService.hashToken(nextRefresh.token),
      expiresAt: nextRefresh.expiresAt,
      userAgent: input.userAgent ?? null,
      ip: input.ip ?? null,
    });

    return {
      user: this.mapper.toSessionUser(user),
      accessToken,
      refreshToken: nextRefresh.token,
      refreshExpiresAt: nextRefresh.expiresAt,
    };
  }

  async logout(rawRefreshToken?: string): Promise<void> {
    if (!rawRefreshToken) return;
    const hash = this.tokenService.hashToken(rawRefreshToken);
    const stored = await this.repo.findRefreshToken(hash);
    if (stored && !stored.revokedAt) {
      await this.repo.revokeRefreshToken(stored.id, this.clock.now());
    }
  }

  async me(userId: string): Promise<SessionUser> {
    const user = await this.repo.findById(userId);
    if (!user) {
      throw new UnauthorizedError('Session user not found');
    }
    return this.mapper.toSessionUser(user);
  }

  async register(input: {
    name: string;
    email: string;
    password: string;
    departmentId: string;
    sectionId: string;
    rollNumber: string;
    phone?: string;
    captchaToken?: string;
    ip?: string | null;
  }): Promise<{ message: string }> {
    const captchaOk = await this.recaptcha.verify(input.captchaToken, input.ip ?? undefined);
    if (!captchaOk) {
      throw new ValidationError('Captcha verification failed', undefined, 'CAPTCHA_FAILED');
    }

    const existingEmail = await this.repo.findByEmail(input.email);
    if (existingEmail) {
      throw new ConflictError('An account with this email already exists', 'EMAIL_EXISTS');
    }

    const existingRoll = await this.repo.findByRollNumber(input.rollNumber);
    if (existingRoll) {
      throw new ConflictError('This Student ID is already registered', 'ROLL_EXISTS');
    }

    const { department, section } = await this.repo.findDepartmentAndSection(
      input.departmentId,
      input.sectionId,
    );
    if (!department || !section || section.departmentId !== department.id) {
      throw new ValidationError('Invalid department or section selection');
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const created = await this.repo.createPendingStudent({
      name: input.name,
      email: input.email,
      passwordHash,
      departmentId: department.id,
      sectionId: section.id,
      rollNumber: input.rollNumber,
      semester: section.semester,
      batchYear: this.clock.now().getUTCFullYear(),
      phone: input.phone,
    });

    await this.auditLogger.log({
      actorId: created.id,
      action: 'STUDENT_REGISTER_PENDING',
      entity: 'User',
      entityId: created.id,
      after: { email: created.email, rollNumber: input.rollNumber },
      ip: input.ip ?? null,
    });

    return { message: 'Registration submitted. Your account is awaiting admin approval.' };
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    const user = await this.repo.findByEmail(email);
    if (user && user.status === 'ACTIVE') {
      const rawToken = this.tokenService.generateRandomToken();
      const tokenHash = this.tokenService.hashToken(rawToken);
      const expiresAt = new Date(this.clock.now().getTime() + 30 * 60 * 1000);
      await this.repo.createPasswordResetToken({
        userId: user.id,
        tokenHash,
        expiresAt,
      });

      const resetLink = `${this.frontendUrl}/reset-password?token=${rawToken}`;
      await this.mailer.send({
        to: user.email,
        subject: 'Reset your Campus Portal password',
        text: `Use this link within 30 minutes to reset your password: ${resetLink}`,
      });
    }

    return { message: 'If an account with that email exists, a reset link has been sent.' };
  }

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    const tokenHash = this.tokenService.hashToken(token);
    const stored = await this.repo.findPasswordResetToken(tokenHash);
    const now = this.clock.now();

    if (!stored || stored.usedAt !== null || stored.expiresAt.getTime() <= now.getTime()) {
      throw new ValidationError('Reset token is invalid or has expired', undefined, 'INVALID_RESET_TOKEN');
    }

    const passwordHash = await this.passwordHasher.hash(newPassword);
    await this.repo.completePasswordReset(stored.id, stored.userId, passwordHash, now);

    return { message: 'Password updated successfully. You can now sign in.' };
  }

  async changePassword(
    userId: string,
    currentPassword: string,
    newPassword: string,
    rawRefreshToken?: string,
  ): Promise<{ message: string }> {
    const user = await this.repo.findById(userId);
    if (!user) {
      throw new UnauthorizedError();
    }

    const matches = await this.passwordHasher.verify(currentPassword, user.passwordHash);
    if (!matches) {
      throw new ValidationError('Current password is incorrect', {
        currentPassword: ['Current password is incorrect'],
      });
    }

    const passwordHash = await this.passwordHasher.hash(newPassword);
    const currentHash = rawRefreshToken ? this.tokenService.hashToken(rawRefreshToken) : null;
    await this.repo.updatePasswordAndRevokeOthers(
      userId,
      passwordHash,
      currentHash,
      this.clock.now(),
    );

    return { message: 'Password changed successfully.' };
  }

  async getPublicOptions() {
    return this.repo.listPublicDepartmentsAndSections();
  }
}
