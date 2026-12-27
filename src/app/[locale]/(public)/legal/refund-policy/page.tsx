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
    path: '/legal/refund-policy',
    title: 'Refund & Cancellation Policy (Draft)',
    description: 'Draft refund and fee cancellation policy.'
  });
}

export default async function RefundPolicyPage() {
  const t = await getTranslations('legal');
  return (
    <article className="max-w-3xl mx-auto px-4 py-10 space-y-5">
      <header className="space-y-3 border-b border-rule pb-5">
        <div className="border-l-4 border-marigold bg-marigold-tint px-3 py-2 text-xs font-semibold text-ink">
          {t('draftNotice')}
        </div>
        <h1 className="font-heading font-bold text-3xl text-ink">{t('refundTitle')}</h1>
      </header>
      <p className="text-base leading-relaxed">
        1. Admission / registration fee refundability: [Confirm policy with institute owner and
        lawyer].
      </p>
      <p className="text-base leading-relaxed">
        2. Tuition fee withdrawal & pro-rata refund timeline: [Specify notice window, deduction
        rules, and refund processing days].
      </p>
      <p className="text-base leading-relaxed">
        3. Duplicate or failed online payments verified by Razorpay webhooks are reconciled and
        refunded to the original payment source with a logged audit trail.
      </p>
    </article>
  );
}
