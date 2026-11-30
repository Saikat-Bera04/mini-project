import type { EnrollmentDto } from '@portal/shared';
import { BaseService, type IDomainEventBus } from '../../core/BaseService';
import type { IClock } from '../../core/Clock';
import { ConflictError, NotFoundError, ValidationError } from '../../core/errors/AppError';
import { Pagination } from '../../core/Pagination';
import type { AuditLogger } from '../../infrastructure/audit/AuditLogger';
import { EnrollmentMapper } from './enrollments.mapper';
import type { EnrollmentRepository } from './enrollments.repository';

export class EnrollmentService extends BaseService {
  private readonly mapper = new EnrollmentMapper();

  constructor(
    clock: IClock,
    auditLogger: AuditLogger,
    eventBus: IDomainEventBus,
    private readonly repo: EnrollmentRepository,
  ) {
    super(clock, auditLogger, eventBus);
  }

  async list(
    pagination: Pagination,
    filters: { studentId?: string; courseId?: string },
  ): Promise<{ items: EnrollmentDto[]; total: number }> {
    const { items, total } = await this.repo.list(pagination, filters);
    return { items: items.map((e) => this.mapper.toDto(e)), total };
  }

  async enrollStudent(studentId: string, courseId: string): Promise<EnrollmentDto> {
    const course = await this.repo.findCourseWithCount(courseId);
    if (!course) throw new NotFoundError('Course not found');
    if (!course.isOpenForEnrollment) {
      throw new ValidationError('Course is not open for enrollment', undefined, 'COURSE_UNAVAILABLE');
    }

    const existing = await this.repo.findByStudentAndCourse(studentId, courseId);
    if (existing && existing.status === 'ACTIVE') {
      throw new ConflictError('You are already enrolled in this course', 'ALREADY_ENROLLED');
    }

    if (course.capacity !== null && course._count.enrollments >= course.capacity) {
      throw new ConflictError('Course has reached capacity', 'COURSE_FULL');
    }

    const enrollment = await this.repo.upsertActive(studentId, courseId);
    return this.mapper.toDto(enrollment);
  }

  async dropStudent(studentId: string, courseId: string): Promise<EnrollmentDto> {
    const existing = await this.repo.findByStudentAndCourse(studentId, courseId);
    if (!existing || existing.status !== 'ACTIVE') {
      throw new NotFoundError('Active enrollment not found');
    }
    const updated = await this.repo.markDropped(studentId, courseId);
    return this.mapper.toDto(updated);
  }

  async bulkEnrollSection(
    actorId: string,
    sectionId: string,
    courseId: string,
    ip?: string | null,
  ): Promise<{ enrolledCount: number; skippedCount: number }> {
    const course = await this.repo.findCourseWithCount(courseId);
    if (!course) throw new NotFoundError('Course not found');

    const result = await this.repo.bulkEnrollSection(sectionId, courseId);
    await this.auditLogger.log({
      actorId,
      action: 'ENROLLMENT_BULK_SECTION',
      entity: 'Course',
      entityId: courseId,
      after: { sectionId, ...result },
      ip,
    });
    return result;
  }
}
