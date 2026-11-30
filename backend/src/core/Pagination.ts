export interface PaginationOptions {
  page: number;
  pageSize: number;
  sort?: string;
  search?: string;
}

export class Pagination {
  readonly page: number;
  readonly pageSize: number;
  readonly sort?: string;
  readonly search?: string;

  constructor(options: Partial<PaginationOptions> = {}) {
    this.page = Math.max(1, Number(options.page) || 1);
    this.pageSize = Math.min(100, Math.max(1, Number(options.pageSize) || 20));
    this.sort = options.sort?.trim() || undefined;
    this.search = options.search?.trim() || undefined;
  }

  get skip(): number {
    return (this.page - 1) * this.pageSize;
  }

  get take(): number {
    return this.pageSize;
  }

  toOrderBy(
    allowedFields: string[],
    defaultOrder: Record<string, 'asc' | 'desc'> = { createdAt: 'desc' },
  ): Record<string, 'asc' | 'desc'> {
    if (!this.sort) return defaultOrder;
    const desc = this.sort.startsWith('-');
    const field = desc ? this.sort.slice(1) : this.sort;
    if (!allowedFields.includes(field)) {
      return defaultOrder;
    }
    return { [field]: desc ? 'desc' : 'asc' };
  }

  toMeta(total: number): { page: number; pageSize: number; total: number } {
    return {
      page: this.page,
      pageSize: this.pageSize,
      total,
    };
  }
}
