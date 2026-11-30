import { BaseRepository } from '../../core/BaseRepository';
import { Pagination } from '../../core/Pagination';

export class NotificationRepository extends BaseRepository {
  async listForUser(userId: string, pagination: Pagination) {
    const [items, total] = await Promise.all([
      this.prisma.notification.findMany({
        where: { userId },
        ...this.buildPaginationArgs(pagination, ['createdAt'], { createdAt: 'desc' }),
      }),
      this.prisma.notification.count({ where: { userId } }),
    ]);
    return { items, total };
  }

  async unreadCount(userId: string): Promise<number> {
    return this.prisma.notification.count({
      where: { userId, readAt: null },
    });
  }

  async markRead(id: string, userId: string, readAt: Date): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { id, userId, readAt: null },
      data: { readAt },
    });
  }

  async markAllRead(userId: string, readAt: Date): Promise<void> {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt },
    });
  }

  async createMany(
    items: Array<{
      userId: string;
      type: string;
      title: string;
      body: string;
      link?: string | null;
    }>,
  ): Promise<void> {
    if (items.length === 0) return;
    await this.prisma.notification.createMany({ data: items });
  }
}
