import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { ZodTypeAny } from 'zod';
import { ValidationError } from '../core/errors/AppError';

export interface ValidationSchemas {
  body?: ZodTypeAny;
  query?: ZodTypeAny;
  params?: ZodTypeAny;
}

export class ValidationMiddleware {
  validate(schemas: ValidationSchemas): RequestHandler {
    return (req: Request, _res: Response, next: NextFunction): void => {
      const details: Record<string, string[]> = {};

      if (schemas.params) {
        const res = schemas.params.safeParse(req.params);
        if (!res.success) {
          this.collectErrors(res.error.flatten().fieldErrors, 'params', details);
        } else {
          req.params = res.data;
        }
      }

      if (schemas.query) {
        const res = schemas.query.safeParse(req.query);
        if (!res.success) {
          this.collectErrors(res.error.flatten().fieldErrors, 'query', details);
        } else {
          Object.assign(req.query, res.data);
        }
      }

      if (schemas.body) {
        const res = schemas.body.safeParse(req.body);
        if (!res.success) {
          this.collectErrors(res.error.flatten().fieldErrors, '', details);
        } else {
          req.body = res.data;
        }
      }

      if (Object.keys(details).length > 0) {
        next(new ValidationError('Validation failed', details));
        return;
      }
      next();
    };
  }

  private collectErrors(
    fieldErrors: Record<string, string[] | undefined>,
    prefix: string,
    target: Record<string, string[]>,
  ): void {
    for (const [key, messages] of Object.entries(fieldErrors)) {
      if (!messages || messages.length === 0) continue;
      const fullKey = prefix ? `${prefix}.${key}` : key;
      target[fullKey] = messages;
    }
  }
}
