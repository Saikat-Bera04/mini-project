import { Role, type CourseDto, type GradingWeights } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { ConflictError, ForbiddenError, NotFoundError } from '../../core/errors/AppError';
import { Pagination } from '../../core/Pagination';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { CourseMapper } from './courses.mapper';
import type { CourseRepository } from './courses.repository';

export class CourseService extends BaseService {
  private readonly mapper = new CourseMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: CourseRepository,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(
    user: { id: string; role: Role },
    pagination: Pagination,
    query: { departmentId?: string; scope?: string },
  ): Promise<{ items: CourseDto[]; total: number }> {
    const filters: {
      departmentId?: string;
      instructorId?: string;
      enrolledStudentId?: string;
      openOnly?: boolean;
    } = {
      departmentId: query.departmentId,
    };

    if (user.role === Role.INSTRUCTOR) {
      filters.instructorId = user.id;
    } else if (user.role === Role.STUDENT) {
      if (query.scope === 'catalog') {
        filters.openOnly = true;
      } else {
        filters.enrolledStudentId = user.id;
      }
    }

    const { items, total } = await this.repo.list(pagination, filters);
    return { items: items.map((c) => this.mapper.toDto(c)), total };
  }

  async getById(id: string): Promise<CourseDto> {
    const course = await this.repo.findById(id);
    if (!course) throw new NotFoundError('Course not found');
    return this.mapper.toDto(course);
  }

  async create(
    actor: { id: string; role: Role },
    input: {
      code: string;
      name: string;
      description?: string | null;
      credits: number;
      semester: number;
      academicYear: string;
      departmentId: string;
      instructorId: string;
      isOpenForEnrollment: boolean;
      capacity?: number | null;
      startDate: string;
      endDate: string;
      gradingWeights: GradingWeights;
    },
    ip?: string | null,
  ): Promise<CourseDto> {
    const existing = await this.repo.findByCode(input.code);
    if (existing) throw new ConflictError('Course code already exists');

    const instructorId =
      actor.role === Role.INSTRUCTOR ? actor.id : input.instructorId;

    const created = await this.repo.create({
      code: input.code,
      name: input.name,
      description: input.description ?? null,
      credits: input.credits,
      semester: input.semester,
      academicYear: input.academicYear,
      departmentId: input.departmentId,
      instructorId,
      isOpenForEnrollment: input.isOpenForEnrollment,
      capacity: input.capacity ?? null,
      startDate: new Date(input.startDate),
      endDate: new Date(input.endDate),
      gradingWeights: input.gradingWeights as unknown as object,
    });

    await this.auditLogger.log({
      actorId: actor.id,
      action: 'COURSE_CREATE',
      entity: 'Course',
      entityId: created.id,
      after: { code: created.code, name: created.name },
      ip,
    });

    return this.mapper.toDto(created);
  }

  async update(
    actor: { id: string; role: Role },
    id: string,
    input: Partial<{
      code: string;
      name: string;
      description: string | null;
      credits: number;
      semester: number;
      academicYear: string;
      departmentId: string;
      instructorId: string;
      isOpenForEnrollment: boolean;
      capacity: number | null;
      startDate: string;
      endDate: string;
      gradingWeights: GradingWeights;
    }>,
    ip?: string | null,
  ): Promise<CourseDto> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Course not found');

    if (actor.role === Role.INSTRUCTOR && existing.instructorId !== actor.id) {
      throw new ForbiddenError('You can only edit courses you teach');
    }

    const updated = await this.repo.update(id, {
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.description !== undefined ? { description: input.description } : {}),
      ...(input.credits !== undefined ? { credits: input.credits } : {}),
      ...(input.semester !== undefined ? { semester: input.semester } : {}),
      ...(input.academicYear !== undefined ? { academicYear: input.academicYear } : {}),
      ...(input.departmentId !== undefined ? { departmentId: input.departmentId } : {}),
      ...(input.instructorId !== undefined && actor.role === Role.ADMIN
        ? { instructorId: input.instructorId }
        : {}),
      ...(input.isOpenForEnrollment !== undefined
        ? { isOpenForEnrollment: input.isOpenForEnrollment }
        : {}),
      ...(input.capacity !== undefined ? { capacity: input.capacity } : {}),
      ...(input.startDate !== undefined ? { startDate: new Date(input.startDate) } : {}),
      ...(input.endDate !== undefined ? { endDate: new Date(input.endDate) } : {}),
      ...(input.gradingWeights !== undefined
        ? { gradingWeights: input.gradingWeights as unknown as object }
        : {}),
    });

    await this.auditLogger.log({
      actorId: actor.id,
      action: 'COURSE_UPDATE',
      entity: 'Course',
      entityId: id,
      before: { code: existing.code, name: existing.name },
      after: { code: updated.code, name: updated.name },
      ip,
    });

    return this.mapper.toDto(updated);
  }

  async delete(actorId: string, id: string, ip?: string | null): Promise<void> {
    const existing = await this.repo.findById(id);
    if (!existing) throw new NotFoundError('Course not found');
    await this.repo.delete(id);
    await this.auditLogger.log({
      actorId,
      action: 'COURSE_DELETE',
      entity: 'Course',
      entityId: id,
      before: { code: existing.code, name: existing.name },
      ip,
    });
  }

  async listStudents(actor: { id: string; role: Role }, courseId: string) {
    const course = await this.repo.findById(courseId);
    if (!course) throw new NotFoundError('Course not found');
    if (actor.role === Role.INSTRUCTOR && course.instructorId !== actor.id) {
      throw new ForbiddenError('You do not teach this course');
    }
    const enrollments = await this.repo.listStudentsInCourse(courseId);
    return enrollments.map((e) => ({
      id: e.student.id,
      name: e.student.name,
      email: e.student.email,
      rollNumber: e.student.studentProfile?.rollNumber ?? null,
      sectionName: e.student.studentProfile?.section.name ?? null,
    }));
  }
}
