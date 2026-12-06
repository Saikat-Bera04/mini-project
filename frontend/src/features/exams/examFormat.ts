import type { ExamScheduleDto, ExamStatus } from '@/shared';

export const EXAM_TYPE_LABEL: Record<string, string> = { INTERNAL: 'Internal', MIDTERM: 'Mid-term', FINAL: 'Final' };

export const EXAM_STATUS_LABEL: Record<ExamStatus, string> = {
  PENDING: 'Waiting for approval',
  APPROVED: 'Approved · published',
  REJECTED: 'Not approved',
};

export const fmtExamDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'Asia/Kolkata',
  });

/** "PCC-CS502-5A" → "5A"; CSE 5 course codes end with the section */
export const sectionOf = (e: Pick<ExamScheduleDto, 'courseCode'>) => e.courseCode?.match(/-(\d[A-Z])$/)?.[1] ?? null;
export const subjectCode = (code?: string) => code?.replace(/-\d[A-Z]$/, '') ?? '';
