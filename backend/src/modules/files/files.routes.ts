import { Router } from 'express';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { FileController } from './files.controller';

export class FileRouter extends BaseRouter {
  constructor(
    private readonly controller: FileController,
    private readonly auth: AuthMiddleware,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get('/:module/:filename', this.auth.authenticate, this.controller.download);
  }
}
