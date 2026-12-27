import { EmptyNotice } from '@/components/StateNotice';
import { getAuthContext } from '@/lib/auth';
import { getParentLinkedStudents } from '@/lib/portal-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function ParentProgressPage({
  searchParams
}: {
  searchParams: Promise<{ childId?: string }>;
}) {
  const sp = await searchParams;
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let attempts: Array<{
    id: string;
    score: number | null;
    max_score: number;
    status: string;
    submitted_at: string | null;
    test: { title: { en?: string }; subject: { en?: string } } | null;
  }> = [];

  if (supabase && auth.userId) {
    const children = await getParentLinkedStudents(auth.userId);
    const active = children.find((c) => c.id === sp.childId) ?? children[0];
    if (active) {
      const { data } = await supabase
        .from('test_attempts')
        .select('id, score, max_score, status, submitted_at, test:tests(title, subject)')
        .eq('student_id', active.id)
        .in('status', ['submitted', 'auto_submitted', 'graded'])
        .order('submitted_at', { ascending: false });
      attempts = (data ?? []) as unknown as typeof attempts;
    }
  }

  return (
    <div className="space-y-5">
      <h1 className="font-heading font-bold text-2xl text-ink">Progress report by test & subject</h1>
      {attempts.length === 0 ? (
        <EmptyNotice message="No completed test attempts yet." />
      ) : (
        <table className="w-full text-left border-collapse text-sm tabular-nums">
          <thead>
            <tr className="border-b-2 border-ink text-xs uppercase text-ink-muted">
              <th className="py-2 pr-3">Test</th>
              <th className="py-2 px-3">Subject</th>
              <th className="py-2 pl-3 text-right">Score</th>
            </tr>
          </thead>
          <tbody>
            {attempts.map((a) => (
              <tr key={a.id} className="border-b border-rule">
                <td className="py-2.5 pr-3 font-semibold">{a.test?.title?.en || 'Test'}</td>
                <td className="py-2.5 px-3 text-ink-muted">{a.test?.subject?.en || '—'}</td>
                <td className="py-2.5 pl-3 text-right font-bold text-bottle">
                  {a.score ?? 0} / {a.max_score}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
