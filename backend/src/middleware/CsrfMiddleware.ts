import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { ForbiddenError } from '../core/errors/AppError';

export class CsrfMiddleware {
  static readonly COOKIE_NAME = 'csrf_token';
  static readonly HEADER_NAME = 'x-csrf-token';

  private static readonly SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

  constructor(private readonly isProduction: boolean) {}

  issueToken = (_req: Request, res: Response): void => {
    const token = crypto.randomBytes(24).toString('hex');
    res.cookie(CsrfMiddleware.COOKIE_NAME, token, {
      httpOnly: false,
      secure: this.isProduction,
      sameSite: 'lax',
      path: '/',
    });
    res.status(200).json({ data: { csrfToken: token } });
  };

  protect = (req: Request, _res: Response, next: NextFunction): void => {
    if (CsrfMiddleware.SAFE_METHODS.has(req.method)) {
      next();
      return;
    }

    // Razorpay webhook uses HMAC signature instead of CSRF cookie
    if (req.path === '/api/payments/webhook' || req.originalUrl === '/api/payments/webhook') {
      next();
      return;
    }

    const cookieToken = req.cookies?.[CsrfMiddleware.COOKIE_NAME] as string | undefined;
    const headerToken = req.get(CsrfMiddleware.HEADER_NAME);

    if (!cookieToken || !headerToken) {
      next(new ForbiddenError('Missing CSRF token', 'CSRF_INVALID'));
      return;
    }

    const bufCookie = Buffer.from(cookieToken, 'utf8');
    const bufHeader = Buffer.from(headerToken, 'utf8');
    if (bufCookie.length !== bufHeader.length || !crypto.timingSafeEqual(bufCookie, bufHeader)) {
      next(new ForbiddenError('Invalid CSRF token', 'CSRF_INVALID'));
      return;
    }

    next();
  };
}
