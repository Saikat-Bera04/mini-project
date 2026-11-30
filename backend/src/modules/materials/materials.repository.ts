import type { Material, Prisma } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';

export class MaterialRepository extends BaseRepository {
  async listByCourse(courseId: string): Promise<Material[]> {
    return this.prisma.material.findMany({
      where: { courseId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findById(id: string): Promise<Material | null> {
    return this.prisma.material.findUnique({ where: { id } });
  }

  async findByFileKey(fileKey: string): Promise<Material | null> {
    return this.prisma.material.findFirst({ where: { fileKey } });
  }

  async create(data: Prisma.MaterialUncheckedCreateInput): Promise<Material> {
    return this.prisma.material.create({ data });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.material.delete({ where: { id } });
  }

  async listEnrolledStudentIds(courseId: string): Promise<string[]> {
    const rows = await this.prisma.enrollment.findMany({
      where: { courseId, status: 'ACTIVE' },
      select: { studentId: true },
    });
    return rows.map((r) => r.studentId);
  }
}
