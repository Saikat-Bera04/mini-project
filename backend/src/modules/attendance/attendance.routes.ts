import { Router } from 'express';
import multer from 'multer';
import { markAttendanceSchema, Role } from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { AttendanceController } from './attendance.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

export class AttendanceRouter extends BaseRouter {
  constructor(
    private readonly controller: AttendanceController,
    private readonly auth: AuthMiddleware,
    private readonly roleGuard: RoleGuard,
    private readonly validator: ValidationMiddleware,
  ) {
    super();
  }

  protected register(_router: Router): void {
    this.get(
      '/me',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.controller.mySummary,
    );

    this.get(
      '/courses/:courseId/:date',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.controller.getDayRoster,
    );

    this.put(
      '/courses/:courseId/:date',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.validator.validate({ body: markAttendanceSchema }),
      this.controller.markDay,
    );

    this.post(
      '/courses/:courseId/:date/import',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      upload.single('file'),
      this.controller.importDay,
    );
  }
}
