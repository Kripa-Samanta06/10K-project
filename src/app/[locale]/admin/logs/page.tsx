import { EmptyNotice } from '@/components/StateNotice';
import { createSupabaseServerClient } from '@/lib/supabase/server';

interface NotificationLogRow {
  id: string;
  channel: string;
  template_key: string;
  recipient_redacted: string;
  status: string;
  error_message: string | null;
  created_at: string;
}

interface AuditLogRow {
  id: number;
  action: string;
  target_table: string;
  target_id: string;
  created_at: string;
}

export default async function AdminLogsPage() {
  const supabase = await createSupabaseServerClient();
  let notifications: NotificationLogRow[] = [];
  let audits: AuditLogRow[] = [];

  if (supabase) {
    const [nRes, aRes] = await Promise.all([
      supabase
        .from('notification_log')
        .select('id, channel, template_key, recipient_redacted, status, error_message, created_at')
        .order('created_at', { ascending: false })
        .limit(50)
        .returns<NotificationLogRow[]>(),
      supabase
        .from('admin_audit_logs')
        .select('id, action, target_table, target_id, created_at')
        .order('created_at', { ascending: false })
        .limit(50)
        .returns<AuditLogRow[]>()
    ]);
    notifications = nRes.data ?? [];
    audits = aRes.data ?? [];
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Notification & Audit Logs</h1>
        <p className="text-sm text-ink-muted">
          Recipients are redacted for privacy. Audit logs are append-only at the database level.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-heading font-bold text-lg">Notification delivery log</h2>
        {notifications.length === 0 ? (
          <EmptyNotice message="No notifications logged yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs sm:text-sm">
              <thead>
                <tr className="border-b-2 border-ink uppercase text-ink-muted">
                  <th className="py-2 pr-3">Channel</th>
                  <th className="py-2 px-3">Template</th>
                  <th className="py-2 px-3">Recipient</th>
                  <th className="py-2 pl-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {notifications.map((n) => (
                  <tr key={n.id} className="border-b border-rule">
                    <td className="py-2 pr-3 font-semibold">{n.channel}</td>
                    <td className="py-2 px-3">{n.template_key}</td>
                    <td className="py-2 px-3 font-mono">{n.recipient_redacted}</td>
                    <td className="py-2 pl-3">{n.status}{n.error_message ? ` (${n.error_message})` : ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-heading font-bold text-lg">Admin audit log</h2>
        {audits.length === 0 ? (
          <EmptyNotice message="No admin actions logged yet." />
        ) : (
          <div className="divide-y divide-rule border-t border-b border-rule text-sm">
            {audits.map((a) => (
              <div key={a.id} className="py-2.5 flex flex-wrap justify-between gap-2">
                <span><strong>{a.action}</strong> on {a.target_table} ({a.target_id.slice(0, 8)})</span>
                <span className="text-xs text-ink-muted">{a.created_at}</span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
