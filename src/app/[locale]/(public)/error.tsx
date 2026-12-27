'use client';

import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations('common');
  return (
    <div className="max-w-2xl mx-auto px-4 py-14 space-y-4">
      <div className="border-l-4 border-danger bg-danger-tint p-5">
        <h1 className="font-heading font-bold text-2xl text-danger">{t('errorTitle')}</h1>
        <p className="text-base text-ink mt-2">{t('errorBody')}</p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={reset}
          className="bg-bottle text-white font-semibold px-5 py-2.5 cursor-pointer"
        >
          {t('retry')}
        </button>
        <Link href="/" className="border border-ink text-ink font-semibold px-5 py-2.5">
          {t('backHome')}
        </Link>
      </div>
    </div>
  );
}
