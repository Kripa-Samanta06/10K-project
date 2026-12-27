import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { getTranslations } from 'next-intl/server';
import { EmptyNotice } from '@/components/StateNotice';
import { YouTubeFacade } from '@/components/YouTubeFacade';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import {
  getCourseBySlug,
  getFreeSampleLectures,
  getPublishedBatches
} from '@/lib/data';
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
  params: Promise<{ locale: string; slug: string }>;
}): Promise<Metadata> {
  const { locale: raw, slug } = await params;
  const locale = raw as AppLocale;
  const { data: course } = await getCourseBySlug(slug);
  return buildPublicMetadata({
    locale,
    path: `/courses/${slug}`,
    title: course ? pickLocalizedText(course.title, locale) : 'Course',
    description: course ? pickLocalizedText(course.summary, locale) : 'Course details and batches.'
  });
}

export default async function CourseDetailPage({
  params
}: {
  params: Promise<{ locale: string; slug: string }>;
}) {
  const { locale: raw, slug } = await params;
  const locale = raw as AppLocale;
  const t = await getTranslations('courses');
  const tCommon = await getTranslations('common');

  const { configured, data: course } = await getCourseBySlug(slug);
  if (!configured || !course) {
    notFound();
  }

  const [batchesRes, lecturesRes] = await Promise.all([
    getPublishedBatches(course.id),
    getFreeSampleLectures(course.id)
  ]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-10">
      <header className="space-y-3 border-b border-rule pb-6">
        <Link href="/courses" className="text-sm font-semibold text-bottle hover:underline">
          ← {t('title')}
        </Link>
        <h1 className="font-heading font-bold text-3xl sm:text-4xl text-ink">
          {pickLocalizedText(course.title, locale)}
        </h1>
        <p className="text-base sm:text-lg text-ink-muted max-w-3xl">
          {pickLocalizedText(course.summary, locale)}
        </p>

        <dl className="pt-3 grid grid-cols-2 sm:grid-cols-4 gap-4 text-sm border-t border-rule">
          <div>
            <dt className="text-ink-muted">{t('classes')}</dt>
            <dd className="font-semibold text-ink">{course.target_classes}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">{t('examFocus')}</dt>
            <dd className="font-semibold text-ink">{course.exam_focus}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">{t('medium')}</dt>
            <dd className="font-semibold text-ink">{course.medium.join(', ')}</dd>
          </div>
          <div>
            <dt className="text-ink-muted">{t('duration')}</dt>
            <dd className="font-semibold text-ink">
              {pickLocalizedText(course.duration_label, locale, tCommon('tbd'))}
            </dd>
          </div>
        </dl>
      </header>

      {pickLocalizedText(course.description, locale) && (
        <section className="max-w-3xl space-y-2">
          <p className="text-base text-ink whitespace-pre-line leading-relaxed">
            {pickLocalizedText(course.description, locale)}
          </p>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="font-heading font-bold text-2xl text-ink">{t('linkedBatches')}</h2>
        {batchesRes.data.length === 0 ? (
          <EmptyNotice message={t('noLinkedBatches')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm sm:text-base min-w-[540px]">
              <thead>
                <tr className="border-b-2 border-ink text-xs uppercase tracking-wider text-ink-muted">
                  <th className="py-2 pr-3">Batch</th>
                  <th className="py-2 px-3">Start</th>
                  <th className="py-2 px-3">Schedule</th>
                  <th className="py-2 pl-3 text-right">Fee</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {batchesRes.data.map((batch) => (
                  <tr key={batch.id} className="border-b border-rule align-top">
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-ink">{pickLocalizedText(batch.name, locale)}</div>
                      <div className="text-xs text-ink-muted">
                        {batch.code} · {tCommon(batch.mode)}
                      </div>
                    </td>
                    <td className="py-3 px-3 whitespace-nowrap">
                      {formatDateIndian(batch.start_date, locale)}
                    </td>
                    <td className="py-3 px-3">
                      {(batch.schedules ?? []).length === 0
                        ? tCommon('tbd')
                        : (batch.schedules ?? [])
                            .map(
                              (s) =>
                                `${weekdayLabel(s.weekday, locale)} ${formatTime12h(s.start_time)}–${formatTime12h(s.end_time)}`
                            )
                            .join(', ')}
                    </td>
                    <td className="py-3 pl-3 text-right font-semibold whitespace-nowrap">
                      {formatINRFromPaise(batch.fee_summary_paise)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {lecturesRes.data.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-heading font-bold text-2xl text-ink">{t('freeLessons')}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {lecturesRes.data.map((lec) => (
              <YouTubeFacade
                key={lec.id}
                videoId={lec.external_video_id}
                title={pickLocalizedText(lec.title, locale)}
              />
            ))}
          </div>
        </section>
      )}

      <div>
        <Link
          href={`/enquire?courseId=${course.id}&type=demo_class`}
          className="inline-block bg-bottle text-white font-semibold px-6 py-3 hover:bg-bottle-dark"
        >
          {t('enquireCourse')}
        </Link>
      </div>
    </div>
  );
}
