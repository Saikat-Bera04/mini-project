import type { Role } from '@portal/shared';

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        role: Role;
        name: string;
        departmentId: string | null;
      };
      rawBody?: Buffer;
    }
  }
}

export {};
