import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import type { Role, SessionUser } from '@portal/shared';
import { serverApiClient } from './api/ServerApiClient';

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get('access_token')?.value;
  if (!accessToken) return null;

  try {
    const data = await serverApiClient.get<{ user: SessionUser }>('/api/auth/me');
    return data.user;
  } catch {
    return null;
  }
}

export async function requireRole(...roles: Role[]): Promise<SessionUser> {
  const user = await getSession();
  if (!user) {
    redirect('/login');
  }
  if (!roles.includes(user.role)) {
    redirect(`/${user.role.toLowerCase()}`);
  }
  return user;
}
