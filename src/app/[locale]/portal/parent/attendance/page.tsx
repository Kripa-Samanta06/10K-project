import { EmptyNotice } from '@/components/StateNotice';
import { getAuthContext } from '@/lib/auth';
import { getParentLinkedStudents } from '@/lib/portal-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function ParentAttendancePage({
  searchParams
}: {
  searchParams: Promise<{ childId?: string }>;
}) {
  const sp = await searchParams;
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let records: Array<{ id: string; status: string; note: string | null; session: { session_date: string } | null }> = [];
  if (supabase && auth.userId) {
    const children = await getParentLinkedStudents(auth.userId);
    const active = children.find((c) => c.id === sp.childId) ?? children[0];
    if (active) {
      const { data } = await supabase
        .from('attendance_records')
        .select('id, status, note, session:attendance_sessions(session_date)')
        .eq('student_id', active.id)
        .order('created_at', { ascending: false })
        .limit(60);
      records = (data ?? []) as unknown as typeof records;
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="font-heading font-bold text-2xl text-ink">Attendance history</h1>
      {records.length === 0 ? (
        <EmptyNotice message="No attendance records available yet." />
      ) : (
        <table className="w-full text-left border-collapse text-sm tabular-nums">
          <thead>
            <tr className="border-b-2 border-ink text-xs uppercase text-ink-muted">
              <th className="py-2 pr-3">Date</th>
              <th className="py-2 px-3">Status</th>
              <th className="py-2 pl-3">Note</th>
            </tr>
          </thead>
          <tbody>
            {records.map((r) => (
              <tr key={r.id} className="border-b border-rule">
                <td className="py-2.5 pr-3">{r.session?.session_date || '—'}</td>
                <td className="py-2.5 px-3 font-semibold uppercase">{r.status}</td>
                <td className="py-2.5 pl-3 text-ink-muted">{r.note || '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
