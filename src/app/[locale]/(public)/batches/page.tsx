import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DbUnconfiguredBanner, EmptyNotice } from '@/components/StateNotice';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getPublishedBatches } from '@/lib/data';
import {
  formatDateIndian,
  formatINRFromPaise,
  formatTime12h,
  weekdayLabel
} from '@/lib/format';
import { pickLocalizedText } from '@/lib/i18n-text';
import { buildPublicMetadata } from '@/lib/seo';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  return buildPublicMetadata({
    locale: raw as AppLocale,
    path: '/batches',
    title: 'Batch Timings & Upcoming Dates',
    description: 'Master timetable of upcoming coaching batches, weekly schedules, modes, and fees.'
  });
}

export default async function BatchesPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const t = await getTranslations('batches');
  const tCommon = await getTranslations('common');
  const { configured, data: batches } = await getPublishedBatches();

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <header className="space-y-2 border-b border-rule pb-5">
        <h1 className="font-heading font-bold text-3xl text-ink">{t('title')}</h1>
        <p className="text-base text-ink-muted max-w-2xl">{t('subtitle')}</p>
      </header>

      {!configured && <DbUnconfiguredBanner />}

      {batches.length === 0 ? (
        <EmptyNotice message={t('empty')} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm sm:text-base min-w-[680px]">
            <thead>
              <tr className="border-b-2 border-ink text-xs uppercase tracking-wider text-ink-muted">
                <th className="py-2.5 pr-3">{t('code')}</th>
                <th className="py-2.5 px-3">{t('start')}</th>
                <th className="py-2.5 px-3">{t('schedule')}</th>
                <th className="py-2.5 px-3">{t('room')}</th>
                <th className="py-2.5 pl-3 text-right">{t('fee')}</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {batches.map((batch) => (
                <tr key={batch.id} className="border-b border-rule align-top">
                  <td className="py-3.5 pr-3">
                    <div className="font-semibold text-ink">
                      {pickLocalizedText(batch.name, locale)}
                    </div>
                    <div className="text-xs text-ink-muted">
                      {batch.code} · {tCommon(batch.mode)} ·{' '}
                      {batch.is_open_for_admission
                        ? tCommon('openAdmission')
                        : tCommon('closedAdmission')}
                    </div>
                    {batch.course && (
                      <Link
                        href={`/courses/${batch.course.slug}`}
                        className="text-xs font-semibold text-bottle hover:underline"
                      >
                        {pickLocalizedText(batch.course.title, locale)}
                      </Link>
                    )}
                  </td>
                  <td className="py-3.5 px-3 whitespace-nowrap">
                    {formatDateIndian(batch.start_date, locale)}
                  </td>
                  <td className="py-3.5 px-3">
                    {(batch.schedules ?? []).length === 0 ? (
                      <span className="text-ink-muted">{tCommon('tbd')}</span>
                    ) : (
                      <ul className="space-y-0.5 text-sm">
                        {(batch.schedules ?? []).map((slot) => (
                          <li key={slot.id}>
                            <span className="font-semibold">
                              {weekdayLabel(slot.weekday, locale)}
                            </span>{' '}
                            {formatTime12h(slot.start_time)}–{formatTime12h(slot.end_time)} (
                            {pickLocalizedText(slot.subject, locale)})
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="py-3.5 px-3 text-ink-muted">
                    {batch.room_label || tCommon('tbd')}
                  </td>
                  <td className="py-3.5 pl-3 text-right whitespace-nowrap">
                    <div className="font-semibold text-ink">
                      {formatINRFromPaise(batch.fee_summary_paise)}
                    </div>
                    {batch.installment_available && (
                      <div className="text-xs text-ink-muted">
                        {tCommon('installmentsAvailable')}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
