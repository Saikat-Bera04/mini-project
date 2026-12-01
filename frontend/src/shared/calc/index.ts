import { AttendanceStatus, LatePolicy } from '../enums/index';
import type { GradingWeights } from '../types/index';

export interface AttendanceStats {
  present: number;
  late: number;
  absent: number;
  total: number;
  percent: number;
  belowThreshold: boolean;
}

export class AttendanceCalculator {
  static readonly THRESHOLD_PERCENT = 75;

  static calculate(statuses: AttendanceStatus[]): AttendanceStats {
    let present = 0;
    let late = 0;
    let absent = 0;

    for (const s of statuses) {
      if (s === AttendanceStatus.PRESENT) present++;
      else if (s === AttendanceStatus.LATE) late++;
      else if (s === AttendanceStatus.ABSENT) absent++;
    }

    const total = present + late + absent;
    if (total === 0) {
      return {
        present: 0,
        late: 0,
        absent: 0,
        total: 0,
        percent: 100,
        belowThreshold: false,
      };
    }

    // LATE counts as present
    const attended = present + late;
    const percent = Math.round((attended / total) * 10000) / 100;
    return {
      present,
      late,
      absent,
      total,
      percent,
      belowThreshold: percent < AttendanceCalculator.THRESHOLD_PERCENT,
    };
  }
}

export interface LetterGradeResult {
  letter: string;
  gradePoint: number;
}

export interface ComponentScoreInput {
  assignmentsPercent: number | null;
  quizzesPercent: number | null;
  internalPercent: number | null;
  finalPercent: number | null;
}

export class GradingPolicy {
  static readonly SCALE: ReadonlyArray<{ min: number; letter: string; points: number }> = [
    { min: 90, letter: 'O', points: 10 },
    { min: 80, letter: 'A+', points: 9 },
    { min: 70, letter: 'A', points: 8 },
    { min: 60, letter: 'B+', points: 7 },
    { min: 50, letter: 'B', points: 6 },
    { min: 45, letter: 'C', points: 5 },
    { min: 40, letter: 'P', points: 4 },
    { min: 0, letter: 'F', points: 0 },
  ];

  static computeWeightedTotal(scores: ComponentScoreInput, weights: GradingWeights): number {
    let activeWeight = 0;
    let weightedSum = 0;

    const pairs: Array<[number | null, number]> = [
      [scores.assignmentsPercent, weights.assignments],
      [scores.quizzesPercent, weights.quizzes],
      [scores.internalPercent, weights.internal],
      [scores.finalPercent, weights.final],
    ];

    for (const [pct, weight] of pairs) {
      if (pct !== null && weight > 0) {
        activeWeight += weight;
        weightedSum += pct * weight;
      }
    }

    if (activeWeight === 0) return 0;
    return Math.round((weightedSum / activeWeight) * 100) / 100;
  }

  static toLetterGrade(percent: number): LetterGradeResult {
    const rounded = Math.round(percent * 100) / 100;
    for (const row of GradingPolicy.SCALE) {
      if (rounded >= row.min) {
        return { letter: row.letter, gradePoint: row.points };
      }
    }
    return { letter: 'F', gradePoint: 0 };
  }
}

export interface CourseGradeEntry {
  credits: number;
  gradePoint: number;
  semester: number;
}

export interface GpaSummary {
  gpa: number;
  attemptedCredits: number;
  earnedCredits: number;
}

export class GpaCalculator {
  static calculate(entries: CourseGradeEntry[]): GpaSummary {
    if (entries.length === 0) {
      return { gpa: 0, attemptedCredits: 0, earnedCredits: 0 };
    }

    let totalPoints = 0;
    let attemptedCredits = 0;
    let earnedCredits = 0;

    for (const entry of entries) {
      attemptedCredits += entry.credits;
      totalPoints += entry.credits * entry.gradePoint;
      if (entry.gradePoint > 0) {
        earnedCredits += entry.credits;
      }
    }

    if (attemptedCredits === 0) {
      return { gpa: 0, attemptedCredits: 0, earnedCredits: 0 };
    }

    const gpa = Math.round((totalPoints / attemptedCredits) * 100) / 100;
    return { gpa, attemptedCredits, earnedCredits };
  }

  static calculateBySemester(
    entries: CourseGradeEntry[],
  ): Record<number, GpaSummary> {
    const grouped = new Map<number, CourseGradeEntry[]>();
    for (const entry of entries) {
      const list = grouped.get(entry.semester) ?? [];
      list.push(entry);
      grouped.set(entry.semester, list);
    }

    const result: Record<number, GpaSummary> = {};
    for (const [sem, list] of grouped.entries()) {
      result[sem] = GpaCalculator.calculate(list);
    }
    return result;
  }
}

export interface LateSubmissionEvaluation {
  allowed: boolean;
  isLate: boolean;
}

export class LateSubmissionPolicy {
  static evaluate(
    dueAt: Date,
    submittedAt: Date,
    policy: LatePolicy,
  ): LateSubmissionEvaluation {
    const isLate = submittedAt.getTime() > dueAt.getTime();
    if (!isLate) {
      return { allowed: true, isLate: false };
    }
    if (policy === LatePolicy.BLOCK) {
      return { allowed: false, isLate: true };
    }
    return { allowed: true, isLate: true };
  }
}

export class QuizTimer {
  static readonly GRACE_SECONDS = 15;

  static computeDeadline(startedAt: Date, timeLimitMinutes: number, closesAt: Date): Date {
    const limitEnd = new Date(startedAt.getTime() + timeLimitMinutes * 60 * 1000);
    return limitEnd.getTime() < closesAt.getTime() ? limitEnd : closesAt;
  }

  static remainingSeconds(deadlineAt: Date, now: Date): number {
    const diffMs = deadlineAt.getTime() - now.getTime();
    return Math.max(0, Math.floor(diffMs / 1000));
  }

  static isWithinGrace(deadlineAt: Date, now: Date): boolean {
    const graceEndMs = deadlineAt.getTime() + QuizTimer.GRACE_SECONDS * 1000;
    return now.getTime() <= graceEndMs;
  }

  static isExpired(deadlineAt: Date, now: Date): boolean {
    return !QuizTimer.isWithinGrace(deadlineAt, now);
  }
}

export class FeeCalculator {
  static computeLateFinePaise(
    dueDate: Date,
    asOf: Date,
    perDayPaise: number | null,
    capPaise: number | null,
  ): number {
    if (!perDayPaise || perDayPaise <= 0) return 0;
    const msPerDay = 24 * 60 * 60 * 1000;
    const overdueMs = asOf.getTime() - dueDate.getTime();
    if (overdueMs <= 0) return 0;
    const daysLate = Math.floor(overdueMs / msPerDay);
    if (daysLate <= 0) return 0;
    const raw = daysLate * perDayPaise;
    if (capPaise !== null && capPaise >= 0) {
      return Math.min(raw, capPaise);
    }
    return raw;
  }
}

export class ReceiptNumberGenerator {
  static format(year: number, sequenceNumber: number): string {
    const padded = String(sequenceNumber).padStart(6, '0');
    return `RCPT-${year}-${padded}`;
  }
}
