import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getSiteSettings } from '@/lib/data';
import { buildPublicMetadata } from '@/lib/seo';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  return buildPublicMetadata({
    locale: raw as AppLocale,
    path: '/legal/privacy',
    title: 'Privacy Policy (DPDP Draft)',
    description: 'Draft privacy notice aligned with India’s Digital Personal Data Protection Act.'
  });
}

export default async function PrivacyPolicyPage() {
  const t = await getTranslations('legal');
  const { data: settings } = await getSiteSettings();

  return (
    <article className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <header className="space-y-3 border-b border-rule pb-5">
        <div className="border-l-4 border-marigold bg-marigold-tint px-3 py-2 text-xs font-semibold text-ink">
          {t('draftNotice')}
        </div>
        <h1 className="font-heading font-bold text-3xl text-ink">{t('privacyTitle')}</h1>
      </header>

      <section className="space-y-2 text-base leading-relaxed">
        <h2 className="font-heading font-bold text-xl">1. Who we are (Data Fiduciary)</h2>
        <p>
          <strong>{settings?.legal_entity_name || '[Legal Entity Name TBD]'}</strong>, located at{' '}
          {settings?.city_state || '[City, State]'}, India.
        </p>
      </section>

      <section className="space-y-2 text-base leading-relaxed">
        <h2 className="font-heading font-bold text-xl">2. Children’s personal data (under 18)</h2>
        <p>
          Every student under 18 years of age is treated as a child under India’s Digital Personal
          Data Protection Act. We collect only the minimum data needed for admission, teaching,
          attendance, assessments, fee receipts, and safety notifications. Verifiable parental
          consent is recorded before processing portal records or publishing any student name,
          photograph, exam result, or testimonial.
        </p>
      </section>

      <section className="space-y-2 text-base leading-relaxed">
        <h2 className="font-heading font-bold text-xl">3. No behavioural tracking or targeted ads</h2>
        <p>
          We do not run advertising pixels, behavioural monitoring, cross-site trackers, or
          targeted ads anywhere on the website or portal. Unlisted YouTube sample lessons load
          only after a user clicks play using youtube-nocookie.com.
        </p>
      </section>

      <section className="space-y-2 text-base leading-relaxed">
        <h2 className="font-heading font-bold text-xl">4. Your rights & consent withdrawal</h2>
        <p>
          Parents and adult students may access, correct, or request erasure of personal data, or
          withdraw consent at any time. Withdrawing publicity consent removes the student’s name,
          photo, or quote from public pages immediately. Submit requests on the{' '}
          <Link href="/legal/data-request" className="text-bottle font-semibold underline underline-offset-4">
            Data & Consent Requests
          </Link>{' '}
          page.
        </p>
      </section>

      <section className="space-y-2 text-base leading-relaxed">
        <h2 className="font-heading font-bold text-xl">5. Grievance Officer</h2>
        <p>
          Name: {settings?.grievance_officer_name || '[Grievance Officer Name TBD]'}
          <br />
          Email: {settings?.grievance_officer_email || '[Grievance Email TBD]'}
          <br />
          Target response timeline: [Confirm SLA with lawyer — default 30 days].
        </p>
      </section>
    </article>
  );
}
