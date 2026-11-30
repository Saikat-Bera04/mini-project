import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import type pino from 'pino';
import { AppError } from '../core/errors/AppError';

export class ErrorHandler {
  constructor(private readonly logger: pino.Logger) {}

  handle = (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof AppError) {
      res.status(err.statusCode).json({
        error: {
          code: err.code,
          message: err.message,
          ...(err.details ? { details: err.details } : {}),
        },
      });
      return;
    }

    if (err instanceof ZodError) {
      const details: Record<string, string[]> = {};
      for (const issue of err.issues) {
        const key = issue.path.join('.') || 'root';
        details[key] = details[key] ?? [];
        details[key].push(issue.message);
      }
      res.status(400).json({
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Validation failed',
          details,
        },
      });
      return;
    }

    // Multer file size / upload errors
    if (
      typeof err === 'object' &&
      err !== null &&
      'code' in err &&
      (err as { code: string }).code === 'LIMIT_FILE_SIZE'
    ) {
      res.status(400).json({
        error: {
          code: 'FILE_TOO_LARGE',
          message: 'Uploaded file exceeds the maximum allowed size',
        },
      });
      return;
    }

    this.logger.error({ err, path: req.path, method: req.method }, 'Unhandled error');
    res.status(500).json({
      error: {
        code: 'INTERNAL_ERROR',
        message: 'An unexpected error occurred',
      },
    });
  };
}
