import { ExternalLink } from 'lucide-react';
import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { getAuthContext } from '@/lib/auth';
import { createLiveClassAction } from '@/lib/portal-actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function LiveClassesPage() {
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let classes: Array<{
    id: string;
    title: { en?: string };
    subject: { en?: string };
    provider: string;
    join_url: string;
    starts_at: string;
    passcode_note: string | null;
  }> = [];
  let staffBatches: Array<{ id: string; name: { en?: string } }> = [];

  if (supabase) {
    const { data } = await supabase
      .from('live_classes')
      .select('id, title, subject, provider, join_url, starts_at, passcode_note')
      .eq('is_published', true)
      .order('starts_at', { ascending: true })
      .limit(30);
    classes = (data ?? []) as typeof classes;

    if (auth.profile?.role === 'admin' || auth.profile?.role === 'teacher') {
      const { data: b } = await supabase.from('batches').select('id, name');
      staffBatches = (b ?? []) as typeof staffBatches;
    }
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">Live classes (Zoom / Google Meet)</h1>
        <p className="text-sm text-ink-muted">Enrolled students and parents see only their assigned batch sessions.</p>
      </header>

      {(auth.profile?.role === 'admin' || auth.profile?.role === 'teacher') && staffBatches.length > 0 && (
        <section className="border border-rule bg-paper-tint p-4">
          <h2 className="font-heading font-bold text-base mb-3">Schedule live class</h2>
          <AdminActionForm action={createLiveClassAction} submitLabel="Add live class">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select name="batch_id" required className="border border-ink px-3 py-2 text-sm bg-paper">
                {staffBatches.map((b) => <option key={b.id} value={b.id}>{b.name.en}</option>)}
              </select>
              <select name="provider" className="border border-ink px-3 py-2 text-sm bg-paper">
                <option value="google_meet">Google Meet</option>
                <option value="zoom">Zoom</option>
              </select>
              <input name="title_en" required placeholder="Session title" className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="subject_en" required placeholder="Subject" className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="join_url" required type="url" placeholder="https://meet.google.com/..." className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="passcode_note" placeholder="Passcode note (optional)" className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="starts_at" required type="datetime-local" className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="ends_at" required type="datetime-local" className="border border-ink px-3 py-2 text-sm bg-paper" />
            </div>
          </AdminActionForm>
        </section>
      )}

      {classes.length === 0 ? (
        <EmptyNotice message="No upcoming live classes scheduled yet." />
      ) : (
        <ul className="divide-y divide-rule border-t border-b border-rule">
          {classes.map((c) => (
            <li key={c.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-base text-ink">{c.title.en}</div>
                <div className="text-xs text-ink-muted">
                  {c.subject.en} · {c.provider.replace('_', ' ')} · {new Date(c.starts_at).toLocaleString('en-IN')}
                </div>
                {c.passcode_note && <div className="text-xs text-ink mt-0.5">Note: {c.passcode_note}</div>}
              </div>
              <a
                href={c.join_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 bg-bottle text-white text-sm font-semibold px-4 py-2"
              >
                Join <ExternalLink size={14} aria-hidden="true" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
