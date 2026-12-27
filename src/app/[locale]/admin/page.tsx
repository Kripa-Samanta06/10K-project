import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function AdminOverviewPage() {
  const t = await getTranslations('admin');
  const supabase = await createSupabaseServerClient();

  let counts = {
    newEnquiries: 0,
    courses: 0,
    batches: 0,
    notices: 0,
    openRequests: 0
  };

  if (supabase) {
    const [e, c, b, n, r] = await Promise.all([
      supabase.from('enquiries').select('*', { count: 'exact', head: true }).eq('status', 'new'),
      supabase.from('courses').select('*', { count: 'exact', head: true }),
      supabase.from('batches').select('*', { count: 'exact', head: true }),
      supabase.from('notices').select('*', { count: 'exact', head: true }),
      supabase
        .from('data_requests')
        .select('*', { count: 'exact', head: true })
        .in('status', ['received', 'verifying_identity', 'in_progress'])
    ]);
    counts = {
      newEnquiries: e.count ?? 0,
      courses: c.count ?? 0,
      batches: b.count ?? 0,
      notices: n.count ?? 0,
      openRequests: r.count ?? 0
    };
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading font-bold text-2xl text-ink">{t('overview')}</h1>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-base max-w-2xl">
          <thead>
            <tr className="border-b-2 border-ink text-xs uppercase tracking-wider text-ink-muted">
              <th className="py-2 pr-4">Area</th>
              <th className="py-2 px-4 text-right">Count</th>
              <th className="py-2 pl-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            <tr className="border-b border-rule">
              <td className="py-3 pr-4 font-medium">New enquiries</td>
              <td className="py-3 px-4 text-right font-bold">{counts.newEnquiries}</td>
              <td className="py-3 pl-4 text-right">
                <Link href="/admin/enquiries" className="text-bottle font-semibold underline">
                  Manage
                </Link>
              </td>
            </tr>
            <tr className="border-b border-rule">
              <td className="py-3 pr-4 font-medium">Courses</td>
              <td className="py-3 px-4 text-right font-bold">{counts.courses}</td>
              <td className="py-3 pl-4 text-right">
                <Link href="/admin/courses" className="text-bottle font-semibold underline">
                  Manage
                </Link>
              </td>
            </tr>
            <tr className="border-b border-rule">
              <td className="py-3 pr-4 font-medium">Batches</td>
              <td className="py-3 px-4 text-right font-bold">{counts.batches}</td>
              <td className="py-3 pl-4 text-right">
                <Link href="/admin/batches" className="text-bottle font-semibold underline">
                  Manage
                </Link>
              </td>
            </tr>
            <tr className="border-b border-rule">
              <td className="py-3 pr-4 font-medium">Notices</td>
              <td className="py-3 px-4 text-right font-bold">{counts.notices}</td>
              <td className="py-3 pl-4 text-right">
                <Link href="/admin/notices" className="text-bottle font-semibold underline">
                  Manage
                </Link>
              </td>
            </tr>
            <tr className="border-b border-rule">
              <td className="py-3 pr-4 font-medium">Open DPDP requests</td>
              <td className="py-3 px-4 text-right font-bold">{counts.openRequests}</td>
              <td className="py-3 pl-4 text-right">
                <Link href="/admin/consents" className="text-bottle font-semibold underline">
                  Review
                </Link>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <p className="text-sm text-ink-muted border-l-4 border-bottle bg-paper-tint px-4 py-3">
        {t('phase2Note')}
      </p>
    </div>
  );
}
