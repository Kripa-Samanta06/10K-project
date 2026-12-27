import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DataRequestForm } from '@/components/DataRequestForm';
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
    path: '/legal/data-request',
    title: 'Data & Consent Requests',
    description: 'Submit DPDP access, correction, erasure, consent withdrawal, or grievance requests.'
  });
}

export default async function DataRequestPage() {
  const t = await getTranslations('legal');
  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <header className="space-y-2 border-b border-rule pb-5">
        <h1 className="font-heading font-bold text-3xl text-ink">{t('dataRequestTitle')}</h1>
        <p className="text-base text-ink-muted">{t('dataRequestSubtitle')}</p>
      </header>
      <DataRequestForm />
    </div>
  );
}
