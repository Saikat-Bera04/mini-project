'use client';

import type {
  AssignmentDto,
  CourseDto,
  MaterialDto,
  QuestionPublicDto,
  QuizAttemptDto,
  QuizDto,
  SubmissionDto,
} from '@portal/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, ExternalLink } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { ColorBlock, StatusBadge } from '@/components/app/AppPrimitives';
import { FileDropzone } from '@/components/app/FileDropzone';
import { Button, Card } from '@/components/ui/primitives';
import { QuizRunner } from '@/features/quizzes/QuizRunner';
import { apiClient, ApiError } from '@/lib/api/ApiClient';

export default function StudentCourseDetailPage() {
  const { id: courseId } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'materials' | 'assignments' | 'quizzes'>('materials');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [submissionFile, setSubmissionFile] = useState<File | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [attemptPayload, setAttemptPayload] = useState<{
    attempt: QuizAttemptDto;
    questions: QuestionPublicDto[];
  } | null>(null);

  const { data: course } = useQuery({
    queryKey: ['course', courseId],
    queryFn: () => apiClient.get<CourseDto>(`/api/courses/${courseId}`),
  });

  const { data: materials = [] } = useQuery({
    queryKey: ['materials', courseId],
    queryFn: () => apiClient.get<MaterialDto[]>(`/api/materials/courses/${courseId}`),
  });

  const { data: assignments = [] } = useQuery({
    queryKey: ['assignments', courseId],
    queryFn: () => apiClient.get<AssignmentDto[]>(`/api/assignments/courses/${courseId}`),
  });

  const { data: quizzes = [] } = useQuery({
    queryKey: ['quizzes', courseId],
    queryFn: () => apiClient.get<QuizDto[]>(`/api/quizzes/courses/${courseId}`),
  });

  const submitAssignmentMutation = useMutation({
    mutationFn: async (assignmentId: string) => {
      if (!submissionFile) throw new Error('Select a file first');
      const form = new FormData();
      form.append('file', submissionFile);
      return apiClient.post<SubmissionDto>(`/api/submissions/assignments/${assignmentId}`, form);
    },
    onSuccess: () => {
      toast.success('Assignment submitted');
      setSubmissionFile(null);
      setSelectedAssignmentId(null);
      queryClient.invalidateQueries({ queryKey: ['assignments', courseId] });
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : (err as Error).message),
  });

  const startQuiz = async (quiz: QuizDto) => {
    try {
      if (quiz.myAttempt) {
        const res = await apiClient.get<{
          attempt: QuizAttemptDto;
          questions: QuestionPublicDto[];
        }>(`/api/quizzes/${quiz.id}/attempt`);
        setAttemptPayload(res);
      } else {
        const res = await apiClient.post<{
          attempt: QuizAttemptDto;
          questions: QuestionPublicDto[];
        }>(`/api/quizzes/${quiz.id}/start`);
        setAttemptPayload(res);
      }
      setActiveQuizId(quiz.id);
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not open quiz');
    }
  };

  return (
    <div className="space-y-8">
      <ColorBlock color={(course?.colorBlock as 'lime') ?? 'lilac'}>
        <p className="font-eyebrow mb-2">
          {course?.code} · {course?.credits ?? 0} Credits
        </p>
        <h1 className="display-page">{course?.name ?? 'Course'}</h1>
        <p className="mt-2 text-[16px] font-[330]">
          Instructor: {course?.instructorName ?? '—'}
        </p>
      </ColorBlock>

      <div className="flex flex-wrap gap-2">
        {(['materials', 'assignments', 'quizzes'] as const).map((t) => (
          <Button
            key={t}
            variant={tab === t ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => {
              setTab(t);
              setActiveQuizId(null);
            }}
          >
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </Button>
        ))}
      </div>

      {tab === 'materials' && (
        <div className="space-y-3">
          {materials.map((m) => (
            <Card key={m.id} className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="font-eyebrow">{m.kind}</p>
                <h3 className="text-[18px] font-[540]">{m.title}</h3>
                {m.description && <p className="text-[14px] opacity-75">{m.description}</p>}
              </div>
              {m.kind === 'FILE' && m.fileKey ? (
                <a href={`/api/files/${m.fileKey}`} target="_blank" rel="noreferrer">
                  <Button variant="secondary" size="sm">
                    <Download className="h-4 w-4" />
                    Download
                  </Button>
                </a>
              ) : m.url ? (
                <a href={m.url} target="_blank" rel="noreferrer">
                  <Button variant="secondary" size="sm">
                    <ExternalLink className="h-4 w-4" />
                    Open link
                  </Button>
                </a>
              ) : null}
            </Card>
          ))}
        </div>
      )}

      {tab === 'assignments' && (
        <div className="space-y-4">
          {assignments.map((a) => (
            <Card key={a.id} className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-[20px] font-[540]">{a.title}</h3>
                  {a.description && <p className="mt-1 text-[15px]">{a.description}</p>}
                  <p className="font-eyebrow mt-2 opacity-75">
                    Due {new Date(a.dueAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} ·
                    Max {a.maxMarks} marks
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    setSelectedAssignmentId(selectedAssignmentId === a.id ? null : a.id)
                  }
                >
                  {selectedAssignmentId === a.id ? 'Close' : 'Submit work'}
                </Button>
              </div>

              {selectedAssignmentId === a.id && (
                <div className="space-y-3 pt-2 border-t border-[var(--hairline-soft)]">
                  <FileDropzone
                    accept=".pdf,.docx,.zip"
                    maxMb={10}
                    file={submissionFile}
                    onFileSelect={setSubmissionFile}
                    label="Drop PDF, DOCX, or ZIP submission"
                  />
                  <Button
                    onClick={() => submitAssignmentMutation.mutate(a.id)}
                    disabled={!submissionFile || submitAssignmentMutation.isPending}
                  >
                    {submitAssignmentMutation.isPending ? 'Uploading…' : 'Upload submission'}
                  </Button>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      {tab === 'quizzes' && (
        <div className="space-y-4">
          {activeQuizId && attemptPayload ? (
            <QuizRunner
              quizId={activeQuizId}
              initial={attemptPayload}
              onCompleted={() => {
                setActiveQuizId(null);
                setAttemptPayload(null);
                queryClient.invalidateQueries({ queryKey: ['quizzes', courseId] });
              }}
            />
          ) : (
            quizzes.map((q) => (
              <Card key={q.id} className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-[20px] font-[540]">{q.title}</h3>
                  <p className="text-[14px] opacity-75">
                    {q.questionCount ?? 0} questions · {q.timeLimitMinutes} mins · {q.totalMarks}{' '}
                    marks
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  {q.myAttempt && <StatusBadge status={q.myAttempt.status} />}
                  {q.myAttempt?.score !== null && q.myAttempt?.score !== undefined ? (
                    <span className="font-medium">
                      Score: {q.myAttempt.score} / {q.totalMarks}
                    </span>
                  ) : (
                    <Button size="sm" onClick={() => startQuiz(q)}>
                      {q.myAttempt ? 'Resume quiz' : 'Start quiz'}
                    </Button>
                  )}
                </div>
              </Card>
            ))
          )}
        </div>
      )}
    </div>
  );
}
