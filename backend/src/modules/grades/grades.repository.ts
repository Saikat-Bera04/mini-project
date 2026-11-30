import type { AssessmentType, GradeSourceType } from '@prisma/client';
import { BaseRepository } from '../../core/BaseRepository';

export class GradeRepository extends BaseRepository {
  async listAssessments(courseId: string) {
    return this.prisma.assessment.findMany({
      where: { courseId },
      orderBy: { heldOn: 'asc' },
    });
  }

  async findAssessment(id: string) {
    return this.prisma.assessment.findUnique({ where: { id } });
  }

  async createAssessment(data: {
    courseId: string;
    title: string;
    type: AssessmentType;
    maxMarks: number;
    heldOn: Date;
  }) {
    return this.prisma.assessment.create({ data });
  }

  async getCourseGradebookData(courseId: string) {
    const [course, enrollments, assessments, grades, results] = await Promise.all([
      this.prisma.course.findUnique({ where: { id: courseId } }),
      this.prisma.enrollment.findMany({
        where: { courseId, status: 'ACTIVE' },
        include: { student: { include: { studentProfile: true } } },
        orderBy: { student: { name: 'asc' } },
      }),
      this.prisma.assessment.findMany({
        where: { courseId },
        orderBy: { heldOn: 'asc' },
      }),
      this.prisma.grade.findMany({ where: { courseId } }),
      this.prisma.courseResult.findMany({ where: { courseId } }),
    ]);

    return { course, enrollments, assessments, grades, results };
  }

  async upsertAssessmentMarks(
    courseId: string,
    assessmentId: string,
    maxMarks: number,
    entries: Array<{ studentId: string; marks: number }>,
  ) {
    await this.prisma.$transaction(
      entries.map((e) =>
        this.prisma.grade.upsert({
          where: {
            studentId_sourceType_sourceId: {
              studentId: e.studentId,
              sourceType: 'ASSESSMENT',
              sourceId: assessmentId,
            },
          },
          create: {
            studentId: e.studentId,
            courseId,
            sourceType: 'ASSESSMENT',
            sourceId: assessmentId,
            marks: e.marks,
            maxMarks,
            released: false,
          },
          update: {
            marks: e.marks,
            maxMarks,
          },
        }),
      ),
    );
  }

  async setReleaseStatus(
    courseId: string,
    sourceType: GradeSourceType,
    sourceId: string,
    released: boolean,
  ) {
    const res = await this.prisma.grade.updateMany({
      where: { courseId, sourceType, sourceId },
      data: { released },
    });
    const grades = await this.prisma.grade.findMany({
      where: { courseId, sourceType, sourceId },
      select: { studentId: true },
    });
    return { count: res.count, studentIds: grades.map((g) => g.studentId) };
  }

  async upsertCourseResults(
    results: Array<{
      studentId: string;
      courseId: string;
      totalPercent: number;
      letter: string;
      gradePoint: number;
      credits: number;
      semester: number;
      finalizedAt: Date;
    }>,
  ) {
    await this.prisma.$transaction(
      results.map((r) =>
        this.prisma.courseResult.upsert({
          where: {
            studentId_courseId: {
              studentId: r.studentId,
              courseId: r.courseId,
            },
          },
          create: r,
          update: {
            totalPercent: r.totalPercent,
            letter: r.letter,
            gradePoint: r.gradePoint,
            credits: r.credits,
            semester: r.semester,
            finalizedAt: r.finalizedAt,
          },
        }),
      ),
    );
  }

  async getStudentGradebook(studentId: string) {
    const [student, grades, results] = await Promise.all([
      this.prisma.user.findUnique({
        where: { id: studentId },
        include: {
          department: true,
          studentProfile: { include: { section: true } },
        },
      }),
      this.prisma.grade.findMany({
        where: { studentId, released: true },
        include: { course: true },
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.courseResult.findMany({
        where: { studentId },
        include: { course: true },
        orderBy: [{ semester: 'asc' }, { course: { code: 'asc' } }],
      }),
    ]);

    return { student, grades, results };
  }
}
