import crypto from 'node:crypto';
import type { MaterialDto, Role } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { NotFoundError, ValidationError } from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { FileValidator } from '../../infrastructure/files/FileValidator';
import type { IStorageProvider } from '../../infrastructure/storage/IStorageProvider';
import type { OwnershipGuard } from '../../middleware/OwnershipGuard';
import { MaterialMapper } from './materials.mapper';
import type { MaterialRepository } from './materials.repository';

export class MaterialService extends BaseService {
  private readonly mapper = new MaterialMapper();
  private static readonly MAX_BYTES = 25 * 1024 * 1024;

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: MaterialRepository,
    private readonly ownership: OwnershipGuard,
    private readonly storage: IStorageProvider,
    private readonly fileValidator: FileValidator,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(actor: { id: string; role: Role }, courseId: string): Promise<MaterialDto[]> {
    await this.ownership.assertCourseAccess(actor.id, actor.role, courseId);
    const items = await this.repo.listByCourse(courseId);
    return items.map((m) => this.mapper.toDto(m));
  }

  async createLink(
    actor: { id: string; role: Role },
    courseId: string,
    input: { title: string; description?: string | null; url: string },
  ): Promise<MaterialDto> {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    const created = await this.repo.create({
      courseId,
      title: input.title,
      description: input.description ?? null,
      kind: 'LINK',
      url: input.url,
      uploadedById: actor.id,
    });

    const studentIds = await this.repo.listEnrolledStudentIds(courseId);
    await this.emitEvent('MaterialPublished', {
      courseId,
      title: created.title,
      recipientIds: studentIds,
    });

    return this.mapper.toDto(created);
  }

  async uploadFile(
    actor: { id: string; role: Role },
    courseId: string,
    input: { title: string; description?: string | null },
    file?: Express.Multer.File,
  ): Promise<MaterialDto> {
    await this.ownership.assertCourseInstructor(actor.id, actor.role, courseId);
    if (!file) {
      throw new ValidationError('File is required');
    }

    const validated = await this.fileValidator.validateBuffer(
      file.buffer,
      FileValidator.MATERIAL_ALLOWED_MIMES,
      MaterialService.MAX_BYTES,
    );

    const fileKey = `materials/${crypto.randomUUID()}.${validated.ext}`;
    await this.storage.save(fileKey, file.buffer);

    const created = await this.repo.create({
      courseId,
      title: input.title,
      description: input.description ?? null,
      kind: 'FILE',
      fileKey,
      fileName: file.originalname,
      mimeType: validated.mimeType,
      sizeBytes: file.buffer.byteLength,
      uploadedById: actor.id,
    });

    const studentIds = await this.repo.listEnrolledStudentIds(courseId);
    await this.emitEvent('MaterialPublished', {
      courseId,
      title: created.title,
      recipientIds: studentIds,
    });

    return this.mapper.toDto(created);
  }

  async delete(actor: { id: string; role: Role }, id: string): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Material not found');
    await this.ownership.assertCourseInstructor(actor.id, actor.role, existing.courseId);

    if (existing.fileKey) {
      await this.storage.delete(existing.fileKey);
    }
    await this.repo.delete(id);
  }
}
