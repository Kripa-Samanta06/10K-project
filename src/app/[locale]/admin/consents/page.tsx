import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { withdrawConsentAction } from '@/lib/admin-actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';

interface ConsentRow {
  id: string;
  student_id: string;
  purpose: string;
  method: string;
  policy_version: string;
  granted_at: string;
  withdrawn_at: string | null;
}

interface DataRequestRow {
  id: string;
  requester_name: string;
  requester_contact: string;
  request_type: string;
  details: string;
  status: string;
  created_at: string;
}

export default async function AdminConsentsPage() {
  const supabase = await createSupabaseServerClient();
  let consents: ConsentRow[] = [];
  let requests: DataRequestRow[] = [];

  if (supabase) {
    const [cRes, rRes] = await Promise.all([
      supabase
        .from('consent_records')
        .select('id, student_id, purpose, method, policy_version, granted_at, withdrawn_at')
        .order('granted_at', { ascending: false })
        .returns<ConsentRow[]>(),
      supabase
        .from('data_requests')
        .select('id, requester_name, requester_contact, request_type, details, status, created_at')
        .order('created_at', { ascending: false })
        .returns<DataRequestRow[]>()
    ]);
    consents = cRes.data ?? [];
    requests = rRes.data ?? [];
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Consents & DPDP Requests</h1>
        <p className="text-sm text-ink-muted">
          Withdrawing a consent record immediately hides the linked student name, photo, result, or testimonial from public pages.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-heading font-bold text-lg">Consent records</h2>
        {consents.length === 0 ? (
          <EmptyNotice message="No consent records recorded yet." />
        ) : (
          <div className="divide-y divide-rule border-t border-b border-rule">
            {consents.map((c) => (
              <div key={c.id} className="py-3 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-semibold text-ink">{c.purpose}</div>
                  <div className="text-xs text-ink-muted">
                    Method: {c.method} · Policy {c.policy_version} ·{' '}
                    {c.withdrawn_at ? `Withdrawn ${c.withdrawn_at}` : 'Active'}
                  </div>
                </div>
                {!c.withdrawn_at && (
                  <AdminActionForm action={withdrawConsentAction} submitLabel="Withdraw immediately" resetOnSuccess={false}>
                    <input type="hidden" name="consent_id" value={c.id} />
                    <span className="sr-only">Withdraw consent</span>
                  </AdminActionForm>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-heading font-bold text-lg">Incoming DPDP data requests</h2>
        {requests.length === 0 ? (
          <EmptyNotice message="No data or consent requests received yet." />
        ) : (
          <div className="divide-y divide-rule border-t border-b border-rule">
            {requests.map((r) => (
              <div key={r.id} className="py-3 space-y-1 text-sm">
                <div className="font-semibold text-ink">
                  {r.request_type} — {r.requester_name} ({r.requester_contact})
                </div>
                <p className="text-ink-muted">{r.details}</p>
                <div className="text-xs uppercase font-semibold text-bottle">{r.status}</div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
