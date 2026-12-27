import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { createBatchAction } from '@/lib/admin-actions';
import { formatINRFromPaise } from '@/lib/format';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Batch, Course } from '@/lib/types';

export default async function AdminBatchesPage() {
  const supabase = await createSupabaseServerClient();
  let courses: Course[] = [];
  let batches: Batch[] = [];

  if (supabase) {
    const [cRes, bRes] = await Promise.all([
      supabase.from('courses').select('*').order('sort_order', { ascending: true }).returns<Course[]>(),
      supabase.from('batches').select('*').order('start_date', { ascending: true }).returns<Batch[]>()
    ]);
    courses = cRes.data ?? [];
    batches = bRes.data ?? [];
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Batches</h1>
      </header>

      <section className="border border-rule bg-paper-tint p-5">
        <h2 className="font-heading font-bold text-lg text-ink mb-4">Add batch</h2>
        {courses.length === 0 ? (
          <EmptyNotice message="Create at least one course before adding a batch." />
        ) : (
          <AdminActionForm action={createBatchAction} submitLabel="Create batch">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select name="course_id" required className="border border-ink px-3 py-2 text-sm bg-paper">
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title.en}
                  </option>
                ))}
              </select>
              <input name="code" required placeholder="Batch code (e.g. B-2027-01)" className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="name_en" required placeholder="Name (English)" className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="name_hi" placeholder="Name (Hindi)" className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="name_bn" placeholder="Name (Bengali)" className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="start_date" type="date" required className="border border-ink px-3 py-2 text-sm bg-paper" />
              <select name="mode" className="border border-ink px-3 py-2 text-sm bg-paper">
                <option value="offline">Offline</option>
                <option value="hybrid">Hybrid</option>
                <option value="online">Online</option>
              </select>
              <input name="capacity" type="number" defaultValue={30} min={1} className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="room_label" placeholder="Room (optional)" className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="fee_summary_rupees" type="number" min={0} step="1" required placeholder="Fee in INR (rupees)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            </div>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="inline-flex items-center gap-2"><input type="checkbox" name="installment_available" className="accent-[#114b36]" />Instalments available</label>
              <label className="inline-flex items-center gap-2"><input type="checkbox" name="is_open_for_admission" defaultChecked className="accent-[#114b36]" />Admissions open</label>
              <label className="inline-flex items-center gap-2"><input type="checkbox" name="is_published" className="accent-[#114b36]" />Publish immediately</label>
            </div>
          </AdminActionForm>
        )}
      </section>

      {batches.length === 0 ? (
        <EmptyNotice message="No batches yet." />
      ) : (
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-ink text-xs uppercase text-ink-muted">
              <th className="py-2 pr-3">Batch</th>
              <th className="py-2 px-3">Start</th>
              <th className="py-2 px-3">Mode</th>
              <th className="py-2 pl-3 text-right">Fee</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {batches.map((b) => (
              <tr key={b.id} className="border-b border-rule">
                <td className="py-2.5 pr-3 font-semibold">{b.name.en} ({b.code})</td>
                <td className="py-2.5 px-3">{b.start_date}</td>
                <td className="py-2.5 px-3">{b.mode}</td>
                <td className="py-2.5 pl-3 text-right">{formatINRFromPaise(b.fee_summary_paise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
