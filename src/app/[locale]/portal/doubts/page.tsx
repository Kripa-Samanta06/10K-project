import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { getAuthContext } from '@/lib/auth';
import { createDoubtThreadAction } from '@/lib/portal-actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function DoubtForumPage() {
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let threads: Array<{
    id: string;
    subject: string;
    title: string;
    body: string;
    moderation_status: string;
    created_at: string;
  }> = [];
  let batches: Array<{ id: string; name: { en?: string } }> = [];

  if (supabase) {
    const [tRes, bRes] = await Promise.all([
      supabase
        .from('doubt_threads')
        .select('id, subject, title, body, moderation_status, created_at')
        .order('created_at', { ascending: false })
        .limit(40),
      supabase.from('batches').select('id, name').limit(30)
    ]);
    threads = (tRes.data ?? []) as typeof threads;
    batches = (bRes.data ?? []) as typeof batches;
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">Moderated doubt forum</h1>
        <p className="text-sm text-ink-muted">
          Student questions stay pending until reviewed by a teacher or admin before other students see them.
        </p>
      </header>

      {batches.length > 0 && (auth.profile?.role === 'student' || auth.profile?.role === 'teacher' || auth.profile?.role === 'admin') && (
        <section className="border border-rule bg-paper-tint p-4">
          <h2 className="font-heading font-bold text-base mb-3">Post a doubt</h2>
          <AdminActionForm action={createDoubtThreadAction} submitLabel="Submit doubt">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select name="batch_id" required className="border border-ink px-3 py-2 text-sm bg-paper">
                {batches.map((b) => <option key={b.id} value={b.id}>{b.name.en}</option>)}
              </select>
              <input name="subject" required placeholder="Subject" className="border border-ink px-3 py-2 text-sm bg-paper" />
            </div>
            <input name="title" required placeholder="Short question title" className="w-full border border-ink px-3 py-2 text-sm bg-paper" />
            <textarea name="body" required rows={3} placeholder="Explain where you are stuck..." className="w-full border border-ink px-3 py-2 text-sm bg-paper" />
          </AdminActionForm>
        </section>
      )}

      {threads.length === 0 ? (
        <EmptyNotice message="No doubt threads visible yet." />
      ) : (
        <div className="divide-y divide-rule border-t border-b border-rule">
          {threads.map((t) => (
            <article key={t.id} className="py-4 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-bold uppercase text-bottle">{t.subject}</span>
                <span className="px-2 py-0.5 bg-paper-tint border border-rule uppercase">{t.moderation_status}</span>
              </div>
              <h2 className="font-heading font-bold text-lg text-ink">{t.title}</h2>
              <p className="text-sm text-ink-muted whitespace-pre-line">{t.body}</p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
