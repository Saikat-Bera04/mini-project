import { describe, expect, it } from 'vitest';
import { AttendanceStatus, LatePolicy } from '../enums/index';
import {
  AttendanceCalculator,
  FeeCalculator,
  GpaCalculator,
  GradingPolicy,
  LateSubmissionPolicy,
  QuizTimer,
  ReceiptNumberGenerator,
} from './index';

describe('AttendanceCalculator', () => {
  it('counts LATE as present', () => {
    const res = AttendanceCalculator.calculate([
      AttendanceStatus.PRESENT,
      AttendanceStatus.LATE,
      AttendanceStatus.ABSENT,
      AttendanceStatus.LATE,
    ]);
    expect(res.present).toBe(1);
    expect(res.late).toBe(2);
    expect(res.absent).toBe(1);
    expect(res.total).toBe(4);
    expect(res.percent).toBe(75);
    expect(res.belowThreshold).toBe(false);
  });

  it('flags strictly below 75% as belowThreshold', () => {
    const res = AttendanceCalculator.calculate([
      AttendanceStatus.PRESENT,
      AttendanceStatus.PRESENT,
      AttendanceStatus.PRESENT,
      AttendanceStatus.ABSENT,
      AttendanceStatus.ABSENT,
    ]);
    expect(res.percent).toBe(60);
    expect(res.belowThreshold).toBe(true);
  });

  it('handles zero classes cleanly', () => {
    const res = AttendanceCalculator.calculate([]);
    expect(res.total).toBe(0);
    expect(res.percent).toBe(100);
    expect(res.belowThreshold).toBe(false);
  });
});

describe('GradingPolicy & GpaCalculator', () => {
  it('computes weighted total across components', () => {
    const total = GradingPolicy.computeWeightedTotal(
      {
        assignmentsPercent: 80,
        quizzesPercent: 90,
        internalPercent: 70,
        finalPercent: 85,
      },
      { assignments: 20, quizzes: 20, internal: 20, final: 40 },
    );
    expect(total).toBe(82);
  });

  it('maps every letter-grade boundary accurately', () => {
    expect(GradingPolicy.toLetterGrade(90)).toEqual({ letter: 'O', gradePoint: 10 });
    expect(GradingPolicy.toLetterGrade(80)).toEqual({ letter: 'A+', gradePoint: 9 });
    expect(GradingPolicy.toLetterGrade(70)).toEqual({ letter: 'A', gradePoint: 8 });
    expect(GradingPolicy.toLetterGrade(60)).toEqual({ letter: 'B+', gradePoint: 7 });
    expect(GradingPolicy.toLetterGrade(50)).toEqual({ letter: 'B', gradePoint: 6 });
    expect(GradingPolicy.toLetterGrade(45)).toEqual({ letter: 'C', gradePoint: 5 });
    expect(GradingPolicy.toLetterGrade(40)).toEqual({ letter: 'P', gradePoint: 4 });
    expect(GradingPolicy.toLetterGrade(39.99)).toEqual({ letter: 'F', gradePoint: 0 });
  });

  it('computes SGPA/CGPA and excludes F from earnedCredits while keeping it in GPA', () => {
    const entries = [
      { credits: 4, gradePoint: 10, semester: 1 },
      { credits: 3, gradePoint: 0, semester: 1 },
      { credits: 4, gradePoint: 8, semester: 2 },
    ];
    const cgpa = GpaCalculator.calculate(entries);
    // (4*10 + 3*0 + 4*8) / 11 = 72 / 11 = 6.55
    expect(cgpa.attemptedCredits).toBe(11);
    expect(cgpa.earnedCredits).toBe(8);
    expect(cgpa.gpa).toBe(6.55);

    const bySem = GpaCalculator.calculateBySemester(entries);
    expect(bySem[1]?.gpa).toBe(5.71);
    expect(bySem[2]?.gpa).toBe(8);
  });
});

describe('QuizTimer & LateSubmissionPolicy', () => {
  it('caps deadline at closesAt and enforces 15s grace window', () => {
    const startedAt = new Date('2026-10-01T10:00:00Z');
    const closesAt = new Date('2026-10-01T10:10:00Z');
    const deadline = QuizTimer.computeDeadline(startedAt, 30, closesAt);
    expect(deadline.toISOString()).toBe(closesAt.toISOString());

    expect(QuizTimer.isWithinGrace(deadline, new Date('2026-10-01T10:10:15Z'))).toBe(true);
    expect(QuizTimer.isExpired(deadline, new Date('2026-10-01T10:10:16Z'))).toBe(true);
  });

  it('evaluates BLOCK and ALLOW_FLAGGED late policies', () => {
    const due = new Date('2026-10-01T12:00:00Z');
    const after = new Date('2026-10-01T12:01:00Z');
    expect(LateSubmissionPolicy.evaluate(due, after, LatePolicy.BLOCK)).toEqual({
      allowed: false,
      isLate: true,
    });
    expect(LateSubmissionPolicy.evaluate(due, after, LatePolicy.ALLOW_FLAGGED)).toEqual({
      allowed: true,
      isLate: true,
    });
  });
});

describe('FeeCalculator & ReceiptNumberGenerator', () => {
  it('caps late fine and formats receipt numbers', () => {
    const due = new Date('2026-10-01T00:00:00Z');
    const asOf = new Date('2026-10-20T00:00:00Z');
    expect(FeeCalculator.computeLateFinePaise(due, asOf, 5000, 50000)).toBe(50000);
    expect(ReceiptNumberGenerator.format(2026, 123)).toBe('RCPT-2026-000123');
  });
});
