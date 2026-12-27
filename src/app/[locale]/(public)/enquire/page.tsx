import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { EnquiryForm } from '@/components/EnquiryForm';
import { DbUnconfiguredBanner } from '@/components/StateNotice';
import type { AppLocale } from '@/i18n/routing';
import { getPublishedCourses } from '@/lib/data';
import { buildPublicMetadata } from '@/lib/seo';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  return buildPublicMetadata({
    locale: raw as AppLocale,
    path: '/enquire',
    title: 'Book a Demo Class or Enquire',
    description: 'Submit an admission enquiry or book a free classroom demo session.'
  });
}

export default async function EnquirePage({
  searchParams
}: {
  searchParams: Promise<{ courseId?: string; type?: string }>;
}) {
  const t = await getTranslations('enquire');
  const sp = await searchParams;
  const { configured, data: courses } = await getPublishedCourses();

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <header className="space-y-2 border-b border-rule pb-5">
        <h1 className="font-heading font-bold text-3xl text-ink">{t('title')}</h1>
        <p className="text-base text-ink-muted">{t('subtitle')}</p>
      </header>

      {!configured && <DbUnconfiguredBanner />}

      <EnquiryForm
        courses={courses}
        turnstileSiteKey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY || undefined}
        initialCourseId={sp.courseId || ''}
        initialType={sp.type === 'enquiry' ? 'enquiry' : 'demo_class'}
      />
    </div>
  );
}
