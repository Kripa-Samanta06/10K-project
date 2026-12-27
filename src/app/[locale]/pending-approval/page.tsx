import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Link } from '@/i18n/navigation';
import { buildNoIndexMetadata } from '@/lib/seo';

export async function generateMetadata(): Promise<Metadata> {
  return buildNoIndexMetadata('Account Pending Approval');
}

export default async function PendingApprovalPage() {
  const t = await getTranslations('auth');
  return (
    <main className="max-w-md mx-auto px-4 py-16 space-y-5">
      <div className="border-l-4 border-marigold bg-marigold-tint p-5 space-y-2">
        <h1 className="font-heading font-bold text-2xl text-ink">{t('pendingTitle')}</h1>
        <p className="text-base text-ink">{t('pendingBody')}</p>
      </div>
      <Link href="/" className="inline-block border border-ink px-5 py-2.5 font-semibold text-ink">
        Return to home
      </Link>
    </main>
  );
}
