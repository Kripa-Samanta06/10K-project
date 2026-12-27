import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { markAttendanceAction } from '@/lib/portal-actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function TeacherAttendancePage({
  params
}: {
  params: Promise<{ batchId: string }>;
}) {
  const { batchId } = await params;
  const supabase = await createSupabaseServerClient();

  let students: Array<{ id: string; admission_no: string; full_name: string }> = [];
  if (supabase) {
    const { data } = await supabase
      .from('enrollments')
      .select('student:students(id, admission_no, full_name)')
      .eq('batch_id', batchId)
      .eq('status', 'active');
    students = ((data ?? []) as unknown as Array<{ student: { id: string; admission_no: string; full_name: string } | null }>)
      .map((r) => r.student)
      .filter((s): s is { id: string; admission_no: string; full_name: string } => Boolean(s));
  }

  const today = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <header className="border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">Quick mobile attendance</h1>
        <p className="text-sm text-ink-muted">
          Marking a student absent triggers a consented WhatsApp absence alert when Meta API keys are configured.
        </p>
      </header>

      {students.length === 0 ? (
        <EmptyNotice message="No enrolled students found in this batch." />
      ) : (
        <AdminActionForm action={markAttendanceAction} submitLabel="Save attendance" resetOnSuccess={false}>
          <input type="hidden" name="batch_id" value={batchId} />
          <div>
            <label htmlFor="session_date" className="block text-sm font-semibold mb-1">Session date</label>
            <input
              id="session_date"
              name="session_date"
              type="date"
              defaultValue={today}
              required
              className="border border-ink px-3 py-2 text-sm bg-paper"
            />
          </div>

          <div className="divide-y divide-rule border-t border-b border-rule">
            {students.map((st) => (
              <div key={st.id} className="py-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm text-ink">{st.full_name}</div>
                  <div className="text-xs text-ink-muted">{st.admission_no}</div>
                </div>
                <select
                  name={`status_${st.id}`}
                  defaultValue="present"
                  className="border border-ink px-3 py-2 text-sm bg-paper"
                >
                  <option value="present">Present</option>
                  <option value="absent">Absent</option>
                  <option value="late">Late</option>
                  <option value="excused">Excused</option>
                </select>
              </div>
            ))}
          </div>
        </AdminActionForm>
      )}
    </div>
  );
}
