import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { createNoticeAction } from '@/lib/admin-actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Notice } from '@/lib/types';

export default async function AdminNoticesPage() {
  const supabase = await createSupabaseServerClient();
  let notices: Notice[] = [];
  if (supabase) {
    const { data } = await supabase
      .from('notices')
      .select('*')
      .order('published_at', { ascending: false })
      .returns<Notice[]>();
    notices = data ?? [];
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Notices</h1>
      </header>

      <section className="border border-rule bg-paper-tint p-5">
        <h2 className="font-heading font-bold text-lg text-ink mb-4">Publish notice</h2>
        <AdminActionForm action={createNoticeAction} submitLabel="Save notice">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input name="title_en" required placeholder="Title (English)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="title_hi" placeholder="Title (Hindi)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="title_bn" placeholder="Title (Bengali)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <textarea name="body_en" required rows={3} placeholder="Notice body (English)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <textarea name="body_hi" rows={3} placeholder="Notice body (Hindi)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <textarea name="body_bn" rows={3} placeholder="Notice body (Bengali)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          </div>
          <div className="flex flex-wrap items-center gap-4 text-sm">
            <select name="scope" className="border border-ink px-3 py-2 text-sm bg-paper">
              <option value="public">Public website</option>
              <option value="portal_all">All portal users</option>
            </select>
            <label className="inline-flex items-center gap-2"><input type="checkbox" name="is_pinned" className="accent-[#114b36]" />Pin to top</label>
            <label className="inline-flex items-center gap-2"><input type="checkbox" name="is_published" defaultChecked className="accent-[#114b36]" />Publish</label>
          </div>
        </AdminActionForm>
      </section>

      {notices.length === 0 ? (
        <EmptyNotice message="No notices yet." />
      ) : (
        <div className="divide-y divide-rule border-t border-b border-rule">
          {notices.map((n) => (
            <div key={n.id} className="py-3">
              <div className="font-semibold text-ink">{n.title.en}</div>
              <div className="text-xs text-ink-muted">{n.scope} · {n.is_published ? 'Published' : 'Draft'}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
