import FileType from 'file-type';
import { ValidationError } from '../../core/errors/AppError';

export interface ValidatedFile {
  ext: string;
  mimeType: string;
}

export class FileValidator {
  static readonly MATERIAL_ALLOWED_MIMES = new Set([
    'application/pdf',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/x-zip-compressed',
  ]);

  static readonly SUBMISSION_ALLOWED_MIMES = new Set([
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/zip',
    'application/x-zip-compressed',
  ]);

  static readonly IMAGE_ALLOWED_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
  ]);

  async validateBuffer(
    buffer: Buffer,
    allowedMimes: Set<string>,
    maxBytes: number,
  ): Promise<ValidatedFile> {
    if (buffer.byteLength === 0) {
      throw new ValidationError('Uploaded file is empty');
    }
    if (buffer.byteLength > maxBytes) {
      throw new ValidationError(`File exceeds maximum size of ${Math.round(maxBytes / (1024 * 1024))} MB`);
    }

    const detected = await FileType.fromBuffer(buffer);
    if (!detected || !allowedMimes.has(detected.mime)) {
      throw new ValidationError(
        `Unsupported file type (${detected?.mime ?? 'unknown'})`,
      );
    }

    return {
      ext: detected.ext,
      mimeType: detected.mime,
    };
  }
}
