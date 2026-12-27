'use client';

import { useEffect, useState } from 'react';
import { useLocale } from 'next-intl';
import type { AppLocale } from '@/i18n/routing';
import { pickLocalizedText } from '@/lib/i18n-text';

interface QuestionItem {
  id: string;
  sort_order: number;
  type: 'mcq_single' | 'mcq_multi' | 'numeric';
  prompt: { en?: string; hi?: string; bn?: string };
  options: Array<{ id: string; label: { en?: string; hi?: string; bn?: string } }> | null;
  marks: number;
  negative_marks: number;
}

interface StartPayload {
  server_now: string;
  test: { id: string; title: { en?: string; hi?: string; bn?: string }; total_marks: number };
  attempt: { id: string; server_deadline_at: string; status: string; score: number | null; max_score: number };
  questions: QuestionItem[];
  saved_answers: Array<{
    question_id: string;
    selected_option_ids: string[] | null;
    numeric_response: number | null;
  }>;
}

export function OnlineTestRunner({ testId }: { testId: string }) {
  const locale = useLocale() as AppLocale;
  const [data, setData] = useState<StartPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [answers, setAnswers] = useState<Record<string, { selected: string[]; numeric: string }>>({});
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);
  const [result, setResult] = useState<{
    score: number;
    max_score: number;
    correct_count?: number;
    incorrect_count?: number;
    unattempted_count?: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/tests/${testId}/start`, { method: 'POST' })
      .then(async (res) => {
        const json = (await res.json()) as StartPayload & { error?: string };
        if (!res.ok) throw new Error(json.error || 'Could not start test.');
        if (!active) return;
        setData(json);

        const initial: Record<string, { selected: string[]; numeric: string }> = {};
        for (const sa of json.saved_answers ?? []) {
          initial[sa.question_id] = {
            selected: sa.selected_option_ids ?? [],
            numeric: sa.numeric_response !== null && sa.numeric_response !== undefined ? String(sa.numeric_response) : ''
          };
        }
        setAnswers(initial);

        if (json.attempt.status !== 'in_progress') {
          setResult({ score: json.attempt.score ?? 0, max_score: json.attempt.max_score });
        } else {
          const offset = new Date(json.server_now).getTime() - Date.now();
          const deadline = new Date(json.attempt.server_deadline_at).getTime();
          setSecondsLeft(Math.max(0, Math.floor((deadline - (Date.now() + offset)) / 1000)));
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load test.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [testId]);

  useEffect(() => {
    if (secondsLeft === null || result) return;
    if (secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => (s !== null && s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [secondsLeft, result]);

  async function autosave(qId: string, selected: string[], numeric: string) {
    if (!data) return;
    setSaveState('saving');
    const numericVal = numeric.trim() === '' ? null : Number(numeric);
    try {
      const res = await fetch(`/api/tests/attempts/${data.attempt.id}/answer`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question_id: qId,
          selected_option_ids: selected.length > 0 ? selected : null,
          numeric_response: numericVal !== null && Number.isFinite(numericVal) ? numericVal : null
        })
      });
      setSaveState(res.ok ? 'saved' : 'error');
    } catch {
      setSaveState('error');
    }
  }

  async function submitTest() {
    if (!data) return;
    setError(null);
    try {
      const res = await fetch(`/api/tests/attempts/${data.attempt.id}/submit`, { method: 'POST' });
      const json = (await res.json()) as {
        score?: number;
        max_score?: number;
        correct_count?: number;
        incorrect_count?: number;
        unattempted_count?: number;
        error?: string;
      };
      if (!res.ok) {
        setError(json.error || 'Submission failed.');
        return;
      }
      setResult({
        score: json.score ?? 0,
        max_score: json.max_score ?? data.test.total_marks,
        correct_count: json.correct_count,
        incorrect_count: json.incorrect_count,
        unattempted_count: json.unattempted_count
      });
    } catch {
      setError('Network error while submitting. Your saved answers are preserved.');
    }
  }

  if (loading) {
    return <p className="text-sm text-ink-muted py-4">Loading test from server...</p>;
  }

  if (error && !data) {
    return (
      <div role="alert" className="border-l-4 border-danger bg-danger-tint p-4 text-sm text-danger">
        {error}
      </div>
    );
  }

  if (!data) return null;

  if (result) {
    return (
      <div className="border-l-4 border-bottle bg-bottle-tint p-5 space-y-2">
        <h2 className="font-heading font-bold text-xl text-bottle">Test submitted</h2>
        <div className="font-heading font-bold text-3xl text-ink tabular-nums">
          {result.score} / {result.max_score}
        </div>
        {result.correct_count !== undefined && (
          <p className="text-sm text-ink-muted tabular-nums">
            Correct: {result.correct_count} · Incorrect: {result.incorrect_count} · Unattempted: {result.unattempted_count}
          </p>
        )}
      </div>
    );
  }

  const mm = secondsLeft !== null ? Math.floor(secondsLeft / 60) : 0;
  const ss = secondsLeft !== null ? secondsLeft % 60 : 0;

  return (
    <div className="space-y-6">
      <div className="sticky top-0 z-10 bg-paper border-b-2 border-ink py-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="font-heading font-bold text-lg text-ink">
            {pickLocalizedText(data.test.title, locale)}
          </div>
          <div className="text-xs text-ink-muted">
            {saveState === 'saving'
              ? 'Saving...'
              : saveState === 'saved'
                ? 'Saved to server'
                : saveState === 'error'
                  ? 'Save retry needed'
                  : 'Autosaves on change'}
          </div>
        </div>
        <div className="bg-marigold text-ink px-3 py-1 font-mono font-bold text-sm tabular-nums">
          {String(mm).padStart(2, '0')}:{String(ss).padStart(2, '0')}
        </div>
      </div>

      {error && (
        <div role="alert" className="border-l-4 border-danger bg-danger-tint p-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="divide-y divide-rule border-b border-rule">
        {data.questions.map((q, idx) => {
          const cur = answers[q.id] ?? { selected: [], numeric: '' };
          return (
            <div key={q.id} className="py-5 space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <div className="font-semibold text-base text-ink">
                  {idx + 1}. {pickLocalizedText(q.prompt, locale)}
                </div>
                <div className="text-xs text-ink-muted shrink-0 tabular-nums">
                  +{q.marks} / -{q.negative_marks}
                </div>
              </div>

              {q.type === 'numeric' ? (
                <input
                  type="number"
                  step="any"
                  value={cur.numeric}
                  onChange={(e) => {
                    const nextVal = e.target.value;
                    setAnswers((prev) => ({ ...prev, [q.id]: { selected: [], numeric: nextVal } }));
                    void autosave(q.id, [], nextVal);
                  }}
                  placeholder="Enter numeric answer"
                  className="border border-ink px-3 py-2 text-base w-full max-w-xs tabular-nums"
                />
              ) : (
                <div className="space-y-2">
                  {(q.options ?? []).map((opt) => {
                    const checked = cur.selected.includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        className={`block border px-3 py-2.5 text-sm cursor-pointer ${
                          checked ? 'border-bottle bg-bottle-tint font-semibold' : 'border-rule bg-paper'
                        }`}
                      >
                        <input
                          type={q.type === 'mcq_multi' ? 'checkbox' : 'radio'}
                          name={`q_${q.id}`}
                          checked={checked}
                          className="mr-2 accent-[#114b36]"
                          onChange={() => {
                            const nextSel =
                              q.type === 'mcq_multi'
                                ? checked
                                  ? cur.selected.filter((id) => id !== opt.id)
                                  : [...cur.selected, opt.id]
                                : [opt.id];
                            setAnswers((prev) => ({ ...prev, [q.id]: { selected: nextSel, numeric: '' } }));
                            void autosave(q.id, nextSel, '');
                          }}
                        />
                        {pickLocalizedText(opt.label, locale)}
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={submitTest}
        className="bg-bottle text-white font-semibold px-6 py-3 hover:bg-bottle-dark cursor-pointer"
      >
        Submit test
      </button>
    </div>
  );
}
