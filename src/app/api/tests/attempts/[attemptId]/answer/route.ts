import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getStudentForProfile, requireActiveRole } from '@/lib/portal-auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const autosaveSchema = z.object({
  question_id: z.string().uuid(),
  selected_option_ids: z.array(z.string()).nullable().optional(),
  numeric_response: z.number().finite().nullable().optional(),
  is_marked_for_review: z.boolean().optional().default(false)
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ attemptId: string }> }
) {
  const { attemptId } = await params;
  const auth = await requireActiveRole(['student']);
  if (!auth.ok) {
    const status = auth.reason === 'unconfigured' ? 503 : auth.reason === 'unauthenticated' ? 401 : 403;
    return NextResponse.json({ error: `Access denied (${auth.reason})` }, { status });
  }

  const student = await getStudentForProfile(auth.userId);
  if (!student) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const parsed = autosaveSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid answer payload.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Database unconfigured' }, { status: 503 });

  const { data: attempt } = await admin
    .from('test_attempts')
    .select('id, student_id, status, server_deadline_at')
    .eq('id', attemptId)
    .maybeSingle<{ id: string; student_id: string; status: string; server_deadline_at: string }>();

  if (!attempt || attempt.student_id !== student.id) {
    return NextResponse.json({ error: 'Forbidden: attempt not found for your account.' }, { status: 403 });
  }

  if (attempt.status !== 'in_progress') {
    return NextResponse.json({ error: 'Attempt already submitted.' }, { status: 409 });
  }

  if (Date.now() > new Date(attempt.server_deadline_at).getTime()) {
    return NextResponse.json({ error: 'Server timer expired. Submit your attempt.' }, { status: 409 });
  }

  const { error } = await admin.from('test_answers').upsert(
    {
      attempt_id: attempt.id,
      question_id: parsed.data.question_id,
      selected_option_ids: parsed.data.selected_option_ids ?? null,
      numeric_response: parsed.data.numeric_response ?? null,
      is_marked_for_review: parsed.data.is_marked_for_review,
      saved_at: new Date().toISOString()
    },
    { onConflict: 'attempt_id,question_id' }
  );

  if (error) return NextResponse.json({ error: 'Failed to save answer.' }, { status: 500 });

  return NextResponse.json({ ok: true, saved_at: new Date().toISOString() });
}
