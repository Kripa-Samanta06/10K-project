import { NextResponse } from 'next/server';
import {
  assertStudentEnrolledInBatch,
  getStudentForProfile,
  requireActiveRole
} from '@/lib/portal-auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

// Starts or resumes a student's test attempt with server-controlled deadline.
// STRICT SECURITY: NEVER returns test_answer_keys!
export async function POST(
  _request: Request,
  { params }: { params: Promise<{ testId: string }> }
) {
  const { testId } = await params;
  const auth = await requireActiveRole(['student']);
  if (!auth.ok) {
    const status = auth.reason === 'unconfigured' ? 503 : auth.reason === 'unauthenticated' ? 401 : 403;
    return NextResponse.json({ error: `Access denied (${auth.reason})` }, { status });
  }

  const student = await getStudentForProfile(auth.userId);
  if (!student) {
    return NextResponse.json({ error: 'No student profile linked.' }, { status: 403 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Database unconfigured' }, { status: 503 });

  const { data: test } = await admin
    .from('tests')
    .select('id, batch_id, title, instructions, duration_minutes, total_marks, window_start_at, window_end_at, status')
    .eq('id', testId)
    .maybeSingle<{
      id: string;
      batch_id: string;
      title: Record<string, string>;
      instructions: Record<string, string>;
      duration_minutes: number;
      total_marks: number;
      window_start_at: string;
      window_end_at: string;
      status: string;
    }>();

  if (!test || test.status !== 'published') {
    return NextResponse.json({ error: 'Test is not available.' }, { status: 404 });
  }

  const enrolled = await assertStudentEnrolledInBatch(student.id, test.batch_id);
  if (!enrolled) {
    return NextResponse.json({ error: 'Forbidden: not enrolled in this batch.' }, { status: 403 });
  }

  const now = new Date();
  let { data: attempt } = await admin
    .from('test_attempts')
    .select('id, started_at, server_deadline_at, submitted_at, status, score, max_score')
    .eq('test_id', test.id)
    .eq('student_id', student.id)
    .maybeSingle<{
      id: string;
      started_at: string;
      server_deadline_at: string;
      submitted_at: string | null;
      status: string;
      score: number | null;
      max_score: number;
    }>();

  if (!attempt) {
    if (now < new Date(test.window_start_at) || now > new Date(test.window_end_at)) {
      return NextResponse.json({ error: 'Test window is closed.' }, { status: 409 });
    }
    const deadlineMs = Math.min(
      now.getTime() + test.duration_minutes * 60 * 1000,
      new Date(test.window_end_at).getTime()
    );
    const { data: created, error: createErr } = await admin
      .from('test_attempts')
      .insert({
        test_id: test.id,
        student_id: student.id,
        started_at: now.toISOString(),
        server_deadline_at: new Date(deadlineMs).toISOString(),
        status: 'in_progress',
        max_score: test.total_marks
      })
      .select('id, started_at, server_deadline_at, submitted_at, status, score, max_score')
      .single();

    if (createErr || !created) {
      return NextResponse.json({ error: 'Could not start test attempt.' }, { status: 500 });
    }
    attempt = created;
  }

  // Strictly select ONLY question prompt/options (ZERO correctness columns!)
  const { data: questions } = await admin
    .from('test_questions')
    .select('id, sort_order, type, prompt, options, marks, negative_marks')
    .eq('test_id', test.id)
    .order('sort_order', { ascending: true });

  const { data: savedAnswers } = await admin
    .from('test_answers')
    .select('question_id, selected_option_ids, numeric_response, is_marked_for_review, saved_at')
    .eq('attempt_id', attempt.id);

  return NextResponse.json({
    server_now: now.toISOString(),
    test: {
      id: test.id,
      title: test.title,
      instructions: test.instructions,
      duration_minutes: test.duration_minutes,
      total_marks: test.total_marks
    },
    attempt,
    questions: questions ?? [],
    saved_answers: savedAnswers ?? []
  });
}
