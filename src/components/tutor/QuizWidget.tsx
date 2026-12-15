'use client';

import React, { useState } from 'react';
import { Award, CheckCircle2, RotateCcw, XCircle } from 'lucide-react';
import type { QuizQuestion } from '@/types';
import { cn } from '@/lib/utils';

export function QuizWidget({
  questions,
  onComplete,
}: {
  questions: QuizQuestion[];
  onComplete?: (score: number, total: number) => void;
}) {
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [reported, setReported] = useState(false);

  if (questions.length === 0) return null;

  const answeredCount = Object.keys(answers).length;
  const allAnswered = answeredCount === questions.length;
  const score = questions.reduce(
    (sum, q) => sum + (answers[q.id] === q.correctIndex ? 1 : 0),
    0
  );

  function selectOption(qId: string, optIdx: number) {
    if (answers[qId] !== undefined) return;
    const next = { ...answers, [qId]: optIdx };
    setAnswers(next);
    if (!reported && Object.keys(next).length === questions.length) {
      setReported(true);
      const finalScore = questions.reduce(
        (sum, q) => sum + (next[q.id] === q.correctIndex ? 1 : 0),
        0
      );
      onComplete?.(finalScore, questions.length);
    }
  }

  function reset() {
    setAnswers({});
    setReported(false);
  }

  return (
    <div className="space-y-4 rounded-2xl border border-paper-border bg-paper-linen/45 p-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-forest">
          Interactive Check · {answeredCount}/{questions.length} answered
        </span>
        {answeredCount > 0 && (
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-ink"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Retry
          </button>
        )}
      </div>

      <div className="space-y-3.5">
        {questions.map((q, qi) => {
          const picked = answers[q.id];
          const isAnswered = picked !== undefined;
          return (
            <div key={q.id} className="rounded-xl border border-paper-border bg-white p-3.5">
              <p className="text-sm font-semibold leading-snug text-ink">
                <span className="mr-1.5 font-mono text-xs text-forest">Q{qi + 1}.</span>
                {q.question}
              </p>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {q.options.map((opt, oi) => {
                  const isCorrect = oi === q.correctIndex;
                  const isPicked = picked === oi;
                  return (
                    <button
                      key={oi}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => selectOption(q.id, oi)}
                      className={cn(
                        'flex items-start gap-2 rounded-xl border px-3 py-2 text-left text-xs leading-snug transition',
                        !isAnswered &&
                          'border-paper-border bg-paper hover:border-forest-border hover:bg-forest-tint/60',
                        isAnswered &&
                          isCorrect &&
                          'border-emerald-600 bg-emerald-50 font-medium text-emerald-950',
                        isAnswered &&
                          isPicked &&
                          !isCorrect &&
                          'border-red-400 bg-red-50 text-red-900',
                        isAnswered && !isCorrect && !isPicked && 'border-paper-border bg-paper/50 text-ink-muted opacity-70'
                      )}
                    >
                      <span className="mt-0.5 shrink-0 font-mono text-[11px] font-semibold">
                        {isAnswered && isCorrect ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        ) : isAnswered && isPicked && !isCorrect ? (
                          <XCircle className="h-3.5 w-3.5 text-red-500" />
                        ) : (
                          `${String.fromCharCode(65 + oi)}.`
                        )}
                      </span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>
              {isAnswered && (
                <p className="mt-2.5 rounded-lg bg-paper-linen/80 px-3 py-2 text-xs leading-relaxed text-ink-secondary">
                  <span className="font-semibold text-ink">
                    {picked === q.correctIndex ? 'Correct — ' : 'Not quite — '}
                  </span>
                  {q.explanation}
                </p>
              )}
            </div>
          );
        })}
      </div>

      {allAnswered && (
        <div className="flex items-center justify-between rounded-xl border border-forest-border bg-forest-tint px-4 py-3">
          <div className="flex items-center gap-2.5">
            <Award className="h-5 w-5 text-forest" />
            <div>
              <p className="text-sm font-semibold text-forest">
                You scored {score} / {questions.length}
              </p>
              <p className="text-xs text-ink-secondary">
                {score === questions.length
                  ? 'Spotless! You nailed every concept in this passage.'
                  : score >= Math.ceil(questions.length / 2)
                    ? 'Solid progress — review the highlighted rationale above.'
                    : 'Great practice! Try flipping to Story Mode or Flashcards, then retry.'}
              </p>
            </div>
          </div>
          <span className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-bold text-forest">
            {Math.round((score / questions.length) * 100)}%
          </span>
        </div>
      )}
    </div>
  );
}
