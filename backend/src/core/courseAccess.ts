import type { Prisma } from '@prisma/client';

/**
 * Courses a teacher can work with: the ones they lead plus labs where they are a co-instructor.
 * Use this everywhere instead of `{ instructorId }` so co-teachers get the same access.
 */
export function taughtBy(userId: string): Prisma.CourseWhereInput {
  return { OR: [{ instructorId: userId }, { coInstructors: { some: { id: userId } } }] };
}

/** "PD (CSE 5A)" alone, or "UC, AD (CSE 5A)" when a lab has co-teachers. */
export function teacherNames(
  lead?: { name: string } | null,
  co?: Array<{ name: string }> | null,
): string | undefined {
  if (!lead) return undefined;
  if (!co?.length) return lead.name;
  const suffix = lead.name.match(/\s\([^)]*\)$/)?.[0] ?? '';
  const strip = (n: string) => n.replace(/\s\([^)]*\)$/, '');
  return `${[lead, ...co].map((t) => strip(t.name)).join(', ')}${suffix}`;
}
