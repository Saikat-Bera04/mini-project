import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { Pagination } from '../Pagination';

export abstract class BaseController {
  protected ok<T>(res: Response, data: T): void {
    res.status(200).json({ data });
  }

  protected created<T>(res: Response, data: T): void {
    res.status(201).json({ data });
  }

  protected noContent(res: Response): void {
    res.status(204).send();
  }

  protected paginated<T>(
    res: Response,
    data: T[],
    total: number,
    pagination: Pagination,
  ): void {
    res.status(200).json({
      data,
      meta: pagination.toMeta(total),
    });
  }

  protected param(req: Request, key: string): string {
    const val = req.params[key];
    return Array.isArray(val) ? (val[0] ?? '') : (val ?? '');
  }

  protected handle(
    fn: (req: Request, res: Response, next: NextFunction) => Promise<void> | void,
  ): RequestHandler {
    return (req, res, next) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };
  }
}
