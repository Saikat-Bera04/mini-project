import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Role } from '@portal/shared';
import { ForbiddenError, UnauthorizedError } from '../core/errors/AppError';

export class RoleGuard {
  allow(...roles: Role[]): RequestHandler {
    return (req: Request, _res: Response, next: NextFunction): void => {
      if (!req.user) {
        next(new UnauthorizedError());
        return;
      }
      if (!roles.includes(req.user.role)) {
        next(new ForbiddenError('Insufficient permissions'));
        return;
      }
      next();
    };
  }
}
