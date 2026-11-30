import type { PrismaClient } from '@prisma/client';
import { Role } from '@portal/shared';
import type { Readable } from 'node:stream';
import { ForbiddenError, NotFoundError } from '../../core/errors/AppError';
import type { IStorageProvider } from '../../infrastructure/storage/IStorageProvider';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';

export class FileService {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly storage: IStorageProvider,
    private readonly ownership: OwnershipGuard,
  ) {}

  async getAuthorizedStream(
    actor: { id: string; role: Role },
    key: string,
  ): Promise<{ stream: Readable; fileName: string; mimeType: string }> {
    const cleanKey = key.replace(/^\/+/, '');
    const exists = await this.storage.exists(cleanKey);
    if (!exists) {
      throw new NotFoundError('File not found');
    }

    if (cleanKey.startsWith('materials/')) {
      const material = await this.prisma.material.findFirst({ where: { fileKey: cleanKey } });
      if (!material) throw new NotFoundError('Material not found');
      await this.ownership.assertCourseAccess(actor.id, actor.role, material.courseId);
      return {
        stream: this.storage.readStream(cleanKey),
        fileName: material.fileName ?? 'material',
        mimeType: material.mimeType ?? 'application/octet-stream',
      };
    }

    if (cleanKey.startsWith('submissions/')) {
      const submission = await this.prisma.submission.findFirst({
        where: { fileKey: cleanKey },
        include: { assignment: true },
      });
      if (!submission) throw new NotFoundError('Submission not found');
      if (actor.role === Role.STUDENT) {
        if (submission.studentId !== actor.id) {
          throw new ForbiddenError('You can only download your own submission');
        }
      } else if (actor.role === Role.INSTRUCTOR) {
        await this.ownership.assertCourseInstructor(
          actor.id,
          actor.role,
          submission.assignment.courseId,
        );
      }
      return {
        stream: this.storage.readStream(cleanKey),
        fileName: submission.fileName,
        mimeType: 'application/octet-stream',
      };
    }

    if (cleanKey.startsWith('profiles/')) {
      return {
        stream: this.storage.readStream(cleanKey),
        fileName: 'avatar',
        mimeType: 'image/jpeg',
      };
    }

    throw new ForbiddenError('Access denied');
  }
}
