import crypto from 'node:crypto';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { NotFoundError, ValidationError } from '../../core/errors/AppError';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { FileValidator } from '../../infrastructure/files/FileValidator';
import type { IStorageProvider } from '../../infrastructure/storage/IStorageProvider';
import { ProfileMapper } from './profiles.mapper';
import type { ProfileRepository } from './profiles.repository';

export class ProfileService extends BaseService {
  private readonly mapper = new ProfileMapper();
  private static readonly MAX_PHOTO_BYTES = 2 * 1024 * 1024;

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: ProfileRepository,
    private readonly storage: IStorageProvider,
    private readonly fileValidator: FileValidator,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async getMe(userId: string) {
    const profile = await this.repo.findByUserId(userId);
    if (!profile) throw new NotFoundError('Student profile not found');
    return this.mapper.toDto(profile);
  }

  async updateMe(
    userId: string,
    input: {
      phone?: string | null;
      dob?: string | null;
      address?: string | null;
      guardianName?: string | null;
      guardianPhone?: string | null;
      guardianRelation?: string | null;
    },
  ) {
    const existing = await this.repo.findByUserId(userId);
    if (!existing) throw new NotFoundError('Student profile not found');

    const updated = await this.repo.updateEditableFields(userId, {
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.dob !== undefined ? { dob: input.dob ? new Date(input.dob) : null } : {}),
      ...(input.address !== undefined ? { address: input.address } : {}),
      ...(input.guardianName !== undefined ? { guardianName: input.guardianName } : {}),
      ...(input.guardianPhone !== undefined ? { guardianPhone: input.guardianPhone } : {}),
      ...(input.guardianRelation !== undefined
        ? { guardianRelation: input.guardianRelation }
        : {}),
    });
    return this.mapper.toDto(updated);
  }

  async uploadPhoto(userId: string, file?: Express.Multer.File) {
    if (!file) throw new ValidationError('Photo file is required');
    const existing = await this.repo.findByUserId(userId);
    if (!existing) throw new NotFoundError('Student profile not found');

    const validated = await this.fileValidator.validateBuffer(
      file.buffer,
      FileValidator.IMAGE_ALLOWED_MIMES,
      ProfileService.MAX_PHOTO_BYTES,
    );

    if (existing.photoKey) {
      await this.storage.delete(existing.photoKey);
    }

    const photoKey = `profiles/${crypto.randomUUID()}.${validated.ext}`;
    await this.storage.save(photoKey, file.buffer);

    const updated = await this.repo.updateEditableFields(userId, { photoKey });
    return this.mapper.toDto(updated);
  }
}
