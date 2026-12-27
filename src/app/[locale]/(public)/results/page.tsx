import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DbUnconfiguredBanner, EmptyNotice } from '@/components/StateNotice';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import {
  getConsentedPublicResults,
  getConsentedPublicTestimonials
} from '@/lib/data';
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
    path: '/results',
    title: 'Consented Results & Testimonials',
    description: 'Verified student exam results and testimonials published only with active parental consent.'
  });
}

export default async function ResultsPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const t = await getTranslations('results');

  const [resultsRes, testimonialsRes] = await Promise.all([
    getConsentedPublicResults(),
    getConsentedPublicTestimonials()
  ]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-10">
      <header className="space-y-2 border-b border-rule pb-5">
        <h1 className="font-heading font-bold text-3xl text-ink">{t('title')}</h1>
        <p className="text-base text-ink-muted max-w-2xl">{t('subtitle')}</p>
      </header>

      {!resultsRes.configured && <DbUnconfiguredBanner />}

      <section className="space-y-4">
        {resultsRes.data.length === 0 ? (
          <EmptyNotice message={t('emptyResults')} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-base min-w-[540px]">
              <thead>
                <tr className="border-b-2 border-ink text-xs uppercase tracking-wider text-ink-muted">
                  <th className="py-2 pr-3">Student</th>
                  <th className="py-2 px-3">Exam</th>
                  <th className="py-2 px-3">Year</th>
                  <th className="py-2 pl-3 text-right">Score / Rank</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {resultsRes.data.map((r) => (
                  <tr key={r.id} className="border-b border-rule">
                    <td className="py-3 pr-3 font-semibold text-ink">{r.display_name}</td>
                    <td className="py-3 px-3">{r.exam_name}</td>
                    <td className="py-3 px-3">{r.exam_year}</td>
                    <td className="py-3 pl-3 text-right font-semibold text-bottle">
                      {r.score_label}
                      {r.rank_or_percentile ? ` (${r.rank_or_percentile})` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="space-y-4">
        <h2 className="font-heading font-bold text-2xl text-ink">
          {t('testimonialsHeading')}
        </h2>
        {testimonialsRes.data.length === 0 ? (
          <EmptyNotice message={t('emptyTestimonials')} />
        ) : (
          <div className="divide-y divide-rule border-t border-b border-rule">
            {testimonialsRes.data.map((item) => (
              <blockquote key={item.id} className="py-5 space-y-2 max-w-3xl">
                <p className="text-base text-ink leading-relaxed">
                  “{pickLocalizedText(item.quote, locale)}”
                </p>
                <footer className="text-sm font-semibold text-ink-muted">
                  — {item.author_label}
                </footer>
              </blockquote>
            ))}
          </div>
        )}
      </section>

      <div className="border-t border-rule pt-4 text-sm text-ink-muted">
        {t('consentPolicyNote')}{' '}
        <Link href="/legal/data-request" className="text-bottle font-semibold underline underline-offset-4">
          {t('requestWithdrawal')}
        </Link>
      </div>
    </div>
  );
}
