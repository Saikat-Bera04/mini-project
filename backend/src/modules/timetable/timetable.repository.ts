import { taughtBy } from '../../core/courseAccess';
import { Role } from '../../shared';
import { BaseRepository } from '../../core/BaseRepository';
import type { SlotWithRelations } from './timetable.mapper';

export class TimetableRepository extends BaseRepository {
  async listForUser(
    user: { id: string; role: Role },
    sectionId?: string,
  ): Promise<SlotWithRelations[]> {
    if (user.role === Role.STUDENT) {
      const profile = await this.prisma.studentProfile.findUnique({
        where: { userId: user.id },
        select: { sectionId: true },
      });
      if (!profile) return [];
      return this.prisma.timetableSlot.findMany({
        where: { sectionId: profile.sectionId },
        include: {
          section: true,
          course: { include: { instructor: { select: { name: true } }, coInstructors: { select: { name: true } } } },
        },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      });
    }

    if (user.role === Role.INSTRUCTOR) {
      return this.prisma.timetableSlot.findMany({
        where: { course: taughtBy(user.id) },
        include: {
          section: true,
          course: { include: { instructor: { select: { name: true } }, coInstructors: { select: { name: true } } } },
        },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      });
    }

    return this.prisma.timetableSlot.findMany({
      where: sectionId ? { sectionId } : undefined,
      include: {
        section: true,
        course: { include: { instructor: { select: { name: true } }, coInstructors: { select: { name: true } } } },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async create(data: {
    sectionId: string;
    courseId: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    room: string;
  }): Promise<SlotWithRelations> {
    return this.prisma.timetableSlot.create({
      data,
      include: {
        section: true,
        course: { include: { instructor: { select: { name: true } }, coInstructors: { select: { name: true } } } },
      },
    });
  }

  async delete(id: string): Promise<void> {
    await this.prisma.timetableSlot.delete({ where: { id } });
  }
}
