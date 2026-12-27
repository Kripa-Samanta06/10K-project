import { getTranslations } from 'next-intl/server';
import { EmptyNotice } from '@/components/StateNotice';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getAuthContext } from '@/lib/auth';
import { formatTime12h } from '@/lib/format';
import { pickLocalizedText } from '@/lib/i18n-text';
import { getStudentForProfile } from '@/lib/portal-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function StudentDashboardPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const t = await getTranslations('portal');
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let todaySlots: Array<{ start_time: string; end_time: string; subject: { en?: string; hi?: string; bn?: string } }> = [];
  let notices: Array<{ id: string; title: { en?: string; hi?: string; bn?: string } }> = [];
  let activeTests: Array<{ id: string; title: { en?: string; hi?: string; bn?: string }; duration_minutes: number }> = [];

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
        const [sRes, nRes, tRes] = await Promise.all([
          supabase
            .from('batch_schedules')
            .select('start_time, end_time, subject')
            .in('batch_id', batchIds)
            .eq('weekday', new Date().getDay())
            .order('start_time', { ascending: true }),
          supabase
            .from('notices')
            .select('id, title')
            .eq('is_published', true)
            .or(`scope.eq.portal_all,batch_id.in.(${batchIds.join(',')})`)
            .order('published_at', { ascending: false })
            .limit(3),
          supabase
            .from('tests')
            .select('id, title, duration_minutes')
            .in('batch_id', batchIds)
            .eq('status', 'published')
            .order('window_start_at', { ascending: false })
            .limit(5)
        ]);
        todaySlots = (sRes.data ?? []) as typeof todaySlots;
        notices = (nRes.data ?? []) as typeof notices;
        activeTests = (tRes.data ?? []) as typeof activeTests;
      }
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="font-heading font-bold text-2xl text-ink">{t('studentTitle')}</h1>

      {/* Today's classes */}
      <section className="space-y-2.5">
        <h2 className="font-heading font-bold text-lg">{t('todaysClasses')}</h2>
        {todaySlots.length === 0 ? (
          <EmptyNotice message={t('noClassesToday')} />
        ) : (
          <table className="w-full text-left border-collapse text-sm tabular-nums">
            <tbody>
              {todaySlots.map((slot, i) => (
                <tr key={i} className="border-b border-rule">
                  <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">
                    {formatTime12h(slot.start_time)}–{formatTime12h(slot.end_time)}
                  </td>
                  <td className="py-2.5 pl-3">{pickLocalizedText(slot.subject, locale)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Active tests */}
      <section className="border-t border-rule pt-4 space-y-2.5">
        <h2 className="font-heading font-bold text-lg">{t('tests')}</h2>
        {activeTests.length === 0 ? (
          <EmptyNotice message="No active online tests right now." />
        ) : (
          <ul className="divide-y divide-rule border-t border-b border-rule">
            {activeTests.map((test) => (
              <li key={test.id} className="py-3 flex items-center justify-between gap-3">
                <div>
                  <div className="font-semibold text-sm">{pickLocalizedText(test.title, locale)}</div>
                  <div className="text-xs text-ink-muted">{test.duration_minutes} mins</div>
                </div>
                <Link
                  href={`/portal/student/tests/${test.id}`}
                  className="bg-bottle text-white text-xs font-semibold px-3 py-2"
                >
                  {t('startTest')}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Notices */}
      <section className="border-t border-rule pt-4 space-y-2.5">
        <h2 className="font-heading font-bold text-lg">{t('notices')}</h2>
        {notices.length === 0 ? (
          <EmptyNotice message={t('noNotices')} />
        ) : (
          <ul className="divide-y divide-rule border-t border-b border-rule">
            {notices.map((n) => (
              <li key={n.id} className="py-2.5 text-sm font-medium">
                {pickLocalizedText(n.title, locale)}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Quick navigation */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 text-sm font-semibold">
        <Link href="/portal/student/materials" className="border border-rule p-3 hover:border-bottle hover:text-bottle">
          {t('materials')} →
        </Link>
        <Link href="/portal/student/lectures" className="border border-rule p-3 hover:border-bottle hover:text-bottle">
          {t('lectures')} →
        </Link>
        <Link href="/portal/student/tests" className="border border-rule p-3 hover:border-bottle hover:text-bottle">
          {t('tests')} →
        </Link>
        <Link href="/portal/student/progress" className="border border-rule p-3 hover:border-bottle hover:text-bottle">
          {t('progress')} →
        </Link>
      </section>
    </div>
  );
}
