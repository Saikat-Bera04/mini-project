import { Role } from '@portal/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { App } from '../app';
import { Env } from '../config/Env';
import { Container } from '../container';

function createTestApp() {
  const env = new Env({
    NODE_ENV: 'test',
    DATABASE_URL: process.env.DATABASE_URL || 'postgresql://saikatbera@localhost:5432/campus_portal',
    PORT: '4000',
    FRONTEND_URL: 'http://localhost:3000',
    AUTH_SECRET: 'test-auth-secret-key-at-least-32-chars',
    REFRESH_SECRET: 'test-refresh-secret-key-at-least-32-chars',
    RAZORPAY_KEY_ID: 'rzp_test_123',
    RAZORPAY_KEY_SECRET: 'secret_123',
    RAZORPAY_WEBHOOK_SECRET: 'webhook_123',
  });
  const container = new Container(env);
  const app = new App(container);
  return { app: app.express, container };
}

describe('HTTP Auth, Role, Ownership & CSRF Guards', () => {
  it('returns 401 when access cookie is missing', async () => {
    const { app } = createTestApp();
    const res = await request(app).get('/api/users');
    expect(res.status).toBe(401);
  });

  it('returns 403 when wrong role accesses an admin route', async () => {
    const { app, container } = createTestApp();
    const studentToken = container.tokenService.signAccessToken({
      sub: 'student-1',
      role: Role.STUDENT,
      name: 'Student One',
      departmentId: null,
    });

    const res = await request(app)
      .get('/api/users')
      .set('Cookie', [`access_token=${studentToken}`]);
    expect(res.status).toBe(403);
  });

  it('returns 403 when CSRF token is missing on a mutation', async () => {
    const { app, container } = createTestApp();
    const adminToken = container.tokenService.signAccessToken({
      sub: 'admin-1',
      role: Role.ADMIN,
      name: 'Admin',
      departmentId: null,
    });

    const res = await request(app)
      .post('/api/departments')
      .set('Cookie', [`access_token=${adminToken}`])
      .send({ name: 'Physics', code: 'PHY' });
    expect(res.status).toBe(403);
    expect(res.body.error?.code).toBe('CSRF_INVALID');
  });

  it('returns 403 when a student tries to access another student submission/receipt', async () => {
    const { app, container } = createTestApp();
    const studentToken = container.tokenService.signAccessToken({
      sub: 'student-intruder',
      role: Role.STUDENT,
      name: 'Intruder',
      departmentId: null,
    });

    // Mock prisma submission lookup via spy on container's prisma client
    const prisma = container.prismaProvider.client;
    const origFindFirst = prisma.submission.findFirst;
    const origExists = container.storage.exists;
    container.storage.exists = async () => true;
    prisma.submission.findFirst = (async () => ({
      id: 'sub-1',
      assignmentId: 'asgn-1',
      studentId: 'student-owner',
      fileKey: 'submissions/file.pdf',
      fileName: 'file.pdf',
      submittedAt: new Date(),
      isLate: false,
      marks: null,
      feedback: null,
      gradedAt: null,
      gradedById: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      assignment: { courseId: 'course-1' },
    })) as unknown as typeof prisma.submission.findFirst;

    const res = await request(app)
      .get('/api/files/submissions/file.pdf')
      .set('Cookie', [`access_token=${studentToken}`]);

    prisma.submission.findFirst = origFindFirst;
    container.storage.exists = origExists;

    expect(res.status).toBe(403);
  });
});
