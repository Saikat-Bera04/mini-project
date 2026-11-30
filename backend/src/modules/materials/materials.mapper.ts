import type { Material } from '@prisma/client';
import type { MaterialDto, MaterialKind } from '@portal/shared';

export class MaterialMapper {
  toDto(entity: Material): MaterialDto {
    return {
      id: entity.id,
      courseId: entity.courseId,
      title: entity.title,
      description: entity.description,
      kind: entity.kind as MaterialKind,
      fileKey: entity.fileKey,
      fileName: entity.fileName,
      mimeType: entity.mimeType,
      sizeBytes: entity.sizeBytes,
      url: entity.url,
      uploadedById: entity.uploadedById,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
