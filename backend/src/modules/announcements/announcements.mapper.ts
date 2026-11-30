import type { Announcement, Course, Department, User } from '@prisma/client';
import type { AnnouncementAudience, AnnouncementDto } from '@portal/shared';

export type AnnouncementWithRelations = Announcement & {
  author?: Pick<User, 'id' | 'name'>;
  department?: Department | null;
  course?: Course | null;
};

export class AnnouncementMapper {
  toDto(entity: AnnouncementWithRelations): AnnouncementDto {
    return {
      id: entity.id,
      authorId: entity.authorId,
      authorName: entity.author?.name,
      title: entity.title,
      body: entity.body,
      audience: entity.audience as AnnouncementAudience,
      departmentId: entity.departmentId,
      departmentName: entity.department?.name ?? null,
      courseId: entity.courseId,
      courseName: entity.course?.name ?? null,
      pinned: entity.pinned,
      publishedAt: entity.publishedAt.toISOString(),
    };
  }
}
