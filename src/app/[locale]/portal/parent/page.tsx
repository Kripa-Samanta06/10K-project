import { getTranslations } from 'next-intl/server';
import { EmptyNotice } from '@/components/StateNotice';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getAuthContext } from '@/lib/auth';
import { formatINRFromPaise, formatTime12h } from '@/lib/format';
import { pickLocalizedText } from '@/lib/i18n-text';
import { getParentLinkedStudents, type LinkedStudent } from '@/lib/portal-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function ParentDashboardPage({
  params,
  searchParams
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ childId?: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const sp = await searchParams;
  const t = await getTranslations('portal');
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let children: LinkedStudent[] = [];
  if (auth.configured && auth.userId) {
    children = await getParentLinkedStudents(auth.userId);
  }

  const activeChild =
    children.find((c) => c.id === sp.childId) ?? children[0] ?? null;

  let duePaise = 0;
  let dueCount = 0;
  let todaySlots: Array<{ start_time: string; end_time: string; subject: { en?: string; hi?: string; bn?: string } }> = [];
  let notices: Array<{ id: string; title: { en?: string; hi?: string; bn?: string }; published_at: string }> = [];
  let attPresent = 0;
  let attTotal = 0;
  let latestScore = '-- / --';

  if (supabase && activeChild) {
    const todayWeekday = new Date().getDay();
    const { data: enrolls } = await supabase
      .from('enrollments')
      .select('batch_id')
      .eq('student_id', activeChild.id)
      .eq('status', 'active');

    const batchIds = (enrolls ?? []).map((e) => e.batch_id as string);

    const [feeRes, attRes, attemptRes, schedRes, noticeRes] = await Promise.all([
      supabase
        .from('fee_installments')
        .select('amount_paise, paid_paise, status')
        .eq('student_id', activeChild.id)
        .in('status', ['pending', 'partial', 'overdue']),
      supabase
        .from('attendance_records')
        .select('status')
        .eq('student_id', activeChild.id),
      supabase
        .from('test_attempts')
        .select('score, max_score')
        .eq('student_id', activeChild.id)
        .in('status', ['submitted', 'auto_submitted', 'graded'])
        .order('submitted_at', { ascending: false })
        .limit(1)
        .maybeSingle<{ score: number | null; max_score: number }>(),
      batchIds.length > 0
        ? supabase
            .from('batch_schedules')
            .select('start_time, end_time, subject')
            .in('batch_id', batchIds)
            .eq('weekday', todayWeekday)
            .order('start_time', { ascending: true })
        : Promise.resolve({ data: [] }),
      batchIds.length > 0
        ? supabase
            .from('notices')
            .select('id, title, published_at')
            .eq('is_published', true)
            .or(`scope.eq.portal_all,batch_id.in.(${batchIds.join(',')})`)
            .order('published_at', { ascending: false })
            .limit(3)
        : Promise.resolve({ data: [] })
    ]);

    for (const f of feeRes.data ?? []) {
      duePaise += Math.max(0, Number(f.amount_paise) - Number(f.paid_paise));
      dueCount += 1;
    }
    const attRows = attRes.data ?? [];
    attTotal = attRows.length;
    attPresent = attRows.filter((r) => r.status === 'present' || r.status === 'late').length;
    if (attemptRes.data) {
      latestScore = `${attemptRes.data.score ?? 0} / ${attemptRes.data.max_score}`;
    }
    todaySlots = (schedRes.data ?? []) as typeof todaySlots;
    notices = (noticeRes.data ?? []) as typeof notices;
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">{t('parentTitle')}</h1>
      </header>

      {/* Sibling switcher */}
      <section className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
          {t('viewingChild')}
        </div>
        {children.length === 0 ? (
          <EmptyNotice message="No linked students found for this account yet. Ask the admin to link your child in Admin → Users." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {children.map((child) => {
              const selected = child.id === activeChild?.id;
              return (
                <Link
                  key={child.id}
                  href={`/portal/parent?childId=${child.id}`}
                  className={`border px-3.5 py-2.5 text-left ${
                    selected
                      ? 'bg-bottle text-white border-bottle font-semibold'
                      : 'bg-paper text-ink border-rule hover:border-ink'
                  }`}
                >
                  <div>{child.full_name}</div>
                  <div className={`text-xs ${selected ? 'opacity-90' : 'text-ink-muted'}`}>
                    {child.current_class} · {child.admission_no}
                  </div>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {/* 1. Today's classes */}
      <section className="border-t border-rule pt-4 space-y-2.5">
        <h2 className="font-heading font-bold text-lg text-ink">{t('todaysClasses')}</h2>
        {todaySlots.length === 0 ? (
          <EmptyNotice message={t('noClassesToday')} />
        ) : (
          <table className="w-full text-left border-collapse text-sm sm:text-base tabular-nums">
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

      {/* 2. Fee dues */}
      <section className="border-t border-rule pt-4 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">{t('feeDue')}</div>
            <div className="font-heading font-bold text-2xl text-ink tabular-nums">
              {formatINRFromPaise(duePaise)}
            </div>
            <div className="text-xs text-ink-muted">
              {dueCount === 0 ? t('noFeeDue') : `${dueCount} pending instalment(s)`}
            </div>
          </div>
          {duePaise > 0 && (
            <span className="bg-marigold text-ink text-xs font-bold px-2 py-0.5 uppercase">Due</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={activeChild ? `/portal/parent/fees?childId=${activeChild.id}` : '/portal/parent/fees'}
            className="bg-bottle text-white font-semibold text-sm px-4 py-2.5"
          >
            {t('payNow')} / {t('receipts')}
          </Link>
        </div>
      </section>

      {/* 3. Notices */}
      <section className="border-t border-rule pt-4 space-y-2.5">
        <h2 className="font-heading font-bold text-lg text-ink">{t('notices')}</h2>
        {notices.length === 0 ? (
          <EmptyNotice message={t('noNotices')} />
        ) : (
          <ul className="divide-y divide-rule border-t border-b border-rule">
            {notices.map((n) => (
              <li key={n.id} className="py-2.5 font-medium text-sm">
                {pickLocalizedText(n.title, locale)}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 4. Compact links row */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
        <Link
          href={activeChild ? `/portal/parent/attendance?childId=${activeChild.id}` : '/portal/parent/attendance'}
          className="border border-rule p-3 hover:border-ink"
        >
          <div className="text-xs text-ink-muted">{t('attendance')}</div>
          <div className="font-heading font-bold text-lg tabular-nums">{attPresent} / {attTotal}</div>
        </Link>
        <Link
          href={activeChild ? `/portal/parent/progress?childId=${activeChild.id}` : '/portal/parent/progress'}
          className="border border-rule p-3 hover:border-ink"
        >
          <div className="text-xs text-ink-muted">{t('progress')}</div>
          <div className="font-heading font-bold text-lg tabular-nums">{latestScore}</div>
        </Link>
        <Link
          href={activeChild ? `/portal/parent/fees?childId=${activeChild.id}` : '/portal/parent/fees'}
          className="border border-rule p-3 hover:border-ink"
        >
          <div className="text-xs text-ink-muted">{t('receipts')}</div>
          <div className="text-sm font-semibold text-bottle mt-1">PDF →</div>
        </Link>
        <Link
          href={activeChild ? `/portal/parent/consents?childId=${activeChild.id}` : '/portal/parent/consents'}
          className="border border-rule p-3 hover:border-ink"
        >
          <div className="text-xs text-ink-muted">{t('consents')}</div>
          <div className="text-sm font-semibold text-bottle mt-1">Manage →</div>
        </Link>
      </section>
    </div>
  );
}
