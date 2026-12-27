import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { createFacultyAction } from '@/lib/admin-actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { FacultyMember } from '@/lib/types';

export default async function AdminFacultyPage() {
  const supabase = await createSupabaseServerClient();
  let faculty: FacultyMember[] = [];
  if (supabase) {
    const { data } = await supabase
      .from('faculty_members')
      .select('*')
      .order('sort_order', { ascending: true })
      .returns<FacultyMember[]>();
    faculty = data ?? [];
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Faculty</h1>
        <p className="text-sm text-ink-muted">
          Add only verified faculty details. Never publish placeholder or invented credentials.
        </p>
      </header>

      <section className="border border-rule bg-paper-tint p-5">
        <h2 className="font-heading font-bold text-lg text-ink mb-4">Add faculty profile</h2>
        <AdminActionForm action={createFacultyAction} submitLabel="Create faculty profile">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input name="name" required placeholder="Full name" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="role_en" required placeholder="Role title (English)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="role_hi" placeholder="Role title (Hindi)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="role_bn" placeholder="Role title (Bengali)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="qualifications_en" placeholder="Verified qualifications" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="subjects" placeholder="Subjects (comma separated)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          </div>
          <textarea name="bio_en" rows={3} placeholder="Short factual bio" className="w-full border border-ink px-3 py-2 text-sm bg-paper" />
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" name="is_published" className="accent-[#114b36]" />
            Publish immediately
          </label>
        </AdminActionForm>
      </section>

      {faculty.length === 0 ? (
        <EmptyNotice message="No faculty profiles yet." />
      ) : (
        <div className="divide-y divide-rule border-t border-b border-rule">
          {faculty.map((f) => (
            <div key={f.id} className="py-3">
              <div className="font-semibold text-ink">{f.name}</div>
              <div className="text-sm text-ink-muted">{f.role_title.en} · {f.subjects.join(', ')}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
