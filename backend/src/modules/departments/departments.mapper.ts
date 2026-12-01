import type { Department } from '@prisma/client';
import type { DepartmentDto } from '../../shared';

export class DepartmentMapper {
  toDto(entity: Department): DepartmentDto {
    return {
      id: entity.id,
      name: entity.name,
      code: entity.code,
      createdAt: entity.createdAt.toISOString(),
      updatedAt: entity.updatedAt.toISOString(),
    };
  }
}
