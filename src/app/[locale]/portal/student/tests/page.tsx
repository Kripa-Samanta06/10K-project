import { EmptyNotice } from '@/components/StateNotice';
import { Link } from '@/i18n/navigation';
import { getAuthContext } from '@/lib/auth';
import { getStudentForProfile } from '@/lib/portal-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function StudentTestsListPage() {
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let tests: Array<{ id: string; title: { en?: string }; duration_minutes: number; total_marks: number; status: string }> = [];
  if (supabase && auth.userId) {
    const student = await getStudentForProfile(auth.userId);
    if (student) {
      const { data: enrolls } = await supabase
        .from('enrollments')
        .select('batch_id')
        .eq('student_id', student.id)
        .eq('status', 'active');
      const batchIds = (enrolls ?? []).map((e) => e.batch_id as string);
      if (batchIds.length > 0) {
        const { data } = await supabase
          .from('tests')
          .select('id, title, duration_minutes, total_marks, status')
          .in('batch_id', batchIds)
          .in('status', ['published', 'closed'])
          .order('window_start_at', { ascending: false });
        tests = (data ?? []) as typeof tests;
      }
    }
  }

  return (
    <div className="space-y-5">
      <header className="border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">Online tests</h1>
        <p className="text-sm text-ink-muted">Server-timed MCQ & numeric tests with autosave, resume after disconnect, and server-side scoring.</p>
      </header>
      {tests.length === 0 ? (
        <EmptyNotice message="No online tests published for your batch yet." />
      ) : (
        <ul className="divide-y divide-rule border-t border-b border-rule">
          {tests.map((test) => (
            <li key={test.id} className="py-3.5 flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-sm">{test.title.en}</div>
                <div className="text-xs text-ink-muted tabular-nums">{test.duration_minutes} mins · {test.total_marks} marks</div>
              </div>
              <Link href={`/portal/student/tests/${test.id}`} className="bg-bottle text-white text-xs font-semibold px-3 py-2">
                Start / Resume
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
