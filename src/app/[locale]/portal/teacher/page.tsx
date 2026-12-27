import { EmptyNotice } from '@/components/StateNotice';
import { Link } from '@/i18n/navigation';
import { getAuthContext } from '@/lib/auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function TeacherDashboardPage() {
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let batches: Array<{ id: string; code: string; name: { en?: string } }> = [];
  if (supabase && auth.userId) {
    const query =
      auth.profile?.role === 'admin'
        ? supabase.from('batches').select('id, code, name').order('start_date', { ascending: true })
        : supabase
            .from('batch_teachers')
            .select('batch:batches(id, code, name)')
            .eq('teacher_profile_id', auth.userId);
    const { data } = await query;
    if (auth.profile?.role === 'admin') {
      batches = (data ?? []) as typeof batches;
    } else {
      batches = ((data ?? []) as unknown as Array<{ batch: { id: string; code: string; name: { en?: string } } | null }>)
        .map((r) => r.batch)
        .filter((b): b is { id: string; code: string; name: { en?: string } } => Boolean(b));
    }
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">Teacher Portal</h1>
        <p className="text-sm text-ink-muted">Assigned batches only: attendance, materials, tests, and live classes.</p>
      </header>

      {batches.length === 0 ? (
        <EmptyNotice message="No batches are assigned to this teacher account yet." />
      ) : (
        <ul className="divide-y divide-rule border-t border-b border-rule">
          {batches.map((b) => (
            <li key={b.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-heading font-bold text-lg text-ink">{b.name.en}</div>
                <div className="text-xs text-ink-muted">{b.code}</div>
              </div>
              <div className="flex flex-wrap gap-2 text-xs font-semibold">
                <Link
                  href={`/portal/teacher/batches/${b.id}/attendance`}
                  className="bg-bottle text-white px-3 py-2"
                >
                  Mark attendance
                </Link>
                <Link href="/portal/teacher/live" className="border border-ink px-3 py-2">
                  Live classes
                </Link>
                <Link href="/portal/teacher/doubts" className="border border-ink px-3 py-2">
                  Doubts
                </Link>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
