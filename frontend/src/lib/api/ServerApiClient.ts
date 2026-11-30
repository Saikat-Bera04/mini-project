import { cookies } from 'next/headers';
import type { ApiErrorBody } from '@portal/shared';
import { ApiError } from './ApiClient';

export class ServerApiClient {
  private readonly baseUrl: string;

  constructor() {
    this.baseUrl = process.env.BACKEND_URL || 'http://localhost:4000';
  }

  async get<T>(path: string): Promise<T> {
    const cookieStore = await cookies();
    const cookieHeader = cookieStore
      .getAll()
      .map((c) => `${c.name}=${encodeURIComponent(c.value)}`)
      .join('; ');

    const res = await fetch(`${this.baseUrl}${path}`, {
      method: 'GET',
      headers: {
        cookie: cookieHeader,
      },
      cache: 'no-store',
    });

    const json = (await res.json().catch(() => ({}))) as {
      data?: T;
      meta?: { page: number; pageSize: number; total: number };
      error?: ApiErrorBody;
    };

    if (!res.ok) {
      throw new ApiError(
        res.status,
        json.error ?? {
          code: 'SERVER_FETCH_ERROR',
          message: `Server fetch failed (${res.status})`,
        },
      );
    }

    if (json.meta) {
      return json as unknown as T;
    }
    return json.data as T;
  }
}

export const serverApiClient = new ServerApiClient();
