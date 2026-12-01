import { Router } from 'express';
import multer from 'multer';
import {
  adminResetPasswordSchema,
  createUserSchema,
  paginationQuerySchema,
  Role,
  updateUserSchema,
} from '@portal/shared';
import { z } from 'zod';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { UserController } from './users.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

export class UserRouter extends BaseRouter {
  constructor(
    private readonly controller: UserController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
  ) {
    super();
  }

  protected register(_router: Router): void {
    const adminOnly = [this.auth.authenticate, this.roleGuard.allow(Role.ADMIN)];

    this.get(
      '/audit-logs',
      ...adminOnly,
      this.validator.validate({ query: paginationQuerySchema }),
      this.controller.auditLogs,
    );

    this.get(
      '/',
      ...adminOnly,
      this.validator.validate({ query: paginationQuerySchema }),
      this.controller.list,
    );

    this.post(
      '/import-csv',
      ...adminOnly,
      this.validator.validate({ body: z.object({ csv: z.string().min(1) }) }),
      this.controller.importCsv,
    );

    this.post(
      '/import-file',
      ...adminOnly,
      upload.single('file'),
      this.controller.importFile,
    );

    this.get('/:id', ...adminOnly, this.controller.getById);

    this.post(
      '/',
      ...adminOnly,
      this.validator.validate({ body: createUserSchema }),
      this.controller.create,
    );

    this.patch(
      '/:id',
      ...adminOnly,
      this.validator.validate({ body: updateUserSchema }),
      this.controller.update,
    );

    this.post('/:id/approve', ...adminOnly, this.controller.approve);
    this.post('/:id/reject', ...adminOnly, this.controller.reject);
    this.post('/:id/suspend', ...adminOnly, this.controller.suspend);
    this.post(
      '/:id/reset-password',
      ...adminOnly,
      this.validator.validate({ body: adminResetPasswordSchema }),
      this.controller.resetPassword,
    );
  }
}
