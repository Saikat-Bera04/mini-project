'use client';

import type { AssessmentDto, CourseResultDto, GradeDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/app/AppPrimitives';
import { Button, Card, Input, Select } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

interface GradebookResponse {
  courseId: string;
  courseCode: string;
  courseName: string;
  assessments: AssessmentDto[];
  students: Array<{
    studentId: string;
    studentName: string;
    rollNumber: string | null;
    grades: GradeDto[];
    result: CourseResultDto | null;
  }>;
}

export function GradebookGrid({ courseId }: { courseId: string }) {
  const queryClient = useQueryClient();
  const [selectedAssessmentId, setSelectedAssessmentId] = useState<string>('');
  const [marksMap, setMarksMap] = useState<Record<string, string>>({});

  // New assessment state
  const [title, setTitle] = useState('');
  const [type, setType] = useState<'INTERNAL' | 'MIDTERM' | 'FINAL'>('INTERNAL');
  const [maxMarks, setMaxMarks] = useState('30');
  const [heldOn, setHeldOn] = useState(() => new Date().toISOString().slice(0, 10));

  const { data, isLoading } = useQuery({
    queryKey: ['gradebook', courseId],
    queryFn: () => apiClient.get<GradebookResponse>(`/api/grades/courses/${courseId}/gradebook`),
  });

  useEffect(() => {
    if (data?.assessments[0] && !selectedAssessmentId) {
      setSelectedAssessmentId(data.assessments[0].id);
    }
  }, [data, selectedAssessmentId]);

  useEffect(() => {
    if (!data || !selectedAssessmentId) return;
    const next: Record<string, string> = {};
    for (const s of data.students) {
      const g = s.grades.find(
        (gr) => gr.sourceType === 'ASSESSMENT' && gr.sourceId === selectedAssessmentId,
      );
      next[s.studentId] = g ? String(g.marks) : '';
    }
    setMarksMap(next);
  }, [data, selectedAssessmentId]);

  const createAssessmentMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/grades/courses/${courseId}/assessments`, {
        title,
        type,
        maxMarks: Number(maxMarks),
        heldOn,
      }),
    onSuccess: () => {
      toast.success('Assessment created');
      setTitle('');
      queryClient.invalidateQueries({ queryKey: ['gradebook', courseId] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to create'),
  });

  const saveMarksMutation = useMutation({
    mutationFn: () => {
      const assessment = data?.assessments.find((a) => a.id === selectedAssessmentId);
      const entries = (data?.students ?? [])
        .filter((s) => marksMap[s.studentId] !== undefined && marksMap[s.studentId] !== '')
        .map((s) => {
          const val = Number(marksMap[s.studentId]);
          if (Number.isNaN(val) || val < 0 || (assessment && val > assessment.maxMarks)) {
            throw new Error(`Invalid marks for ${s.studentName}`);
          }
          return { studentId: s.studentId, marks: val };
        });
      return apiClient.put(`/api/grades/assessments/${selectedAssessmentId}/marks`, { entries });
    },
    onSuccess: () => {
      toast.success('Marks saved');
      queryClient.invalidateQueries({ queryKey: ['gradebook', courseId] });
    },
    onError: (err) => toast.error((err as Error).message),
  });

  const releaseMutation = useMutation({
    mutationFn: (released: boolean) =>
      apiClient.post(`/api/grades/courses/${courseId}/release`, {
        sourceType: 'ASSESSMENT',
        sourceId: selectedAssessmentId,
        released,
      }),
    onSuccess: () => {
      toast.success('Release status updated');
      queryClient.invalidateQueries({ queryKey: ['gradebook', courseId] });
    },
  });

  const finalizeMutation = useMutation({
    mutationFn: () => apiClient.post(`/api/grades/courses/${courseId}/finalize`),
    onSuccess: () => {
      toast.success('Course results finalized');
      queryClient.invalidateQueries({ queryKey: ['gradebook', courseId] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Finalize failed'),
  });

  if (isLoading) {
    return <div className="h-48 rounded-[24px] bg-[var(--surface-soft)] animate-pulse" />;
  }

  const activeAssessment = data?.assessments.find((a) => a.id === selectedAssessmentId);

  return (
    <div className="space-y-6">
      <Card className="space-y-4">
        <h3 className="text-[18px] font-[540]">Add Assessment</h3>
        <div className="grid gap-3 sm:grid-cols-4">
          <Input
            placeholder="Title (e.g. Midterm)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Select
            value={type}
            onChange={(e) => setType(e.target.value as 'INTERNAL' | 'MIDTERM' | 'FINAL')}
          >
            <option value="INTERNAL">Internal</option>
            <option value="MIDTERM">Midterm</option>
            <option value="FINAL">Final</option>
          </Select>
          <Input
            type="number"
            placeholder="Max Marks"
            value={maxMarks}
            onChange={(e) => setMaxMarks(e.target.value)}
          />
          <Input type="date" value={heldOn} onChange={(e) => setHeldOn(e.target.value)} />
        </div>
        <Button
          variant="secondary"
          onClick={() => createAssessmentMutation.mutate()}
          disabled={!title.trim() || createAssessmentMutation.isPending}
        >
          Create assessment
        </Button>
      </Card>

      <Card className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-[240px]">
            <label className="font-eyebrow block mb-2">Active Assessment</label>
            <Select
              value={selectedAssessmentId}
              onChange={(e) => setSelectedAssessmentId(e.target.value)}
            >
              {data?.assessments.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.title} ({a.type} · max {a.maxMarks})
                </option>
              ))}
            </Select>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={() => releaseMutation.mutate(true)}
              disabled={!selectedAssessmentId}
            >
              Release marks
            </Button>
            <Button
              onClick={() => saveMarksMutation.mutate()}
              disabled={!selectedAssessmentId || saveMarksMutation.isPending}
            >
              Save marks
            </Button>
            <Button
              variant="secondary"
              onClick={() => finalizeMutation.mutate()}
              disabled={finalizeMutation.isPending}
            >
              Finalize results
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-left text-[14px]">
            <thead>
              <tr className="border-b border-[var(--hairline)]">
                <th className="font-eyebrow py-3 pr-4">Student</th>
                <th className="font-eyebrow py-3 pr-4">Roll No.</th>
                <th className="font-eyebrow py-3 pr-4">
                  Marks {activeAssessment ? `(/ ${activeAssessment.maxMarks})` : ''}
                </th>
                <th className="font-eyebrow py-3">Final Result</th>
              </tr>
            </thead>
            <tbody>
              {data?.students.map((s) => (
                <tr key={s.studentId} className="border-b border-[var(--hairline-soft)]">
                  <td className="py-3 pr-4 font-[480]">{s.studentName}</td>
                  <td className="py-3 pr-4">{s.rollNumber ?? '—'}</td>
                  <td className="py-3 pr-4">
                    <Input
                      type="number"
                      min={0}
                      max={activeAssessment?.maxMarks ?? 100}
                      className="w-28"
                      value={marksMap[s.studentId] ?? ''}
                      onChange={(e) =>
                        setMarksMap((m) => ({ ...m, [s.studentId]: e.target.value }))
                      }
                    />
                  </td>
                  <td className="py-3">
                    {s.result ? (
                      <div className="flex items-center gap-2">
                        <span>{s.result.totalPercent.toFixed(1)}%</span>
                        <StatusBadge status="ACTIVE" label={s.result.letter} />
                      </div>
                    ) : (
                      <span className="opacity-60">Not finalized</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
