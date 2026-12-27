import { NextResponse } from 'next/server';
import { requireActiveAdmin } from '@/lib/auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

function csvCell(val: unknown): string {
  const s = String(val ?? '').replace(/"/g, '""');
  return `"${s}"`;
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ type: string }> }
) {
  const { type } = await params;
  const auth = await requireActiveAdmin();
  if (!auth.ok) {
    const status = auth.reason === 'unconfigured' ? 503 : auth.reason === 'unauthenticated' ? 401 : 403;
    return NextResponse.json({ error: `Access denied (${auth.reason})` }, { status });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Database unconfigured' }, { status: 503 });

  let lines: string[] = [];

  if (type === 'fees') {
    const { data } = await admin
      .from('fee_installments')
      .select('student_id, sequence_no, due_date, amount_paise, paid_paise, status')
      .order('due_date', { ascending: true });
    lines = ['student_id,sequence_no,due_date,amount_inr,paid_inr,status'];
    for (const r of data ?? []) {
      lines.push(
        [
          csvCell(r.student_id),
          csvCell(r.sequence_no),
          csvCell(r.due_date),
          csvCell((Number(r.amount_paise) / 100).toFixed(2)),
          csvCell((Number(r.paid_paise) / 100).toFixed(2)),
          csvCell(r.status)
        ].join(',')
      );
    }
  } else if (type === 'attendance') {
    const { data } = await admin
      .from('attendance_records')
      .select('session_id, student_id, status, created_at')
      .order('created_at', { ascending: false })
      .limit(1000);
    lines = ['session_id,student_id,status,recorded_at'];
    for (const r of data ?? []) {
      lines.push([csvCell(r.session_id), csvCell(r.student_id), csvCell(r.status), csvCell(r.created_at)].join(','));
    }
  } else if (type === 'tests') {
    const { data } = await admin
      .from('test_attempts')
      .select('test_id, student_id, status, score, max_score, submitted_at')
      .order('submitted_at', { ascending: false })
      .limit(1000);
    lines = ['test_id,student_id,status,score,max_score,submitted_at'];
    for (const r of data ?? []) {
      lines.push(
        [
          csvCell(r.test_id),
          csvCell(r.student_id),
          csvCell(r.status),
          csvCell(r.score ?? ''),
          csvCell(r.max_score),
          csvCell(r.submitted_at ?? '')
        ].join(',')
      );
    }
  } else {
    return NextResponse.json({ error: 'Unknown report type' }, { status: 400 });
  }

  return new NextResponse(lines.join('\n'), {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${type}-report.csv"`,
      'Cache-Control': 'private, no-store'
    }
  });
}
