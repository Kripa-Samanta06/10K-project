import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DbUnconfiguredBanner, EmptyNotice } from '@/components/StateNotice';
import type { AppLocale } from '@/i18n/routing';
import { getPublicNotices } from '@/lib/data';
import { formatDateIndian } from '@/lib/format';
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
    path: '/notices',
    title: 'Public Notices',
    description: 'Latest centre announcements, holiday updates, and admission notices.'
  });
}

export default async function NoticesPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const t = await getTranslations('notices');
  const { configured, data: notices } = await getPublicNotices();

  return (
    <div className="max-w-4xl mx-auto px-4 py-10 space-y-6">
      <header className="space-y-2 border-b border-rule pb-5">
        <h1 className="font-heading font-bold text-3xl text-ink">{t('title')}</h1>
        <p className="text-base text-ink-muted">{t('subtitle')}</p>
      </header>

      {!configured && <DbUnconfiguredBanner />}

      {notices.length === 0 ? (
        <EmptyNotice message={t('empty')} />
      ) : (
        <div className="divide-y divide-rule border-b border-rule">
          {notices.map((notice) => (
            <article key={notice.id} className="py-5 space-y-2">
              <div className="flex items-center gap-2 text-xs">
                {notice.is_pinned && (
                  <span className="bg-marigold text-ink font-bold px-2 py-0.5 uppercase tracking-wider">
                    {t('pinned')}
                  </span>
                )}
                <time className="text-ink-muted tabular-nums">
                  {formatDateIndian(notice.published_at, locale)}
                </time>
              </div>
              <h2 className="font-heading font-bold text-xl text-ink">
                {pickLocalizedText(notice.title, locale)}
              </h2>
              <p className="text-base text-ink whitespace-pre-line leading-relaxed">
                {pickLocalizedText(notice.body, locale)}
              </p>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
