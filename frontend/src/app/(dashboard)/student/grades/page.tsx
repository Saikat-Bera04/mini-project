'use client';

import type { CourseResultDto, GradeDto } from '@portal/shared';
import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import {
  DataTable,
  PageHeader,
  StatCard,
  StatusBadge,
  type ColumnDef,
} from '@/components/app/AppPrimitives';
import { Button } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';

interface StudentGradebookResponse {
  grades: Array<GradeDto & { courseCode: string; courseName: string }>;
  results: CourseResultDto[];
  sgpaBySemester: Record<number, { gpa: number; attemptedCredits: number; earnedCredits: number }>;
  cgpa: number;
  earnedCredits: number;
  attemptedCredits: number;
}

export default function StudentGradesPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['grades', 'me'],
    queryFn: () => apiClient.get<StudentGradebookResponse>('/api/grades/me'),
  });

  const resultColumns: ColumnDef<CourseResultDto>[] = [
    { key: 'code', header: 'Course', render: (r) => <span className="font-eyebrow">{r.courseCode}</span> },
    { key: 'name', header: 'Title', render: (r) => <span className="font-[480]">{r.courseName}</span> },
    { key: 'sem', header: 'Semester', render: (r) => `Sem ${r.semester}` },
    { key: 'credits', header: 'Credits', render: (r) => r.credits },
    { key: 'pct', header: 'Total %', render: (r) => `${r.totalPercent.toFixed(1)}%` },
    {
      key: 'letter',
      header: 'Grade',
      render: (r) => <StatusBadge status={r.letter === 'F' ? 'OVERDUE' : 'ACTIVE'} label={r.letter} />,
    },
    { key: 'gp', header: 'Points', render: (r) => r.gradePoint },
  ];

  const gradeColumns: ColumnDef<GradeDto & { courseCode: string; courseName: string }>[] = [
    { key: 'course', header: 'Course', render: (g) => <span className="font-eyebrow">{g.courseCode}</span> },
    { key: 'type', header: 'Type', render: (g) => <StatusBadge status="PENDING" label={g.sourceType} /> },
    { key: 'marks', header: 'Score', render: (g) => `${g.marks} / ${g.maxMarks}` },
  ];

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow="Academics"
        title="Grades & transcripts"
        description="View finalized course results, SGPA per semester, and download your marksheet."
        actions={
          <a href="/api/grades/me/marksheet.pdf">
            <Button>
              <Download className="h-4 w-4" />
              Download Marksheet PDF
            </Button>
          </a>
        }
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard color="lilac" label="CGPA" value={(data?.cgpa ?? 0).toFixed(2)} hint="Cumulative GPA" />
        <StatCard
          color="mint"
          label="Earned Credits"
          value={`${data?.earnedCredits ?? 0} / ${data?.attemptedCredits ?? 0}`}
        />
        <StatCard
          color="cream"
          label="Semesters Finalized"
          value={Object.keys(data?.sgpaBySemester ?? {}).length}
        />
      </div>

      {isLoading ? (
        <div className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />
      ) : (
        <>
          <div className="space-y-3">
            <h2 className="headline-section">Finalized Course Results</h2>
            <DataTable
              data={data?.results ?? []}
              columns={resultColumns}
              keyExtractor={(r) => r.id}
            />
          </div>

          <div className="space-y-3">
            <h2 className="headline-section">Released Assessments</h2>
            <DataTable
              data={data?.grades ?? []}
              columns={gradeColumns}
              keyExtractor={(g) => g.id}
            />
          </div>
        </>
      )}
    </div>
  );
}
