'use client';

import type { TimetableSlotDto } from '@portal/shared';
import { EmptyState } from '@/components/app/AppPrimitives';
import { Card } from '@/components/ui/primitives';

const DAYS = ['', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function TimetableGrid({ slots }: { slots: TimetableSlotDto[] }) {
  if (slots.length === 0) {
    return (
      <EmptyState
        title="No timetable slots"
        description="Your weekly class schedule has not been published yet."
      />
    );
  }

  const dayPalette = ['cream', 'lime', 'lilac', 'cream', 'mint', 'pink', 'coral'] as const;

  return (
    <div className="grid gap-4 md:grid-cols-3 lg:grid-cols-6">
      {[1, 2, 3, 4, 5, 6].map((day) => {
        const daySlots = slots.filter((s) => s.dayOfWeek === day);
        return (
          <Card key={day} color={dayPalette[day]} className="p-4 space-y-3">
            <p className="font-eyebrow">{DAYS[day]}</p>
            {daySlots.length === 0 ? (
              <p className="text-[13px] opacity-60">No classes</p>
            ) : (
              <div className="space-y-2">
                {daySlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="rounded-[12px] bg-[var(--surface-soft)] p-3 space-y-1"
                  >
                    <p className="font-eyebrow">{slot.courseCode}</p>
                    <p className="text-[14px] font-[480] leading-snug">{slot.courseName}</p>
                    <p className="text-[12px] opacity-75">
                      {slot.startTime} – {slot.endTime} · {slot.room}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        );
      })}
    </div>
  );
}
