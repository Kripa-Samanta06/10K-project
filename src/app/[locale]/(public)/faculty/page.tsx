import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DbUnconfiguredBanner, EmptyNotice } from '@/components/StateNotice';
import type { AppLocale } from '@/i18n/routing';
import { getPublishedFaculty } from '@/lib/data';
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
    path: '/faculty',
    title: 'Faculty Profiles',
    description: 'Verified faculty profiles, qualifications, and subjects taught.'
  });
}

export default async function FacultyPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const t = await getTranslations('faculty');
  const { configured, data: faculty } = await getPublishedFaculty();

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <header className="space-y-2 border-b border-rule pb-5">
        <h1 className="font-heading font-bold text-3xl text-ink">{t('title')}</h1>
        <p className="text-base text-ink-muted max-w-2xl">{t('subtitle')}</p>
      </header>

      {!configured && <DbUnconfiguredBanner />}

      {faculty.length === 0 ? (
        <EmptyNotice message={t('empty')} />
      ) : (
        <div className="divide-y divide-rule border-b border-rule">
          {faculty.map((member) => (
            <article
              key={member.id}
              className="py-6 grid grid-cols-1 sm:grid-cols-12 gap-5 items-start"
            >
              <div className="sm:col-span-3">
                <div className="aspect-[4/3] border border-dashed border-ink-muted bg-paper-tint flex items-center justify-center p-4 text-xs text-ink-muted text-center">
                  {t('photoPending')}
                </div>
              </div>
              <div className="sm:col-span-9 space-y-2">
                <h2 className="font-heading font-bold text-2xl text-ink">{member.name}</h2>
                <div className="text-sm font-semibold text-bottle">
                  {pickLocalizedText(member.role_title, locale)}
                </div>
                {pickLocalizedText(member.qualifications, locale) && (
                  <p className="text-sm text-ink-muted">
                    {pickLocalizedText(member.qualifications, locale)}
                  </p>
                )}
                {member.subjects.length > 0 && (
                  <p className="text-sm text-ink">Subjects: {member.subjects.join(', ')}</p>
                )}
                {pickLocalizedText(member.bio, locale) && (
                  <p className="text-base text-ink leading-relaxed max-w-2xl">
                    {pickLocalizedText(member.bio, locale)}
                  </p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
