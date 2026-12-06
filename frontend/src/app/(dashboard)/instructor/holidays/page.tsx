import { PageHeader } from '@/components/app/AppPrimitives';
import { HolidayList } from '@/features/holidays/HolidayList';

export default function InstructorHolidaysPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Calendar"
        title="Holiday list"
        description="National, West Bengal and MAKAUT university holidays. No classes are held on these days."
      />
      <HolidayList />
    </div>
  );
}
