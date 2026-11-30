'use client';

import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { PageHeader } from '@/components/app/AppPrimitives';
import { Button, Card, Select } from '@/components/ui/primitives';
import { apiClient } from '@/lib/api/ApiClient';

interface ReportTable {
  title: string;
  headers: string[];
  rows: Array<Array<string | number>>;
}

export function ReportsView({ includeFees }: { includeFees: boolean }) {
  const [kind, setKind] = useState<'attendance' | 'grades' | 'submissions' | 'fees'>('attendance');

  const { data, isLoading } = useQuery({
    queryKey: ['reports', kind],
    queryFn: () => apiClient.get<ReportTable>(`/api/reports/${kind}`),
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Analytics & Exports"
        title="Reports"
        description="Inspect live operational reports and export as CSV or PDF."
        actions={
          <>
            <a href={`/api/reports/${kind}?format=csv`}>
              <Button variant="secondary">
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </a>
            <a href={`/api/reports/${kind}?format=pdf`}>
              <Button>
                <Download className="h-4 w-4" />
                Export PDF
              </Button>
            </a>
          </>
        }
      />

      <Card className="space-y-5">
        <div className="max-w-xs">
          <label className="font-eyebrow block mb-2">Report Type</label>
          <Select
            value={kind}
            onChange={(e) =>
              setKind(e.target.value as 'attendance' | 'grades' | 'submissions' | 'fees')
            }
          >
            <option value="attendance">Attendance</option>
            <option value="grades">Grades</option>
            <option value="submissions">Assignment Submissions</option>
            {includeFees && <option value="fees">Fee Collection</option>}
          </Select>
        </div>

        {isLoading ? (
          <div className="h-48 rounded-[16px] bg-[var(--surface-soft)] animate-pulse" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-[14px]">
              <thead>
                <tr className="border-b border-[var(--hairline)]">
                  {data?.headers.map((h) => (
                    <th key={h} className="font-eyebrow py-3 pr-4">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data?.rows.slice(0, 50).map((row, idx) => (
                  <tr key={idx} className="border-b border-[var(--hairline-soft)]">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-2.5 pr-4 font-[330]">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
