import { NextResponse, type NextRequest } from 'next/server';
import { jwtVerify } from 'jose';

const ROLE_HOME: Record<string, string> = {
  ADMIN: '/admin',
  INSTRUCTOR: '/instructor',
  STUDENT: '/student',
};

const AUTH_ROUTES = new Set(['/login', '/register', '/forgot-password', '/reset-password']);

async function verifyAccessCookie(token: string | undefined): Promise<{ role: string } | null> {
  if (!token) return null;
  const secret = process.env.AUTH_SECRET;
  if (!secret) return null;
  try {
    const { payload } = await jwtVerify(token, new TextEncoder().encode(secret));
    if (typeof payload.role === 'string') {
      return { role: payload.role };
    }
    return null;
  } catch {
    return null;
  }
}

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get('access_token')?.value;
  const session = await verifyAccessCookie(token);

  if (pathname === '/') {
    if (session && ROLE_HOME[session.role]) {
      return NextResponse.redirect(new URL(ROLE_HOME[session.role]!, req.url));
    }
    return NextResponse.redirect(new URL('/login', req.url));
  }

  if (AUTH_ROUTES.has(pathname)) {
    if (session && ROLE_HOME[session.role]) {
      return NextResponse.redirect(new URL(ROLE_HOME[session.role]!, req.url));
    }
    return NextResponse.next();
  }

  const protectedPrefixes = ['/admin', '/instructor', '/student', '/settings'];
  const isProtected = protectedPrefixes.some((prefix) => pathname.startsWith(prefix));
  if (isProtected && !session) {
    return NextResponse.redirect(new URL('/login', req.url));
  }

  if (session) {
    if (pathname.startsWith('/admin') && session.role !== 'ADMIN') {
      return NextResponse.redirect(new URL(ROLE_HOME[session.role] ?? '/login', req.url));
    }
    if (pathname.startsWith('/instructor') && session.role !== 'INSTRUCTOR') {
      return NextResponse.redirect(new URL(ROLE_HOME[session.role] ?? '/login', req.url));
    }
    if (pathname.startsWith('/student') && session.role !== 'STUDENT') {
      return NextResponse.redirect(new URL(ROLE_HOME[session.role] ?? '/login', req.url));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/login',
    '/register',
    '/forgot-password',
    '/reset-password',
    '/admin/:path*',
    '/instructor/:path*',
    '/student/:path*',
    '/settings/:path*',
  ],
};
