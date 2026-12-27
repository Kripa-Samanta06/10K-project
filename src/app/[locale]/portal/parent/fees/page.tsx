import { RazorpayPayButton } from '@/components/RazorpayPayButton';
import { EmptyNotice } from '@/components/StateNotice';
import { getAuthContext } from '@/lib/auth';
import { formatINRFromPaise } from '@/lib/format';
import { getParentLinkedStudents } from '@/lib/portal-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function ParentFeesPage({
  searchParams
}: {
  searchParams: Promise<{ childId?: string }>;
}) {
  const sp = await searchParams;
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let activeId: string | null = null;
  let installments: Array<{
    id: string;
    label: { en?: string };
    due_date: string;
    amount_paise: number;
    paid_paise: number;
    status: string;
  }> = [];
  let receipts: Array<{ id: string; receipt_number: string; issued_at: string }> = [];

  if (supabase && auth.userId) {
    const children = await getParentLinkedStudents(auth.userId);
    const active = children.find((c) => c.id === sp.childId) ?? children[0];
    if (active) {
      activeId = active.id;
      const [iRes, rRes] = await Promise.all([
        supabase
          .from('fee_installments')
          .select('id, label, due_date, amount_paise, paid_paise, status')
          .eq('student_id', active.id)
          .order('sequence_no', { ascending: true }),
        supabase
          .from('receipts')
          .select('id, receipt_number, issued_at')
          .eq('student_id', active.id)
          .order('issued_at', { ascending: false })
      ]);
      installments = (iRes.data ?? []) as typeof installments;
      receipts = (rRes.data ?? []) as typeof receipts;
    }
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">Fees & Receipts</h1>
        <p className="text-sm text-ink-muted">
          Amounts are calculated exclusively on the server and marked paid only after Razorpay webhook signature verification.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-heading font-bold text-lg">Instalments</h2>
        {installments.length === 0 ? (
          <EmptyNotice message="No fee instalments assigned yet." />
        ) : (
          <div className="divide-y divide-rule border-t border-b border-rule">
            {installments.map((inst) => {
              const due = Math.max(0, Number(inst.amount_paise) - Number(inst.paid_paise));
              return (
                <div key={inst.id} className="py-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold text-ink">{inst.label?.en || 'Instalment'}</div>
                    <div className="text-xs text-ink-muted tabular-nums">
                      Due {inst.due_date} · Total {formatINRFromPaise(inst.amount_paise)} · Paid {formatINRFromPaise(inst.paid_paise)} · {inst.status}
                    </div>
                  </div>
                  {due > 0 && activeId && inst.status !== 'waived' ? (
                    <RazorpayPayButton
                      studentId={activeId}
                      installmentIds={[inst.id]}
                      label={`Pay ${formatINRFromPaise(due)}`}
                    />
                  ) : (
                    <span className="text-xs font-bold text-bottle uppercase">Settled</span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-heading font-bold text-lg">Downloadable PDF Receipts</h2>
        {receipts.length === 0 ? (
          <EmptyNotice message="No receipts issued yet." />
        ) : (
          <ul className="divide-y divide-rule border-t border-b border-rule">
            {receipts.map((r) => (
              <li key={r.id} className="py-3 flex items-center justify-between gap-3 text-sm">
                <div>
                  <div className="font-mono font-semibold text-ink">{r.receipt_number}</div>
                  <div className="text-xs text-ink-muted">{r.issued_at.slice(0, 10)}</div>
                </div>
                <a
                  href={`/api/receipts/${r.id}/pdf`}
                  className="border border-bottle text-bottle font-semibold text-xs px-3 py-1.5 hover:bg-bottle-tint"
                >
                  Download PDF
                </a>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
