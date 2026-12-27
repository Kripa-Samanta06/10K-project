import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { createFeeStructureAction } from '@/lib/admin-actions';
import { recordCashPaymentAction } from '@/lib/portal-actions';
import { formatINRFromPaise } from '@/lib/format';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Course, FeeStructure } from '@/lib/types';

export default async function AdminFeesPage() {
  const supabase = await createSupabaseServerClient();
  let courses: Course[] = [];
  let feeStructures: FeeStructure[] = [];
  let pendingInstallments: Array<{ id: string; label: { en?: string }; amount_paise: number; paid_paise: number; due_date: string }> = [];
  let auditLogs: Array<{ id: number; action: string; entity_type: string; created_at: string }> = [];

  if (supabase) {
    const [cRes, fRes, iRes, aRes] = await Promise.all([
      supabase.from('courses').select('*').order('sort_order', { ascending: true }).returns<Course[]>(),
      supabase.from('fee_structures').select('*').order('effective_from', { ascending: false }).returns<FeeStructure[]>(),
      supabase
        .from('fee_installments')
        .select('id, label, amount_paise, paid_paise, due_date')
        .in('status', ['pending', 'partial', 'overdue'])
        .order('due_date', { ascending: true })
        .limit(50),
      supabase
        .from('fee_audit_logs')
        .select('id, action, entity_type, created_at')
        .order('created_at', { ascending: false })
        .limit(20)
    ]);
    courses = cRes.data ?? [];
    feeStructures = fRes.data ?? [];
    pendingInstallments = (iRes.data ?? []) as typeof pendingInstallments;
    auditLogs = (aRes.data ?? []) as typeof auditLogs;
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Fees, Cash Entry & Audit Log</h1>
        <p className="text-sm text-ink-muted">
          All amounts stored in integer paise on the server. Receipts receive gapless sequential numbers and every change is logged in append-only <code>fee_audit_logs</code>.
        </p>
      </header>

      <section className="border border-rule bg-paper-tint p-5">
        <h2 className="font-heading font-bold text-lg text-ink mb-4">Record cash payment</h2>
        {pendingInstallments.length === 0 ? (
          <EmptyNotice message="No pending student fee instalments found." />
        ) : (
          <AdminActionForm action={recordCashPaymentAction} submitLabel="Record cash & issue receipt">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <select name="installment_id" required className="border border-ink px-3 py-2 text-sm bg-paper">
                {pendingInstallments.map((inst) => (
                  <option key={inst.id} value={inst.id}>
                    {inst.label?.en || 'Instalment'} — due {formatINRFromPaise(Math.max(0, Number(inst.amount_paise) - Number(inst.paid_paise)))}
                  </option>
                ))}
              </select>
              <input name="amount_rupees" type="number" min={1} step="0.01" required placeholder="Amount in INR" className="border border-ink px-3 py-2 text-sm bg-paper" />
              <input name="reference_note" placeholder="Cash voucher / note" className="border border-ink px-3 py-2 text-sm bg-paper" />
            </div>
          </AdminActionForm>
        )}
      </section>

      <section className="border border-rule bg-paper-tint p-5">
        <h2 className="font-heading font-bold text-lg text-ink mb-4">Add public fee structure</h2>
        <AdminActionForm action={createFeeStructureAction} submitLabel="Create fee structure">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input name="label_en" required placeholder="Label (English)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="label_hi" placeholder="Label (Hindi)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="label_bn" placeholder="Label (Bengali)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <select name="course_id" className="border border-ink px-3 py-2 text-sm bg-paper">
              <option value="">General / all courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>{c.title.en}</option>
              ))}
            </select>
            <input name="tuition_rupees" type="number" min={0} required placeholder="Tuition (INR)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="admission_rupees" type="number" min={0} defaultValue={0} placeholder="Admission (INR)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="material_rupees" type="number" min={0} defaultValue={0} placeholder="Study material (INR)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="gst_percent" type="number" min={0} max={28} defaultValue={0} placeholder="GST % (confirm with CA)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="effective_from" type="date" required className="border border-ink px-3 py-2 text-sm bg-paper" />
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" name="is_published" className="accent-[#114b36]" />
            Publish immediately
          </label>
        </AdminActionForm>
      </section>

      {feeStructures.length === 0 ? (
        <EmptyNotice message="No fee structures published yet." />
      ) : (
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="border-b-2 border-ink text-xs uppercase text-ink-muted">
              <th className="py-2 pr-3">Label</th>
              <th className="py-2 px-3 text-right">Tuition</th>
              <th className="py-2 px-3 text-right">Admission</th>
              <th className="py-2 pl-3 text-right">Material</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {feeStructures.map((f) => (
              <tr key={f.id} className="border-b border-rule">
                <td className="py-2.5 pr-3 font-semibold">{f.label.en}</td>
                <td className="py-2.5 px-3 text-right">{formatINRFromPaise(f.tuition_paise)}</td>
                <td className="py-2.5 px-3 text-right">{formatINRFromPaise(f.admission_paise)}</td>
                <td className="py-2.5 pl-3 text-right">{formatINRFromPaise(f.material_paise)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <section className="space-y-3 border-t border-rule pt-6">
        <h2 className="font-heading font-bold text-lg">Fee audit log (append-only)</h2>
        {auditLogs.length === 0 ? (
          <EmptyNotice message="No fee changes logged yet." />
        ) : (
          <ul className="divide-y divide-rule border-t border-b border-rule text-sm">
            {auditLogs.map((log) => (
              <li key={log.id} className="py-2 flex justify-between gap-2">
                <span><strong>{log.action}</strong> ({log.entity_type})</span>
                <span className="text-xs text-ink-muted">{log.created_at}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
