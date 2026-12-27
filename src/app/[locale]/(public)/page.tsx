import { MessageCircle, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DbUnconfiguredBanner, EmptyNotice } from '@/components/StateNotice';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import {
  getConsentedPublicResults,
  getPublicNotices,
  getPublishedBatches,
  getPublishedCourses,
  getSiteSettings
} from '@/lib/data';
import {
  buildTelHref,
  buildWhatsAppHref,
  formatDateIndian,
  formatINRFromPaise,
  formatTime12h,
  weekdayLabel
} from '@/lib/format';
import { pickLocalizedText } from '@/lib/i18n-text';
import { buildEducationalOrganizationJsonLd, buildPublicMetadata } from '@/lib/seo';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const { data: settings } = await getSiteSettings();
  const centreName = pickLocalizedText(settings?.centre_name, locale, '[Coaching Centre Name]');
  const scope = pickLocalizedText(
    settings?.tagline_scope,
    locale,
    '[Subjects / Exams] coaching for [Classes]'
  );

  return buildPublicMetadata({
    locale,
    path: '',
    title: `${centreName} — ${settings?.city_state || '[City, State]'}`,
    description: `${scope} at ${settings?.city_state || '[City, State]'}. View courses, batch timings, fees, consented results, and book a demo class.`
  });
}

export default async function HomePage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const tHome = await getTranslations('home');
  const tCommon = await getTranslations('common');
  const tBrand = await getTranslations('brand');

  const [settingsRes, coursesRes, batchesRes, resultsRes, noticesRes] = await Promise.all([
    getSiteSettings(),
    getPublishedCourses(),
    getPublishedBatches(),
    getConsentedPublicResults(),
    getPublicNotices(3)
  ]);

  const settings = settingsRes.data;
  const dbConfigured = settingsRes.configured;
  const centreName = pickLocalizedText(settings?.centre_name, locale, tBrand('fallbackName'));
  const cityState = settings?.city_state || tBrand('fallbackCity');
  const heroHeadline = pickLocalizedText(settings?.tagline_scope, locale, tHome('headlineFallback'));

  const upcomingBatches = batchesRes.data.slice(0, 5);
  const nextBatchDate = upcomingBatches[0]?.start_date ?? null;
  const courses = coursesRes.data.slice(0, 6);
  const results = resultsRes.data.slice(0, 6);
  const notices = noticesRes.data;

  const telHref = buildTelHref(settings?.phone_e164 || '');
  const waHref = buildWhatsAppHref(
    settings?.whatsapp_e164 || '',
    `Hello ${centreName}, I would like to enquire about upcoming batches.`
  );

  const jsonLd = buildEducationalOrganizationJsonLd(settings, locale);

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {!dbConfigured && (
        <div className="max-w-6xl mx-auto px-4 pt-5">
          <DbUnconfiguredBanner />
        </div>
      )}

      {/* Hero: Lead directly with What, For Whom, Where, and Next Batch Date */}
      <section className="border-b border-rule">
        <div className="max-w-6xl mx-auto px-4 py-8 md:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-7 space-y-4">
            <div className="inline-block bg-marigold text-ink text-xs font-bold px-2.5 py-1 tabular-nums">
              {nextBatchDate
                ? `${tHome('nextBatch')}: ${formatDateIndian(nextBatchDate, locale)}`
                : tHome('nextBatchPending')}
            </div>

            <h1 className="font-heading font-bold text-3xl sm:text-4xl md:text-[42px] leading-[1.15] tracking-tight text-ink">
              {heroHeadline}
            </h1>

            <p className="text-base sm:text-lg text-ink-muted max-w-2xl leading-relaxed">
              {tHome('locationLine', { city: cityState })}
            </p>

            <div className="pt-2 flex flex-col sm:flex-row sm:flex-wrap gap-2.5">
              <Link
                href="/enquire?type=demo_class"
                className="bg-bottle text-white text-center font-semibold text-base px-6 py-3 hover:bg-bottle-dark"
              >
                {tHome('bookDemo')}
              </Link>
              <Link
                href="/batches"
                className="border border-ink text-ink text-center font-semibold text-base px-5 py-3 hover:bg-paper-tint"
              >
                {tHome('viewBatches')}
              </Link>
              <div className="grid grid-cols-2 sm:flex gap-2">
                {telHref ? (
                  <a
                    href={telHref}
                    className="border border-ink text-ink font-semibold text-sm px-4 py-3 inline-flex items-center justify-center gap-1.5 hover:bg-paper-tint"
                  >
                    <Phone size={15} aria-hidden="true" />
                    {tHome('call')}
                  </a>
                ) : (
                  <Link
                    href="/contact"
                    className="border border-rule text-ink-muted font-semibold text-sm px-4 py-3 inline-flex items-center justify-center gap-1.5 hover:bg-paper-tint"
                  >
                    <Phone size={15} aria-hidden="true" />
                    {tHome('call')}
                  </Link>
                )}
                {waHref ? (
                  <a
                    href={waHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="border border-bottle text-bottle font-semibold text-sm px-4 py-3 inline-flex items-center justify-center gap-1.5 hover:bg-bottle-tint"
                  >
                    <MessageCircle size={15} aria-hidden="true" />
                    {tHome('whatsapp')}
                  </a>
                ) : (
                  <Link
                    href="/contact"
                    className="border border-rule text-ink-muted font-semibold text-sm px-4 py-3 inline-flex items-center justify-center gap-1.5 hover:bg-paper-tint"
                  >
                    <MessageCircle size={15} aria-hidden="true" />
                    {tHome('whatsapp')}
                  </Link>
                )}
              </div>
            </div>
          </div>

          {/* Real Classroom Photograph Slot (no stock illustrations) */}
          <div className="lg:col-span-5">
            <div className="border border-dashed border-ink-muted bg-paper-tint px-5 py-10 md:py-14 space-y-2">
              <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                {tHome('classroomPhotoLabel')}
              </div>
              <p className="text-sm text-ink-muted leading-relaxed">
                {tHome('classroomPhotoNote')}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming Batches Prospectus Table */}
      <section className="border-b border-rule">
        <div className="max-w-6xl mx-auto px-4 py-10">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <h2 className="font-heading font-bold text-2xl text-ink">
              {tHome('upcomingBatches')}
            </h2>
            <Link
              href="/batches"
              className="text-sm font-semibold text-bottle underline underline-offset-4 shrink-0"
            >
              {tHome('viewAll')}
            </Link>
          </div>

          {upcomingBatches.length === 0 ? (
            <EmptyNotice message={tHome('noBatches')} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-base min-w-[560px]">
                <thead>
                  <tr className="border-b-2 border-ink text-xs uppercase tracking-wider text-ink-muted">
                    <th className="py-2.5 pr-4 font-semibold">{tHome('tableCourse')}</th>
                    <th className="py-2.5 px-3 font-semibold">{tHome('tableStart')}</th>
                    <th className="py-2.5 px-3 font-semibold">{tHome('tableMode')}</th>
                    <th className="py-2.5 pl-3 font-semibold text-right">{tHome('tableFee')}</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {upcomingBatches.map((batch) => {
                    const firstSlots = (batch.schedules ?? []).slice(0, 2);
                    return (
                      <tr key={batch.id} className="border-b border-rule align-top">
                        <td className="py-3.5 pr-4">
                          <div className="font-semibold text-ink">
                            {pickLocalizedText(batch.name, locale)}
                          </div>
                          {batch.course && (
                            <Link
                              href={`/courses/${batch.course.slug}`}
                              className="text-sm text-bottle hover:underline"
                            >
                              {pickLocalizedText(batch.course.title, locale)}
                            </Link>
                          )}
                          {firstSlots.length > 0 && (
                            <div className="text-xs text-ink-muted mt-1">
                              {firstSlots
                                .map(
                                  (slot) =>
                                    `${weekdayLabel(slot.weekday, locale)} ${formatTime12h(slot.start_time)}–${formatTime12h(slot.end_time)}`
                                )
                                .join(' · ')}
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap text-sm">
                          {formatDateIndian(batch.start_date, locale)}
                        </td>
                        <td className="py-3.5 px-3 whitespace-nowrap text-sm">
                          {tCommon(batch.mode)}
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
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>

      {/* Courses Offered (Left-aligned ruled list, NOT identical 3-card row) */}
      <section className="border-b border-rule bg-paper-tint">
        <div className="max-w-6xl mx-auto px-4 py-10">
          <div className="flex items-baseline justify-between gap-4 mb-5">
            <h2 className="font-heading font-bold text-2xl text-ink">{tHome('coursesTitle')}</h2>
            <Link
              href="/courses"
              className="text-sm font-semibold text-bottle underline underline-offset-4 shrink-0"
            >
              {tHome('viewAll')}
            </Link>
          </div>

          {courses.length === 0 ? (
            <EmptyNotice message="No courses published yet." />
          ) : (
            <div className="divide-y divide-rule border-t border-b border-rule bg-paper">
              {courses.map((course) => (
                <div
                  key={course.id}
                  className="p-4 sm:p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-baseline"
                >
                  <div className="md:col-span-4">
                    <Link
                      href={`/courses/${course.slug}`}
                      className="font-heading font-bold text-lg text-ink hover:text-bottle hover:underline"
                    >
                      {pickLocalizedText(course.title, locale)}
                    </Link>
                    <div className="text-xs text-ink-muted mt-0.5">
                      {course.target_classes} · {course.exam_focus}
                    </div>
                  </div>
                  <p className="md:col-span-6 text-sm sm:text-base text-ink-muted">
                    {pickLocalizedText(course.summary, locale)}
                  </p>
                  <div className="md:col-span-2 md:text-right">
                    <Link
                      href={`/courses/${course.slug}`}
                      className="text-sm font-semibold text-bottle underline underline-offset-4"
                    >
                      {tCommon('viewDetails')}
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Split band: Consented Results + Latest Notice Board (varied layout) */}
      <section className="border-b border-rule">
        <div className="max-w-6xl mx-auto px-4 py-10 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-heading font-bold text-2xl text-ink">
                {tHome('resultsTitle')}
              </h2>
              <Link
                href="/results"
                className="text-sm font-semibold text-bottle underline underline-offset-4 shrink-0"
              >
                {tHome('viewAll')}
              </Link>
            </div>

            {results.length === 0 ? (
              <EmptyNotice message={tHome('resultsConsentNote')} />
            ) : (
              <table className="w-full text-left border-collapse text-sm sm:text-base">
                <thead>
                  <tr className="border-b-2 border-ink text-xs uppercase tracking-wider text-ink-muted">
                    <th className="py-2 pr-3">Student</th>
                    <th className="py-2 px-3">Exam</th>
                    <th className="py-2 pl-3 text-right">Score</th>
                  </tr>
                </thead>
                <tbody className="tabular-nums">
                  {results.map((r) => (
                    <tr key={r.id} className="border-b border-rule">
                      <td className="py-2.5 pr-3 font-semibold text-ink">{r.display_name}</td>
                      <td className="py-2.5 px-3 text-ink-muted">
                        {r.exam_name} ({r.exam_year})
                      </td>
                      <td className="py-2.5 pl-3 text-right font-semibold text-bottle">
                        {r.score_label}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="lg:col-span-5 space-y-4">
            <div className="flex items-baseline justify-between gap-4">
              <h2 className="font-heading font-bold text-2xl text-ink">
                {tHome('noticesTitle')}
              </h2>
              <Link
                href="/notices"
                className="text-sm font-semibold text-bottle underline underline-offset-4 shrink-0"
              >
                {tHome('viewAll')}
              </Link>
            </div>

            {notices.length === 0 ? (
              <EmptyNotice message={tHome('noNotices')} />
            ) : (
              <ul className="divide-y divide-rule border-t border-b border-rule">
                {notices.map((notice) => (
                  <li key={notice.id} className="py-3 space-y-1">
                    <div className="font-semibold text-ink">
                      {pickLocalizedText(notice.title, locale)}
                    </div>
                    <div className="text-xs text-ink-muted">
                      {formatDateIndian(notice.published_at, locale)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Direct Enquiry Band */}
      <section className="max-w-6xl mx-auto px-4 py-10">
        <div className="border-l-4 border-marigold bg-paper-tint p-6 md:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="font-heading font-bold text-2xl text-ink">
              {tHome('enquireBandTitle')}
            </h2>
            <p className="text-base text-ink-muted">{tHome('enquireBandText')}</p>
          </div>
          <Link
            href="/enquire"
            className="bg-bottle text-white font-semibold text-base px-6 py-3 text-center shrink-0 hover:bg-bottle-dark"
          >
            {tHome('bookDemo')}
          </Link>
        </div>
      </section>
    </div>
  );
}
