'use client';

import type { AssignmentDto, CourseDto, MaterialDto, QuizDto, SubmissionDto } from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useParams, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { ColorBlock, StatusBadge } from '@/components/app/AppPrimitives';
import { FileDropzone } from '@/components/app/FileDropzone';
import { Button, Card, Input, Select, Textarea } from '@/components/ui/primitives';
import { AttendanceGrid } from '@/features/attendance/AttendanceGrid';
import { GradebookGrid } from '@/features/grades/GradebookGrid';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

type Tab = 'materials' | 'assignments' | 'quizzes' | 'attendance' | 'gradebook' | 'students';

interface MatrixRow {
  studentId: string;
  studentName: string;
  rollNumber: string | null;
  status: string;
  submission: SubmissionDto | null;
}

export default function InstructorCourseDetailPage() {
  const { id: courseId } = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const initialTab = (searchParams.get('tab') as Tab) || 'materials';
  const [tab, setTab] = useState<Tab>(initialTab);
  const queryClient = useQueryClient();

  // Material state
  const [matTitle, setMatTitle] = useState('');
  const [matUrl, setMatUrl] = useState('');
  const [matFile, setMatFile] = useState<File | null>(null);

  // Assignment state
  const [asgnTitle, setAsgnTitle] = useState('');
  const [asgnDue, setAsgnDue] = useState('');
  const [asgnMax, setAsgnMax] = useState('20');
  const [asgnPolicy, setAsgnPolicy] = useState<'BLOCK' | 'ALLOW_FLAGGED'>('ALLOW_FLAGGED');
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);
  const [gradeInputs, setGradeInputs] = useState<Record<string, string>>({});

  // Quiz state
  const [quizTitle, setQuizTitle] = useState('');
  const [qText, setQText] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');

  const { data: course } = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => apiClient.get<CourseDto>(`/api/courses/${courseId}`),
  });

  const { data: materials = [] } = useQuery({
    queryKey: ['materials', courseId],
    queryFn: () => apiClient.get<MaterialDto[]>(`/api/materials/courses/${courseId}`),
    enabled: tab === 'materials',
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['assignments', courseId],
    queryFn: () => apiClient.get<AssignmentDto[]>(`/api/assignments/courses/${courseId}`),
    enabled: tab === 'assignments',
  });

  const { data: matrix = [] } = useQuery({
    queryKey: ['submissions-matrix', activeAssignmentId],
    queryFn: () =>
      apiClient.get<MatrixRow[]>(`/api/submissions/assignments/${activeAssignmentId}/matrix`),
    enabled: Boolean(activeAssignmentId),
  });

  const { data: quizzes = [] } = useQuery({
    queryKey: ['quizzes', courseId],
    queryFn: () => apiClient.get<QuizDto[]>(`/api/quizzes/courses/${courseId}`),
    enabled: tab === 'quizzes',
  });

  const { data: students = [] } = useQuery({
    queryKey: ['course-students', courseId],
    queryFn: () =>
      apiClient.get<Array<{ id: string; name: string; email: string; rollNumber: string | null }>>(
        `/api/courses/${courseId}/students`,
      ),
    enabled: tab === 'students',
  });

  const uploadMatMutation = useMutation({
    mutationFn: async () => {
      if (matFile) {
        const form = new FormData();
        form.append('title', matTitle);
        form.append('file', matFile);
        return apiClient.post(`/api/materials/courses/${courseId}/file`, form);
      }
      return apiClient.post(`/api/materials/courses/${courseId}/link`, {
        title: matTitle,
        kind: 'LINK',
        url: matUrl,
      });
    },
    onSuccess: () => {
      toast.success('Material published');
      setMatTitle('');
      setMatUrl('');
      setMatFile(null);
      queryClient.invalidateQueries({ queryKey: ['materials', courseId] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Upload failed'),
  });

  const createAsgnMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/assignments/courses/${courseId}`, {
        title: asgnTitle,
        dueAt: new Date(asgnDue).toISOString(),
        maxMarks: Number(asgnMax),
        latePolicy: asgnPolicy,
        published: true,
      }),
    onSuccess: () => {
      toast.success('Assignment created');
      setAsgnTitle('');
      queryClient.invalidateQueries({ queryKey: ['assignments', courseId] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Creation failed'),
  });

  const gradeSubmissionMutation = useMutation({
    mutationFn: ({ subId, marks }: { subId: string; marks: number }) =>
      apiClient.patch(`/api/submissions/${subId}/grade`, { marks }),
    onSuccess: () => {
      toast.success('Submission graded');
      queryClient.invalidateQueries({ queryKey: ['submissions-matrix', activeAssignmentId] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Grading failed'),
  });

  const createQuizMutation = useMutation({
    mutationFn: () => {
      const now = new Date();
      const closes = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
      return apiClient.post(`/api/quizzes/courses/${courseId}`, {
        title: quizTitle,
        timeLimitMinutes: 15,
        opensAt: now.toISOString(),
        closesAt: closes.toISOString(),
        published: true,
        shuffleQuestions: false,
        questions: [
          {
            text: qText,
            options: [qOptA, qOptB],
            correctIndex: 0,
            marks: 5,
            order: 1,
          },
        ],
      });
    },
    onSuccess: () => {
      toast.success('Quiz published');
      setQuizTitle('');
      setQText('');
      setQOptA('');
      setQOptB('');
      queryClient.invalidateQueries({ queryKey: ['quizzes', courseId] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : 'Failed to create quiz'),
  });

  return (
    <div className="space-y-8">
      <ColorBlock color={(course?.colorBlock as 'lilac') ?? 'lilac'}>
        <p className="font-eyebrow mb-2">{course?.code}</p>
        <h1 className="display-page">{course?.name ?? 'Course Workspace'}</h1>
      </ColorBlock>

      <div className="flex flex-wrap gap-2">
        {(['materials', 'assignments', 'quizzes', 'attendance', 'gradebook', 'students'] as const).map(
          (t) => (
            <Button
              key={t}
              size="sm"
              variant={tab === t ? 'primary' : 'secondary'}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </Button>
          ),
        )}
      </div>

      {tab === 'materials' && (
        <div className="space-y-6">
          <Card className="space-y-4">
            <h3 className="text-[18px] font-[540]">Add Material</h3>
            <Input
              placeholder="Material title"
              value={matTitle}
              onChange={(e) => setMatTitle(e.target.value)}
            />
            <Input
              placeholder="External URL (if adding a link)"
              value={matUrl}
              onChange={(e) => setMatUrl(e.target.value)}
            />
            <FileDropzone
              accept=".pdf,.ppt,.pptx,.doc,.docx,.zip"
              maxMb={25}
              file={matFile}
              onFileSelect={setMatFile}
              label="Or drop a PDF, PPTX, DOCX, or ZIP file"
            />
            <Button
              onClick={() => uploadMatMutation.mutate()}
              disabled={!matTitle.trim() || (!matFile && !matUrl.trim()) || uploadMatMutation.isPending}
            >
              Publish material
            </Button>
          </Card>

          <div className="space-y-3">
            {materials.map((m) => (
              <Card key={m.id} className="flex items-center justify-between">
                <div>
                  <p className="font-eyebrow">{m.kind}</p>
                  <p className="text-[16px] font-[480]">{m.title}</p>
                </div>
                <span className="text-[13px] opacity-70">{m.fileName ?? m.url}</span>
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'assignments' && (
        <div className="space-y-6">
          <Card className="space-y-4">
            <h3 className="text-[18px] font-[540]">Create Assignment</h3>
            <div className="grid gap-3 sm:grid-cols-4">
              <Input
                placeholder="Title"
                value={asgnTitle}
                onChange={(e) => setAsgnTitle(e.target.value)}
              />
              <Input
                type="datetime-local"
                value={asgnDue}
                onChange={(e) => setAsgnDue(e.target.value)}
              />
              <Input
                type="number"
                placeholder="Max Marks"
                value={asgnMax}
                onChange={(e) => setAsgnMax(e.target.value)}
              />
              <Select
                value={asgnPolicy}
                onChange={(e) => setAsgnPolicy(e.target.value as 'BLOCK' | 'ALLOW_FLAGGED')}
              >
                <option value="ALLOW_FLAGGED">Allow late (flagged)</option>
                <option value="BLOCK">Block late</option>
              </Select>
            </div>
            <Button
              onClick={() => createAsgnMutation.mutate()}
              disabled={!asgnTitle.trim() || !asgnDue || createAsgnMutation.isPending}
            >
              Create assignment
            </Button>
          </Card>

          <div className="space-y-3">
            {assignments.map((a) => (
              <Card key={a.id} className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h4 className="text-[18px] font-[540]">{a.title}</h4>
                    <p className="text-[13px] opacity-75">
                      Due {new Date(a.dueAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} ·{' '}
                      {a.maxMarks} marks
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setActiveAssignmentId(activeAssignmentId === a.id ? null : a.id)
                    }
                  >
                    {activeAssignmentId === a.id ? 'Hide submissions' : 'View submissions'}
                  </Button>
                </div>

                {activeAssignmentId === a.id && (
                  <div className="divide-y divide-[var(--hairline-soft)] pt-3 border-t border-[var(--hairline-soft)]">
                    {matrix.map((row) => (
                      <div
                        key={row.studentId}
                        className="flex flex-wrap items-center justify-between gap-3 py-3"
                      >
                        <div>
                          <p className="font-[480]">{row.studentName}</p>
                          <p className="font-eyebrow opacity-70">{row.rollNumber ?? '—'}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <StatusBadge status={row.status} />
                          {row.submission && (
                            <>
                              <a
                                href={`/api/files/${row.submission.fileKey}`}
                                target="_blank"
                                rel="noreferrer"
                                className="text-[13px] underline"
                              >
                                File
                              </a>
                              <Input
                                type="number"
                                className="w-24"
                                placeholder={String(row.submission.marks ?? '')}
                                value={gradeInputs[row.submission.id] ?? ''}
                                onChange={(e) =>
                                  setGradeInputs((g) => ({
                                    ...g,
                                    [row.submission!.id]: e.target.value,
                                  }))
                                }
                              />
                              <Button
                                size="sm"
                                onClick={() =>
                                  gradeSubmissionMutation.mutate({
                                    subId: row.submission!.id,
                                    marks: Number(
                                      gradeInputs[row.submission!.id] ?? row.submission!.marks ?? 0,
                                    ),
                                  })
                                }
                              >
                                Save
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'quizzes' && (
        <div className="space-y-6">
          <Card className="space-y-4">
            <h3 className="text-[18px] font-[540]">Quick Publish Quiz</h3>
            <Input
              placeholder="Quiz title"
              value={quizTitle}
              onChange={(e) => setQuizTitle(e.target.value)}
            />
            <Textarea
              placeholder="Question 1 prompt"
              value={qText}
              onChange={(e) => setQText(e.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                placeholder="Option A (Correct)"
                value={qOptA}
                onChange={(e) => setQOptA(e.target.value)}
              />
              <Input
                placeholder="Option B"
                value={qOptB}
                onChange={(e) => setQOptB(e.target.value)}
              />
            </div>
            <Button
              onClick={() => createQuizMutation.mutate()}
              disabled={!quizTitle.trim() || !qText.trim() || createQuizMutation.isPending}
            >
              Publish quiz
            </Button>
          </Card>

          <div className="space-y-3">
            {quizzes.map((q) => (
              <Card key={q.id} className="flex items-center justify-between">
                <div>
                  <h4 className="text-[18px] font-[540]">{q.title}</h4>
                  <p className="text-[13px] opacity-75">
                    {q.questionCount ?? 0} questions · {q.timeLimitMinutes} mins · {q.totalMarks}{' '}
                    marks
                  </p>
                </div>
                <StatusBadge status={q.published ? 'ACTIVE' : 'PENDING'} />
              </Card>
            ))}
          </div>
        </div>
      )}

      {tab === 'attendance' && <AttendanceGrid courseId={courseId} />}
      {tab === 'gradebook' && <GradebookGrid courseId={courseId} />}

      {tab === 'students' && (
        <Card className="divide-y divide-[var(--hairline-soft)]">
          {students.map((s) => (
            <div key={s.id} className="flex items-center justify-between py-3">
              <div>
                <p className="font-[480]">{s.name}</p>
                <p className="text-[13px] opacity-75">{s.email}</p>
              </div>
              <span className="font-eyebrow">{s.rollNumber ?? '—'}</span>
            </div>
          ))}
        </Card>
      )}
    </div>
  );
}
