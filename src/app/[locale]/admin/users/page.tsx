import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { approveUserProfileAction, createStudentRecordAction } from '@/lib/portal-actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function AdminUsersPage() {
  const supabase = await createSupabaseServerClient();
  let profiles: Array<{ id: string; full_name: string; role: string; phone_e164: string | null; is_active: boolean }> = [];
  let students: Array<{ id: string; admission_no: string; full_name: string; current_class: string }> = [];
  let batches: Array<{ id: string; name: { en?: string } }> = [];

  if (supabase) {
    const [pRes, sRes, bRes] = await Promise.all([
      supabase
        .from('profiles')
        .select('id, full_name, role, phone_e164, is_active')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('students')
        .select('id, admission_no, full_name, current_class')
        .order('created_at', { ascending: false })
        .limit(50),
      supabase.from('batches').select('id, name').order('start_date', { ascending: true })
    ]);
    profiles = (pRes.data ?? []) as typeof profiles;
    students = (sRes.data ?? []) as typeof students;
    batches = (bRes.data ?? []) as typeof batches;
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Users, Approvals & Enrollments</h1>
        <p className="text-sm text-ink-muted">
          Review self-registered sign-up requests before activating access to any role-based dashboard.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-heading font-bold text-lg text-ink">Account approvals</h2>
        {profiles.length === 0 ? (
          <EmptyNotice message="No user sign-up requests or profiles recorded yet." />
        ) : (
          <div className="divide-y divide-rule border-t border-b border-rule">
            {profiles.map((p) => (
              <div key={p.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-semibold text-ink">{p.full_name}</div>
                  <div className="text-xs text-ink-muted">
                    {p.role} · {p.phone_e164 || 'no phone'} · {p.is_active ? 'Active' : 'Pending approval'}
                  </div>
                </div>
                <AdminActionForm
                  action={approveUserProfileAction}
                  submitLabel={p.is_active ? 'Deactivate' : 'Approve & Activate'}
                  resetOnSuccess={false}
                  className="flex items-center gap-2"
                >
                  <input type="hidden" name="profile_id" value={p.id} />
                  <input type="hidden" name="is_active" value={p.is_active ? 'false' : 'true'} />
                  <select name="role" defaultValue={p.role} className="border border-ink px-2 py-1.5 text-xs bg-paper">
                    <option value="parent">Parent</option>
                    <option value="student">Student</option>
                    <option value="teacher">Teacher</option>
                    <option value="admin">Admin</option>
                  </select>
                </AdminActionForm>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="border border-rule bg-paper-tint p-5">
        <h2 className="font-heading font-bold text-lg mb-4">Add student & enroll in batch</h2>
        <AdminActionForm action={createStudentRecordAction} submitLabel="Create student">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input name="admission_no" required placeholder="Admission No (e.g. ADM-2027-001)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="full_name" required placeholder="Student full name" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="dob" type="date" required className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="current_class" required placeholder="Class (e.g. Class 10)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <select name="batch_id" className="border border-ink px-3 py-2 text-sm bg-paper">
              <option value="">Enroll later</option>
              {batches.map((b) => <option key={b.id} value={b.id}>{b.name.en}</option>)}
            </select>
          </div>
        </AdminActionForm>
      </section>

      {students.length === 0 ? (
        <EmptyNotice message="No student records created yet." />
      ) : (
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-ink text-xs uppercase text-ink-muted">
              <th className="py-2 pr-3">Admission No</th>
              <th className="py-2 px-3">Student</th>
              <th className="py-2 pl-3">Class</th>
            </tr>
          </thead>
          <tbody>
            {students.map((st) => (
              <tr key={st.id} className="border-b border-rule">
                <td className="py-2.5 pr-3 font-mono">{st.admission_no}</td>
                <td className="py-2.5 px-3 font-semibold">{st.full_name}</td>
                <td className="py-2.5 pl-3">{st.current_class}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
