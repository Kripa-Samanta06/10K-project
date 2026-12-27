import { NextResponse } from 'next/server';
import { getStudentForProfile, requireActiveRole } from '@/lib/portal-auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import {
  gradeTestAttempt,
  type ScoringKey,
  type ScoringQuestion,
  type StudentAnswerInput
} from '@/lib/test-scoring';

export async function POST(
  _request: Request,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await params;
  const auth = await requireActiveRole(['student', 'admin']);
  if (!auth.ok) {
    const status = auth.reason === 'unconfigured' ? 503 : auth.reason === 'unauthenticated' ? 401 : 403;
    return NextResponse.json({ error: `Access denied (${auth.reason})` }, { status });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Database unconfigured' }, { status: 503 });

  const { data: attempt } = await admin
    .from('test_attempts')
    .select('id, test_id, student_id, status, server_deadline_at, score, max_score')
    .eq('id', attemptId)
    .maybeSingle<{
      id: string;
      test_id: string;
      student_id: string;
      status: string;
      server_deadline_at: string;
      score: number | null;
      max_score: number;
    }>();

  if (!attempt) return NextResponse.json({ error: 'Attempt not found.' }, { status: 404 });

  if (auth.profile.role === 'student') {
    const student = await getStudentForProfile(auth.userId);
    if (!student || student.id !== attempt.student_id) {
      return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
    }
  }

  if (attempt.status !== 'in_progress') {
    return NextResponse.json({
      ok: true,
      already_submitted: true,
      score: attempt.score,
      max_score: attempt.max_score
    });
  }

  // Authoritative server-side scoring against locked test_answer_keys
  const [qRes, aRes] = await Promise.all([
    admin
      .from('test_questions')
      .select('id, type, marks, negative_marks')
      .eq('test_id', attempt.test_id)
      .returns<ScoringQuestion[]>(),
    admin
      .from('test_answers')
      .select('question_id, selected_option_ids, numeric_response')
      .eq('attempt_id', attempt.id)
      .returns<StudentAnswerInput[]>()
  ]);

  const questions = qRes.data ?? [];
  const questionIds = questions.map((q) => q.id);

  const { data: keys } = await admin
    .from('test_answer_keys')
    .select('question_id, correct_option_ids, numeric_value, numeric_tolerance')
    .in('question_id', questionIds)
    .returns<ScoringKey[]>();

  const summary = gradeTestAttempt(questions, keys ?? [], aRes.data ?? []);
  const timedOut = Date.now() > new Date(attempt.server_deadline_at).getTime();

  for (const res of summary.results) {
    await admin
      .from('test_answers')
      .update({ is_correct: res.is_correct, marks_awarded: res.marks_awarded })
      .eq('attempt_id', attempt.id)
      .eq('question_id', res.question_id);
  }

  await admin
    .from('test_attempts')
    .update({
      status: timedOut ? 'auto_submitted' : 'graded',
      submitted_at: new Date().toISOString(),
      score: summary.total_score,
      max_score: summary.max_score
    })
    .eq('id', attempt.id);

  return NextResponse.json({
    ok: true,
    status: timedOut ? 'auto_submitted' : 'graded',
    score: summary.total_score,
    max_score: summary.max_score,
    correct_count: summary.correct_count,
    incorrect_count: summary.incorrect_count,
    unattempted_count: summary.unattempted_count
  });
}
