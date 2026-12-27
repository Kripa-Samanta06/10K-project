import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { moderateDoubtThreadAction } from '@/lib/portal-actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function AdminDoubtsPage() {
  const supabase = await createSupabaseServerClient();
  let threads: Array<{
    id: string;
    subject: string;
    title: string;
    body: string;
    moderation_status: string;
  }> = [];

  if (supabase) {
    const { data } = await supabase
      .from('doubt_threads')
      .select('id, subject, title, body, moderation_status')
      .order('created_at', { ascending: false })
      .limit(50);
    threads = (data ?? []) as typeof threads;
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Doubt Forum Moderation</h1>
        <p className="text-sm text-ink-muted">Approve, resolve, or hide student questions before they appear across a batch.</p>
      </header>

      {threads.length === 0 ? (
        <EmptyNotice message="No doubt threads submitted yet." />
      ) : (
        <div className="divide-y divide-rule border-t border-b border-rule">
          {threads.map((t) => (
            <div key={t.id} className="py-4 space-y-2">
              <div className="text-xs font-bold uppercase text-bottle">
                {t.subject} · {t.moderation_status}
              </div>
              <div className="font-semibold text-base text-ink">{t.title}</div>
              <p className="text-sm text-ink-muted">{t.body}</p>
              <AdminActionForm action={moderateDoubtThreadAction} submitLabel="Update moderation" resetOnSuccess={false}>
                <input type="hidden" name="thread_id" value={t.id} />
                <select name="status" defaultValue={t.moderation_status} className="border border-ink px-3 py-1.5 text-sm bg-paper mr-2">
                  <option value="pending">Pending</option>
                  <option value="approved">Approved</option>
                  <option value="resolved">Resolved</option>
                  <option value="hidden">Hidden</option>
                </select>
              </AdminActionForm>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
