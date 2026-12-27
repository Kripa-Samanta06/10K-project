export type QuestionType = 'mcq_single' | 'mcq_multi' | 'numeric';

export interface ScoringQuestion {
  id: string;
  type: QuestionType;
  marks: number;
  negative_marks: number;
  subject?: string;
}

export interface ScoringKey {
  question_id: string;
  correct_option_ids: string[] | null;
  numeric_value: number | null;
  numeric_tolerance: number;
}

export interface StudentAnswerInput {
  question_id: string;
  selected_option_ids: string[] | null;
  numeric_response: number | null;
}

export interface GradedQuestionResult {
  question_id: string;
  attempted: boolean;
  is_correct: boolean;
  marks_awarded: number;
}

export interface AttemptScoreSummary {
  total_score: number;
  max_score: number;
  correct_count: number;
  incorrect_count: number;
  unattempted_count: number;
  results: GradedQuestionResult[];
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function setsEqual(a: string[], b: string[]): boolean {
  const sa = new Set(a.map((v) => v.trim()));
  const sb = new Set(b.map((v) => v.trim()));
  if (sa.size !== sb.size) return false;
  for (const item of sa) {
    if (!sb.has(item)) return false;
  }
  return true;
}

export function gradeTestAttempt(
  questions: ScoringQuestion[],
  answerKeys: ScoringKey[],
  studentAnswers: StudentAnswerInput[]
): AttemptScoreSummary {
  const keyMap = new Map(answerKeys.map((k) => [k.question_id, k]));
  const answerMap = new Map(studentAnswers.map((a) => [a.question_id, a]));

  let totalScore = 0;
  let maxScore = 0;
  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  const results: GradedQuestionResult[] = [];

  for (const q of questions) {
    maxScore += Number(q.marks);
    const key = keyMap.get(q.id);
    const ans = answerMap.get(q.id);

    if (!key) {
      unattemptedCount += 1;
      results.push({ question_id: q.id, attempted: false, is_correct: false, marks_awarded: 0 });
      continue;
    }

    if (q.type === 'mcq_single' || q.type === 'mcq_multi') {
      const selected = ans?.selected_option_ids?.filter(Boolean) ?? [];
      if (selected.length === 0) {
        unattemptedCount += 1;
        results.push({ question_id: q.id, attempted: false, is_correct: false, marks_awarded: 0 });
        continue;
      }

      const expected = key.correct_option_ids ?? [];
      const correct = setsEqual(selected, expected);
      const marks = correct ? Number(q.marks) : -Number(q.negative_marks || 0);
      totalScore += marks;
      if (correct) correctCount += 1;
      else incorrectCount += 1;
      results.push({ question_id: q.id, attempted: true, is_correct: correct, marks_awarded: round2(marks) });
      continue;
    }

    // Numeric question
    if (ans?.numeric_response === null || ans?.numeric_response === undefined || Number.isNaN(ans.numeric_response)) {
      unattemptedCount += 1;
      results.push({ question_id: q.id, attempted: false, is_correct: false, marks_awarded: 0 });
      continue;
    }

    if (key.numeric_value === null || key.numeric_value === undefined) {
      unattemptedCount += 1;
      results.push({ question_id: q.id, attempted: false, is_correct: false, marks_awarded: 0 });
      continue;
    }

    const diff = Math.abs(Number(ans.numeric_response) - Number(key.numeric_value));
    const tolerance = Math.max(0, Number(key.numeric_tolerance || 0));
    const correct = diff <= tolerance + 1e-9;
    const marks = correct ? Number(q.marks) : -Number(q.negative_marks || 0);
    totalScore += marks;
    if (correct) correctCount += 1;
    else incorrectCount += 1;
    results.push({ question_id: q.id, attempted: true, is_correct: correct, marks_awarded: round2(marks) });
  }

  return {
    total_score: round2(totalScore),
    max_score: round2(maxScore),
    correct_count: correctCount,
    incorrect_count: incorrectCount,
    unattempted_count: unattemptedCount,
    results
  };
}
