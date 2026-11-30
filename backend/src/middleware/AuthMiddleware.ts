import type { NextFunction, Request, Response } from 'express';
import { UnauthorizedError } from '../core/errors/AppError';
import type { TokenService } from '../infrastructure/security/TokenService';

export class AuthMiddleware {
  static readonly ACCESS_COOKIE = 'access_token';
  static readonly REFRESH_COOKIE = 'refresh_token';

  constructor(private readonly tokenService: TokenService) {}

  authenticate = (req: Request, _res: Response, next: NextFunction): void => {
    const token = req.cookies?.[AuthMiddleware.ACCESS_COOKIE] as string | undefined;
    if (!token) {
      next(new UnauthorizedError('Authentication required', 'UNAUTHORIZED'));
      return;
    }

    try {
      const payload = this.tokenService.verifyAccessToken(token);
      req.user = {
        id: payload.sub,
        role: payload.role,
        name: payload.name,
        departmentId: payload.departmentId,
      };
      next();
    } catch {
      next(new UnauthorizedError('Invalid or expired session', 'INVALID_TOKEN'));
    }
  };
}
