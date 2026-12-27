import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { addEnquiryNoteAction, updateEnquiryStatusAction } from '@/lib/admin-actions';
import { buildTelHref, buildWhatsAppHref, formatDateIndian } from '@/lib/format';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { EnquiryRecord } from '@/lib/types';
import type { AppLocale } from '@/i18n/routing';

export default async function AdminEnquiriesPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const supabase = await createSupabaseServerClient();

  let enquiries: EnquiryRecord[] = [];
  if (supabase) {
    const { data } = await supabase
      .from('enquiries')
      .select('*')
      .order('created_at', { ascending: false })
      .returns<EnquiryRecord[]>();
    enquiries = data ?? [];
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Enquiries & Demo Bookings</h1>
        <p className="text-sm text-ink-muted">
          Pipeline statuses: new → contacted → demo_booked → admitted → closed.
        </p>
      </header>

      {enquiries.length === 0 ? (
        <EmptyNotice message="No enquiries recorded yet." />
      ) : (
        <div className="divide-y divide-rule border-t border-b border-rule">
          {enquiries.map((enq) => {
            const telHref = buildTelHref(enq.phone_e164);
            const waHref = buildWhatsAppHref(enq.phone_e164);
            return (
              <div key={enq.id} className="py-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="font-heading font-bold text-lg text-ink">
                      {enq.student_name} <span className="text-sm font-normal text-ink-muted">({enq.student_class})</span>
                    </div>
                    <div className="text-sm text-ink-muted">
                      Parent: {enq.parent_name} · {enq.request_type} ·{' '}
                      {formatDateIndian(enq.created_at, locale)}
                    </div>
                    <div className="flex flex-wrap gap-3 text-sm mt-1">
                      {telHref && (
                        <a href={telHref} className="text-bottle font-semibold underline">
                          Call {enq.phone_e164}
                        </a>
                      )}
                      {waHref && enq.whatsapp_opt_in && (
                        <a
                          href={waHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-bottle font-semibold underline"
                        >
                          WhatsApp (opted in)
                        </a>
                      )}
                    </div>
                  </div>
                  <span className="bg-marigold-tint border border-marigold px-2.5 py-1 text-xs font-bold uppercase text-ink">
                    {enq.status.replace('_', ' ')}
                  </span>
                </div>

                {enq.message && <p className="text-sm text-ink bg-paper-tint p-3">{enq.message}</p>}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  <AdminActionForm action={updateEnquiryStatusAction} submitLabel="Update status" resetOnSuccess={false}>
                    <input type="hidden" name="id" value={enq.id} />
                    <label className="block text-xs font-semibold text-ink-muted">Status</label>
                    <select
                      name="status"
                      defaultValue={enq.status}
                      className="w-full border border-ink px-3 py-2 text-sm bg-paper"
                    >
                      <option value="new">New</option>
                      <option value="contacted">Contacted</option>
                      <option value="demo_booked">Demo booked</option>
                      <option value="admitted">Admitted</option>
                      <option value="closed">Closed</option>
                    </select>
                  </AdminActionForm>

                  <AdminActionForm action={addEnquiryNoteAction} submitLabel="Add note">
                    <input type="hidden" name="enquiry_id" value={enq.id} />
                    <label className="block text-xs font-semibold text-ink-muted">Staff note</label>
                    <input
                      type="text"
                      name="note"
                      required
                      placeholder="Follow-up note..."
                      className="w-full border border-ink px-3 py-2 text-sm bg-paper"
                    />
                  </AdminActionForm>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
