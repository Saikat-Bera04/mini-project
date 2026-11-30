import type { PrismaClient } from '@prisma/client';
import { Pagination } from './Pagination';

export abstract class BaseRepository {
  constructor(protected readonly prisma: PrismaClient) {}

  protected buildPaginationArgs(
    pagination: Pagination,
    allowedSortFields: string[],
    defaultOrder: Record<string, 'asc' | 'desc'> = { createdAt: 'desc' },
  ): {
    skip: number;
    take: number;
    orderBy: Record<string, 'asc' | 'desc'>;
  } {
    return {
      skip: pagination.skip,
      take: pagination.take,
      orderBy: pagination.toOrderBy(allowedSortFields, defaultOrder),
    };
  }
}
