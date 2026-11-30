import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { Role } from '@portal/shared';

export interface AccessTokenPayload {
  sub: string;
  role: Role;
  name: string;
  departmentId: string | null;
}

export interface RefreshTokenPayload {
  sub: string;
  jti: string;
  remember: boolean;
}

export class TokenService {
  constructor(
    private readonly authSecret: string,
    private readonly refreshSecret: string,
  ) {}

  signAccessToken(payload: AccessTokenPayload): string {
    return jwt.sign(payload, this.authSecret, { expiresIn: '15m' });
  }

  verifyAccessToken(token: string): AccessTokenPayload {
    return jwt.verify(token, this.authSecret) as AccessTokenPayload;
  }

  signRefreshToken(userId: string, remember: boolean): {
    token: string;
    jti: string;
    expiresAt: Date;
  } {
    const jti = crypto.randomUUID();
    const days = remember ? 30 : 7;
    const expiresAt = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    const token = jwt.sign(
      { sub: userId, jti, remember } satisfies RefreshTokenPayload,
      this.refreshSecret,
      { expiresIn: `${days}d` },
    );
    return { token, jti, expiresAt };
  }

  verifyRefreshToken(token: string): RefreshTokenPayload {
    return jwt.verify(token, this.refreshSecret) as RefreshTokenPayload;
  }

  hashToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  generateRandomToken(): string {
    return crypto.randomBytes(32).toString('hex');
  }
}
