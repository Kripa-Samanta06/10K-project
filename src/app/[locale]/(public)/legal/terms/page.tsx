import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import type { AppLocale } from '@/i18n/routing';
import { buildPublicMetadata } from '@/lib/seo';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  return buildPublicMetadata({
    locale: raw as AppLocale,
    path: '/legal/terms',
    title: 'Terms of Use (Draft)',
    description: 'Draft terms of use for the website, admissions enquiries, and student portal.'
  });
}

export default async function TermsPage() {
  const t = await getTranslations('legal');
  return (
    <article className="max-w-3xl mx-auto px-4 py-10 space-y-5">
      <header className="space-y-3 border-b border-rule pb-5">
        <div className="border-l-4 border-marigold bg-marigold-tint px-3 py-2 text-xs font-semibold text-ink">
          {t('draftNotice')}
        </div>
        <h1 className="font-heading font-bold text-3xl text-ink">{t('termsTitle')}</h1>
      </header>
      <p className="text-base leading-relaxed">
        1. Portal accounts are issued or approved solely by the centre administrator. Sharing
        credentials, study materials, or paid recorded lectures outside enrolled batches is
        prohibited.
      </p>
      <p className="text-base leading-relaxed">
        2. Online test timers and scores are calculated exclusively on the server. Attempting to
        bypass access controls or inspect other students’ records may result in account suspension.
      </p>
      <p className="text-base leading-relaxed">
        3. Published batch schedules and faculty assignments may change with prior notice to
        enrolled students and parents. Governing law & jurisdiction: [City, State, India — confirm
        with lawyer].
      </p>
    </article>
  );
}
