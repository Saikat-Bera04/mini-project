'use client';

import type { QuestionPublicDto, QuizAttemptDto } from '@portal/shared';
import { useMutation } from '@tanstack/react-query';
import { Clock } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { StatusBadge } from '@/components/app/AppPrimitives';
import { Button, Card } from '@/components/ui/primitives';
import { apiClient, ApiError } from '@/lib/api/ApiClient';
import { cn } from '@/lib/utils';

interface AttemptPayload {
  attempt: QuizAttemptDto;
  questions: QuestionPublicDto[];
}

export function QuizRunner({
  quizId,
  initial,
  onCompleted,
}: {
  quizId: string;
  initial: AttemptPayload;
  onCompleted: () => void;
}) {
  const storageKey = `quiz-answers:${quizId}`;
  const [answers, setAnswers] = useState<Record<string, number>>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem(storageKey);
      if (saved) {
        try {
          return JSON.parse(saved) as Record<string, number>;
        } catch {
          // ignore
        }
      }
    }
    return initial.attempt.answers ?? {};
  });
  const [secondsLeft, setSecondsLeft] = useState<number>(
    initial.attempt.remainingSeconds ?? 0,
  );
  const autoSubmittedRef = useRef(false);

  const submitMutation = useMutation({
    mutationFn: () =>
      apiClient.post<QuizAttemptDto>(`/api/quizzes/${quizId}/submit`, { answers }),
    onSuccess: (res) => {
      localStorage.removeItem(storageKey);
      toast.success(`Quiz submitted! Score: ${res.score ?? 0}`);
      onCompleted();
    },
    onError: (err) => {
      toast.error(err instanceof ApiError ? err.message : 'Failed to submit quiz');
    },
  });

  // Persist locally
  useEffect(() => {
    localStorage.setItem(storageKey, JSON.stringify(answers));
  }, [answers, storageKey]);

  // Warn before leaving while IN_PROGRESS
  useEffect(() => {
    if (initial.attempt.status !== 'IN_PROGRESS') return;
    const handler = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', handler);
    return () => window.removeEventListener('beforeunload', handler);
  }, [initial.attempt.status]);

  // Countdown + auto-submit at 0
  useEffect(() => {
    if (initial.attempt.status !== 'IN_PROGRESS') return;
    const interval = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          if (!autoSubmittedRef.current) {
            autoSubmittedRef.current = true;
            submitMutation.mutate();
          }
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [initial.attempt.status, submitMutation]);

  // Re-sync with server every 30s
  useEffect(() => {
    if (initial.attempt.status !== 'IN_PROGRESS') return;
    const sync = setInterval(async () => {
      try {
        await apiClient.patch(`/api/quizzes/${quizId}/attempt`, { answers });
        const fresh = await apiClient.get<AttemptPayload>(`/api/quizzes/${quizId}/attempt`);
        if (fresh.attempt.remainingSeconds !== undefined) {
          setSecondsLeft(fresh.attempt.remainingSeconds);
        }
      } catch {
        // ignore transient sync error
      }
    }, 30_000);
    return () => clearInterval(sync);
  }, [quizId, answers, initial.attempt.status]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="space-y-6">
      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Clock className="h-5 w-5" aria-hidden="true" />
          <span className="text-[20px] font-[540]" aria-live="polite">
            {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')} remaining
          </span>
        </div>
        <StatusBadge status={initial.attempt.status} />
      </Card>

      <div className="space-y-4">
        {initial.questions.map((q, idx) => (
          <Card key={q.id} className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <p className="text-[17px] font-[480]">
                {idx + 1}. {q.text}
              </p>
              <span className="font-eyebrow shrink-0">{q.marks} pts</span>
            </div>
            <div className="grid gap-2">
              {q.options.map((opt, optIdx) => {
                const selected = answers[q.id] === optIdx;
                return (
                  <button
                    key={optIdx}
                    type="button"
                    disabled={initial.attempt.status !== 'IN_PROGRESS'}
                    onClick={() => setAnswers((a) => ({ ...a, [q.id]: optIdx }))}
                    className={cn(
                      'w-full rounded-[12px] border px-4 py-3 text-left text-[15px] transition-colors cursor-pointer',
                      selected
                        ? 'border-black bg-black text-white dark:border-white dark:bg-white dark:text-black'
                        : 'border-[var(--hairline)] bg-[var(--canvas)] hover:bg-[var(--surface-soft)]',
                    )}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </Card>
        ))}
      </div>

      {initial.attempt.status === 'IN_PROGRESS' && (
        <div className="flex justify-end">
          <Button onClick={() => submitMutation.mutate()} disabled={submitMutation.isPending}>
            {submitMutation.isPending ? 'Submitting…' : 'Submit quiz'}
          </Button>
        </div>
      )}
    </div>
  );
}
