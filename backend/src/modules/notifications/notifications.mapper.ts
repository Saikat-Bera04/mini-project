import type { Notification } from '@prisma/client';
import type { NotificationDto } from '@portal/shared';

export class NotificationMapper {
  toDto(entity: Notification): NotificationDto {
    return {
      id: entity.id,
      userId: entity.userId,
      type: entity.type,
      title: entity.title,
      body: entity.body,
      link: entity.link,
      readAt: entity.readAt?.toISOString() ?? null,
      createdAt: entity.createdAt.toISOString(),
    };
  }
}
