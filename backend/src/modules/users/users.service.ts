import type { Role, UserStatus } from '@prisma/client';
import type { AuditLogDto, UserDto } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors/AppError';
import { Pagination } from '../../core/Pagination';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { SpreadsheetParser } from '../../infrastructure/files/SpreadsheetParser';
import type { PasswordHasher } from '../../infrastructure/security/PasswordHasher';
import { UserMapper } from './users.mapper';
import type { UserRepository } from './users.repository';

export class UserService extends BaseService {
  private readonly mapper = new UserMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: UserRepository,
    private readonly passwordHasher: PasswordHasher,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(
    pagination: Pagination,
    filters: { role?: Role; status?: UserStatus; departmentId?: string; sectionId?: string },
  ): Promise<{ items: UserDto[]; total: number }> {
    const { items, total } = await this.repo.list(pagination, filters);
    return { items: items.map((u) => this.mapper.toDto(u)), total };
  }

  async getById(id: string): Promise<UserDto> {
    const user = await this.repo.findById(id);
    if (!user) throw new NotFoundError('User not found');
    return this.mapper.toDto(user);
  }

  async create(
    actorId: string,
    input: {
      name: string;
      email: string;
      password: string;
      role: Role;
      status?: UserStatus;
      departmentId?: string | null;
      rollNumber?: string;
      sectionId?: string;
      semester?: number;
      batchYear?: number;
    },
    ip?: string | null,
  ): Promise<UserDto> {
    const existing = await this.repo.findByEmail(input.email);
    if (existing) throw new ConflictError('Email already exists');

    if (input.role === 'STUDENT' && (!input.rollNumber || !input.sectionId)) {
      throw new ValidationError('Students require rollNumber and sectionId');
    }

    const passwordHash = await this.passwordHasher.hash(input.password);
    const created = await this.repo.createUser({
      name: input.name,
      email: input.email,
      passwordHash,
      role: input.role,
      status: input.status ?? 'ACTIVE',
      departmentId: input.departmentId ?? null,
      ...(input.role === 'STUDENT' && input.rollNumber && input.sectionId
        ? {
            studentProfile: {
              rollNumber: input.rollNumber,
              sectionId: input.sectionId,
              semester: input.semester ?? 1,
              batchYear: input.batchYear ?? this.clock.now().getUTCFullYear(),
            },
          }
        : {}),
    });

    await this.auditLogger.log({
      actorId,
      action: 'USER_CREATE',
      entity: 'User',
      entityId: created.id,
      after: { name: created.name, email: created.email, role: created.role },
      ip,
    });

    return this.mapper.toDto(created);
  }

  async update(
    actorId: string,
    id: string,
    input: {
      name?: string;
      email?: string;
      role?: Role;
      status?: UserStatus;
      departmentId?: string | null;
      rollNumber?: string;
      sectionId?: string;
      semester?: number;
      batchYear?: number;
    },
    ip?: string | null,
  ): Promise<UserDto> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('User not found');

    const hasStudentFields =
      existing.studentProfile &&
      (input.rollNumber !== undefined ||
        input.sectionId !== undefined ||
        input.semester !== undefined ||
        input.batchYear !== undefined);

    const updated = await this.repo.updateUser(id, {
      name: input.name,
      email: input.email,
      role: input.role,
      status: input.status,
      departmentId: input.departmentId,
      ...(hasStudentFields
        ? {
            studentProfile: {
              rollNumber: input.rollNumber,
              sectionId: input.sectionId,
              semester: input.semester,
              batchYear: input.batchYear,
            },
          }
        : {}),
    });

    await this.auditLogger.log({
      actorId,
      action: 'USER_UPDATE',
      entity: 'User',
      entityId: id,
      before: { name: existing.name, role: existing.role, status: existing.status },
      after: { name: updated.name, role: updated.role, status: updated.status },
      ip,
    });

    return this.mapper.toDto(updated);
  }

  async approve(actorId: string, id: string, ip?: string | null): Promise<UserDto> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('User not found');
    const updated = await this.repo.updateUser(id, { status: 'ACTIVE' });
    await this.auditLogger.log({
      actorId,
      action: 'USER_APPROVE',
      entity: 'User',
      entityId: id,
      before: { status: existing.status },
      after: { status: 'ACTIVE' },
      ip,
    });
    return this.mapper.toDto(updated);
  }

  async reject(actorId: string, id: string, ip?: string | null): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('User not found');
    await this.repo.deleteUser(id);
    await this.auditLogger.log({
      actorId,
      action: 'USER_REJECT',
      entity: 'User',
      entityId: id,
      before: { email: existing.email, status: existing.status },
      ip,
    });
  }

  async suspend(actorId: string, id: string, ip?: string | null): Promise<UserDto> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('User not found');
    const updated = await this.repo.updateUser(id, { status: 'SUSPENDED' });
    await this.auditLogger.log({
      actorId,
      action: 'USER_SUSPEND',
      entity: 'User',
      entityId: id,
      before: { status: existing.status },
      after: { status: 'SUSPENDED' },
      ip,
    });
    return this.mapper.toDto(updated);
  }

  async resetPassword(
    actorId: string,
    id: string,
    newPassword: string,
    ip?: string | null,
  ): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('User not found');
    const hash = await this.passwordHasher.hash(newPassword);
    await this.repo.updatePassword(id, hash);
    await this.auditLogger.log({
      actorId,
      action: 'USER_PASSWORD_RESET',
      entity: 'User',
      entityId: id,
      ip,
    });
  }

  async importCsv(
    actorId: string,
    csvText: string,
    ip?: string | null,
  ): Promise<{ created: number; skipped: number; errors: string[] }> {
    const lines = csvText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2) {
      throw new ValidationError('CSV must include a header row and at least one data row');
    }

    const headers = lines[0]!.split(',').map((h) => h.trim().toLowerCase());
    let created = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i]!.split(',').map((c) => c.trim());
      const row: Record<string, string> = {};
      headers.forEach((h, idx) => {
        row[h] = cols[idx] ?? '';
      });

      const name = row['name'];
      const email = row['email'];
      const role = (row['role']?.toUpperCase() || 'STUDENT') as Role;
      const password = row['password'] || 'Password@123';

      if (!name || !email) {
        errors.push(`Row ${i + 1}: missing name or email`);
        skipped++;
        continue;
      }

      const existing = await this.repo.findByEmail(email);
      if (existing) {
        skipped++;
        continue;
      }

      try {
        const hash = await this.passwordHasher.hash(password);
        await this.repo.createUser({
          name,
          email,
          passwordHash: hash,
          role: role === 'ADMIN' || role === 'INSTRUCTOR' ? role : 'STUDENT',
          status: 'ACTIVE',
          departmentId: row['departmentid'] || null,
          ...(role === 'STUDENT' && row['rollnumber'] && row['sectionid']
            ? {
                studentProfile: {
                  rollNumber: row['rollnumber'],
                  sectionId: row['sectionid'],
                  semester: Number(row['semester']) || 1,
                  batchYear: Number(row['batchyear']) || this.clock.now().getUTCFullYear(),
                },
              }
            : {}),
        });
        created++;
      } catch (err) {
        errors.push(`Row ${i + 1}: ${(err as Error).message}`);
        skipped++;
      }
    }

    await this.auditLogger.log({
      actorId,
      action: 'USER_CSV_IMPORT',
      entity: 'User',
      entityId: 'bulk',
      after: { created, skipped },
      ip,
    });

    return { created, skipped, errors };
  }

  async importSpreadsheet(
    actorId: string,
    buffer: Buffer,
    ip?: string | null,
  ): Promise<{ created: number; skipped: number; errors: string[] }> {
    const parser = new SpreadsheetParser();
    const rows = parser.parseBuffer(buffer);
    const { departments, sections } = await this.repo.getLookupMaps();

    const deptByKey = new Map<string, string>();
    for (const d of departments) {
      deptByKey.set(d.id, d.id);
      deptByKey.set(d.code.toLowerCase(), d.id);
      deptByKey.set(d.name.toLowerCase(), d.id);
    }

    const secByKey = new Map<string, string>();
    for (const s of sections) {
      secByKey.set(s.id, s.id);
      secByKey.set(s.name.toLowerCase(), s.id);
    }

    let created = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 0; i < rows.length; i++) {
      const row = rows[i]!;
      const name = row['name'];
      const email = row['email'];
      const role = (row['role']?.toUpperCase() || 'STUDENT') as Role;
      const password = row['password'] || 'Password@123';

      if (!name || !email) {
        errors.push(`Row ${i + 2}: missing name or email`);
        skipped++;
        continue;
      }

      const existing = await this.repo.findByEmail(email);
      if (existing) {
        skipped++;
        continue;
      }

      const deptRaw = row['departmentid'] || row['departmentcode'] || row['department'] || '';
      const departmentId = deptByKey.get(deptRaw.toLowerCase()) ?? null;
      const secRaw = row['sectionid'] || row['section'] || '';
      const sectionId = secByKey.get(secRaw.toLowerCase());
      const rollNumber = row['rollnumber'] || row['studentid'];

      try {
        const hash = await this.passwordHasher.hash(password);
        await this.repo.createUser({
          name,
          email,
          passwordHash: hash,
          role: role === 'ADMIN' || role === 'INSTRUCTOR' ? role : 'STUDENT',
          status: 'ACTIVE',
          departmentId,
          ...(role === 'STUDENT' && rollNumber && sectionId
            ? {
                studentProfile: {
                  rollNumber,
                  sectionId,
                  semester: Number(row['semester']) || 1,
                  batchYear: Number(row['batchyear']) || this.clock.now().getUTCFullYear(),
                },
              }
            : {}),
        });
        created++;
      } catch (err) {
        errors.push(`Row ${i + 2}: ${(err as Error).message}`);
        skipped++;
      }
    }

    await this.auditLogger.log({
      actorId,
      action: 'USER_SPREADSHEET_IMPORT',
      entity: 'User',
      entityId: 'bulk',
      after: { created, skipped },
      ip,
    });

    return { created, skipped, errors };
  }

  async listAuditLogs(
    pagination: Pagination,
    entity?: string,
  ): Promise<{ items: AuditLogDto[]; total: number }> {
    const { items, total } = await this.repo.listAuditLogs(pagination, entity);
    return { items: items.map((l) => this.mapper.toAuditDto(l)), total };
  }
}
