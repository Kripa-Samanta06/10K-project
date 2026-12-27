import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';

export default async function NotFound() {
  const t = await getTranslations('common');
  return (
    <div className="max-w-2xl mx-auto px-4 py-16 space-y-4">
      <h1 className="font-heading font-bold text-3xl text-ink">{t('notFoundTitle')}</h1>
      <p className="text-base text-ink-muted">{t('notFoundBody')}</p>
      <Link href="/" className="inline-block bg-bottle text-white font-semibold px-5 py-2.5">
        {t('backHome')}
      </Link>
    </div>
  );
}
