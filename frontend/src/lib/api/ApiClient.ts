import type { ApiErrorBody } from '@portal/shared';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, string[]>;

  constructor(status: number, body: ApiErrorBody) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.details = body.details;
  }
}

export class ApiClient {
  private csrfToken: string | null = null;
  private refreshPromise: Promise<boolean> | null = null;

  private readCookie(name: string): string | null {
    if (typeof document === 'undefined') return null;
    const match = document.cookie
      .split('; ')
      .find((row) => row.startsWith(`${name}=`));
    return match ? decodeURIComponent(match.split('=').slice(1).join('=')) : null;
  }

  private async ensureCsrfToken(): Promise<string> {
    const existing = this.readCookie('csrf_token');
    if (existing) {
      this.csrfToken = existing;
      return existing;
    }
    if (this.csrfToken) return this.csrfToken;

    const res = await fetch('/api/auth/csrf', {
      method: 'GET',
      credentials: 'include',
    });
    if (res.ok) {
      const json = (await res.json()) as { data?: { csrfToken?: string } };
      const token = json.data?.csrfToken ?? this.readCookie('csrf_token') ?? '';
      this.csrfToken = token;
      return token;
    }
    return '';
  }

  private async refreshSession(): Promise<boolean> {
    if (!this.refreshPromise) {
      this.refreshPromise = (async () => {
        try {
          const csrf = await this.ensureCsrfToken();
          const res = await fetch('/api/auth/refresh', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'x-csrf-token': csrf,
            },
          });
          return res.ok;
        } catch {
          return false;
        } finally {
          this.refreshPromise = null;
        }
      })();
    }
    return this.refreshPromise;
  }

  async request<T>(
    path: string,
    init: RequestInit = {},
    retryOn401 = true,
  ): Promise<T> {
    const method = (init.method ?? 'GET').toUpperCase();
    const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method);
    const headers = new Headers(init.headers);

    if (!(init.body instanceof FormData) && !headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }

    if (isMutation) {
      const csrf = await this.ensureCsrfToken();
      if (csrf) headers.set('x-csrf-token', csrf);
    }

    const res = await fetch(path, {
      ...init,
      headers,
      credentials: 'include',
    });

    if (res.status === 401 && retryOn401 && !path.startsWith('/api/auth/login')) {
      const refreshed = await this.refreshSession();
      if (refreshed) {
        return this.request<T>(path, init, false);
      }
    }

    if (res.status === 204) {
      return undefined as T;
    }

    const json = (await res.json().catch(() => ({}))) as {
      data?: T;
      meta?: { page: number; pageSize: number; total: number };
      error?: ApiErrorBody;
    };

    if (!res.ok) {
      throw new ApiError(
        res.status,
        json.error ?? {
          code: 'REQUEST_FAILED',
          message: `Request failed with status ${res.status}`,
        },
      );
    }

    if (json.meta) {
      return json as unknown as T;
    }
    return json.data as T;
  }

  get<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'GET' });
  }

  post<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'POST',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  put<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'PUT',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  patch<T>(path: string, body?: unknown): Promise<T> {
    return this.request<T>(path, {
      method: 'PATCH',
      body: body instanceof FormData ? body : body !== undefined ? JSON.stringify(body) : undefined,
    });
  }

  delete<T>(path: string): Promise<T> {
    return this.request<T>(path, { method: 'DELETE' });
  }
}

export const apiClient = new ApiClient();
