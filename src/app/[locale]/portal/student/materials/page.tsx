import { SignedFileButton } from '@/components/SignedFileButton';
import { EmptyNotice } from '@/components/StateNotice';
import { getAuthContext } from '@/lib/auth';
import { getStudentForProfile } from '@/lib/portal-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function StudentMaterialsPage() {
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let materials: Array<{ id: string; title: { en?: string }; subject: { en?: string }; mime_type: string }> = [];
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
          .from('study_materials')
          .select('id, title, subject, mime_type')
          .in('batch_id', batchIds)
          .eq('is_published', true)
          .order('created_at', { ascending: false });
        materials = (data ?? []) as typeof materials;
      }
    }
  }

  return (
    <div className="space-y-5">
      <header className="border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">Study material (private storage)</h1>
        <p className="text-sm text-ink-muted">Files are served through short-lived signed URLs (180 seconds) only to enrolled students.</p>
      </header>
      {materials.length === 0 ? (
        <EmptyNotice message="No study materials uploaded for your batch yet." />
      ) : (
        <ul className="divide-y divide-rule border-t border-b border-rule">
          {materials.map((m) => (
            <li key={m.id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-sm">{m.title.en}</div>
                <div className="text-xs text-ink-muted">{m.subject.en} · {m.mime_type}</div>
              </div>
              <SignedFileButton materialId={m.id} label="Open file" />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
