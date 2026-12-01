import { Router } from 'express';
import multer from 'multer';
import {
  assessmentSchema,
  enterGradesSchema,
  releaseGradesSchema,
  Role,
} from '@portal/shared';
import { BaseRouter } from '../../core/http/BaseRouter';
import type { AuthMiddleware } from '../../middleware/AuthMiddleware';
import type { RoleGuard } from '../../middleware/RoleGuard';
import type { ValidationMiddleware } from '../../middleware/ValidationMiddleware';
import type { GradeController } from './grades.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
});

export class GradeRouter extends BaseRouter {
  constructor(
    private readonly controller: GradeController,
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
      this.controller.myGradebook,
    );

    this.get(
      '/me/marksheet.pdf',
      this.auth.authenticate,
      this.roleGuard.allow(Role.STUDENT),
      this.controller.myMarksheetPdf,
    );

    this.get(
      '/courses/:courseId/assessments',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.controller.listAssessments,
    );

    this.post(
      '/courses/:courseId/assessments',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.validator.validate({ body: assessmentSchema }),
      this.controller.createAssessment,
    );

    this.get(
      '/courses/:courseId/gradebook',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.controller.courseGradebook,
    );

    this.put(
      '/assessments/:assessmentId/marks',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.validator.validate({ body: enterGradesSchema }),
      this.controller.enterMarks,
    );

    this.post(
      '/assessments/:assessmentId/import',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      upload.single('file'),
      this.controller.importMarks,
    );

    this.post(
      '/courses/:courseId/release',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.validator.validate({ body: releaseGradesSchema }),
      this.controller.release,
    );

    this.post(
      '/courses/:courseId/finalize',
      this.auth.authenticate,
      this.roleGuard.allow(Role.ADMIN, Role.INSTRUCTOR),
      this.controller.finalize,
    );
  }
}
