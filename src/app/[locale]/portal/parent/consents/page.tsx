import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { Link } from '@/i18n/navigation';
import { getAuthContext } from '@/lib/auth';
import { getParentLinkedStudents } from '@/lib/portal-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import { revalidatePath } from 'next/cache';

async function parentWithdrawConsentAction(formData: FormData) {
  'use server';
  const auth = await getAuthContext();
  if (!auth.userId) return { ok: false, error: 'Sign in required' };
  const consentId = String(formData.get('consent_id') ?? '');
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };
  // RLS enforces parent owns linked student
  const { error } = await supabase
    .from('consent_records')
    .update({ withdrawn_at: new Date().toISOString(), withdrawn_by: auth.userId })
    .eq('id', consentId);
  if (error) return { ok: false, error: error.message };
  revalidatePath('/', 'layout');
  return { ok: true };
}

export default async function ParentConsentsPage({
  searchParams
}: {
  searchParams: Promise<{ childId?: string }>;
}) {
  const sp = await searchParams;
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let records: Array<{ id: string; purpose: string; granted_at: string; withdrawn_at: string | null }> = [];
  if (supabase && auth.userId) {
    const children = await getParentLinkedStudents(auth.userId);
    const active = children.find((c) => c.id === sp.childId) ?? children[0];
    if (active) {
      const { data } = await supabase
        .from('consent_records')
        .select('id, purpose, granted_at, withdrawn_at')
        .eq('student_id', active.id)
        .order('granted_at', { ascending: false });
      records = (data ?? []) as typeof records;
    }
  }

  return (
    <div className="space-y-5">
      <header className="space-y-1 border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">Parental Consents (DPDP)</h1>
        <p className="text-sm text-ink-muted">
          Withdrawing a publicity consent removes your child’s name, photo, result, or testimonial from public pages immediately.
        </p>
      </header>

      {records.length === 0 ? (
        <EmptyNotice message="No consent records found for this child." />
      ) : (
        <div className="divide-y divide-rule border-t border-b border-rule">
          {records.map((r) => (
            <div key={r.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
              <div>
                <div className="font-semibold text-ink">{r.purpose}</div>
                <div className="text-xs text-ink-muted">
                  Granted {r.granted_at.slice(0, 10)} · {r.withdrawn_at ? `Withdrawn ${r.withdrawn_at.slice(0, 10)}` : 'Active'}
                </div>
              </div>
              {!r.withdrawn_at && (
                <AdminActionForm action={parentWithdrawConsentAction} submitLabel="Withdraw" resetOnSuccess={false}>
                  <input type="hidden" name="consent_id" value={r.id} />
                  <span className="sr-only">Withdraw consent</span>
                </AdminActionForm>
              )}
            </div>
          ))}
        </div>
      )}

      <Link href="/legal/data-request" className="inline-block text-sm font-semibold text-bottle underline">
        Submit a data correction or deletion request →
      </Link>
    </div>
  );
}
