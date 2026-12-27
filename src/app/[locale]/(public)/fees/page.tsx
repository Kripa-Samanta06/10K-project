import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DbUnconfiguredBanner, EmptyNotice } from '@/components/StateNotice';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getPublishedFeeStructures } from '@/lib/data';
import { formatDateIndian, formatINRFromPaise } from '@/lib/format';
import { pickLocalizedText } from '@/lib/i18n-text';
import { computeGstPaise } from '@/lib/security';
import { buildPublicMetadata } from '@/lib/seo';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  return buildPublicMetadata({
    locale: raw as AppLocale,
    path: '/fees',
    title: 'Fees & Instalment Plans',
    description: 'Published fee breakdown including tuition, admission, study material, and GST.'
  });
}

export default async function FeesPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const t = await getTranslations('fees');
  const { configured, data: feeStructures } = await getPublishedFeeStructures();

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <header className="space-y-2 border-b border-rule pb-5">
        <h1 className="font-heading font-bold text-3xl text-ink">{t('title')}</h1>
        <p className="text-base text-ink-muted max-w-2xl">{t('subtitle')}</p>
      </header>

      {!configured && <DbUnconfiguredBanner />}

      {feeStructures.length === 0 ? (
        <EmptyNotice message={t('empty')} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm sm:text-base min-w-[660px]">
            <thead>
              <tr className="border-b-2 border-ink text-xs uppercase tracking-wider text-ink-muted">
                <th className="py-2.5 pr-3">Plan</th>
                <th className="py-2.5 px-3 text-right">{t('tuition')}</th>
                <th className="py-2.5 px-3 text-right">{t('admission')}</th>
                <th className="py-2.5 px-3 text-right">{t('material')}</th>
                <th className="py-2.5 px-3 text-right">{t('gst')}</th>
                <th className="py-2.5 pl-3 text-right">{t('total')}</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {feeStructures.map((fs) => {
                const subtotal = fs.tuition_paise + fs.admission_paise + fs.material_paise;
                const gst = computeGstPaise(subtotal, fs.gst_rate_bps);
                const total = subtotal + gst;
                return (
                  <tr key={fs.id} className="border-b border-rule align-top">
                    <td className="py-3.5 pr-3">
                      <div className="font-semibold text-ink">
                        {pickLocalizedText(fs.label, locale)}
                      </div>
                      <div className="text-xs text-ink-muted">
                        {t('effectiveFrom')}: {formatDateIndian(fs.effective_from, locale)}
                      </div>
                    </td>
                    <td className="py-3.5 px-3 text-right">{formatINRFromPaise(fs.tuition_paise)}</td>
                    <td className="py-3.5 px-3 text-right">{formatINRFromPaise(fs.admission_paise)}</td>
                    <td className="py-3.5 px-3 text-right">{formatINRFromPaise(fs.material_paise)}</td>
                    <td className="py-3.5 px-3 text-right">
                      {fs.gst_rate_bps > 0 ? `${(fs.gst_rate_bps / 100).toFixed(0)}%` : '—'}
                    </td>
                    <td className="py-3.5 pl-3 text-right font-bold text-ink">
                      {formatINRFromPaise(total)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="border-t border-rule pt-4 text-sm text-ink-muted">
        {t('refundNote')}{' '}
        <Link href="/legal/refund-policy" className="text-bottle font-semibold underline underline-offset-4">
          {t('refundLink')}
        </Link>
      </div>
    </div>
  );
}
