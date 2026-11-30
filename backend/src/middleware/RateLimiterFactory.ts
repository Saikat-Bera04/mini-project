import rateLimit, { type RateLimitRequestHandler } from 'express-rate-limit';
import type { Request } from 'express';

export class RateLimiterFactory {
  private readonly disabled: boolean;

  constructor(nodeEnv: string) {
    this.disabled = nodeEnv === 'test';
  }

  loginLimiter(): RateLimitRequestHandler {
    return rateLimit({
      windowMs: 15 * 60 * 1000,
      max: 5,
      skip: () => this.disabled,
      keyGenerator: (req: Request) => {
        const id = typeof req.body?.identifier === 'string' ? req.body.identifier.toLowerCase() : '';
        return `${req.ip}:${id}`;
      },
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many login attempts. Please try again in 15 minutes.',
        },
      },
    });
  }

  forgotPasswordLimiter(): RateLimitRequestHandler {
    return rateLimit({
      windowMs: 60 * 60 * 1000,
      max: 3,
      skip: () => this.disabled,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many password reset requests. Please try again in an hour.',
        },
      },
    });
  }

  registerLimiter(): RateLimitRequestHandler {
    return rateLimit({
      windowMs: 60 * 60 * 1000,
      max: 5,
      skip: () => this.disabled,
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Too many registration requests. Please try again in an hour.',
        },
      },
    });
  }

  uploadLimiter(): RateLimitRequestHandler {
    return rateLimit({
      windowMs: 60 * 60 * 1000,
      max: 30,
      skip: () => this.disabled,
      keyGenerator: (req: Request) => req.user?.id ?? req.ip ?? 'anon',
      standardHeaders: true,
      legacyHeaders: false,
      message: {
        error: {
          code: 'RATE_LIMIT_EXCEEDED',
          message: 'Upload limit reached. Please try again later.',
        },
      },
    });
  }
}
