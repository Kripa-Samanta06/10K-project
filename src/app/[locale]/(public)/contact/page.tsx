import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DbUnconfiguredBanner, EmptyNotice } from '@/components/StateNotice';
import type { AppLocale } from '@/i18n/routing';
import { getSiteSettings } from '@/lib/data';
import { buildTelHref, buildWhatsAppHref } from '@/lib/format';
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
    path: '/contact',
    title: 'Contact, Address & Opening Hours',
    description: 'Call, WhatsApp, map directions, opening hours, and DPDP grievance contact.'
  });
}

export default async function ContactPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const t = await getTranslations('contact');
  const tBrand = await getTranslations('brand');

  const { configured, data: settings } = await getSiteSettings();
  const addressLine = pickLocalizedText(settings?.address_line, locale, tBrand('fallbackAddress'));
  const cityState = settings?.city_state || tBrand('fallbackCity');
  const hours = pickLocalizedText(settings?.opening_hours, locale, tBrand('fallbackHours'));
  const telHref = buildTelHref(settings?.phone_e164 || '');
  const waHref = buildWhatsAppHref(settings?.whatsapp_e164 || '');

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-8">
      <header className="space-y-2 border-b border-rule pb-5">
        <h1 className="font-heading font-bold text-3xl text-ink">{t('title')}</h1>
      </header>

      {!configured && <DbUnconfiguredBanner />}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-6">
          <div className="space-y-1.5 border-b border-rule pb-4">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-muted flex items-center gap-1.5">
              <MapPin size={14} aria-hidden="true" />
              {t('address')}
            </div>
            <p className="text-base text-ink leading-relaxed">
              {addressLine}
              <br />
              {cityState} — {settings?.pincode || '000000'}
            </p>
          </div>

          <div className="space-y-1.5 border-b border-rule pb-4">
            <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              {t('hours')}
            </div>
            <p className="text-base text-ink">{hours}</p>
          </div>

          <div className="space-y-3">
            <div className="flex flex-wrap gap-2.5">
              {telHref ? (
                <a
                  href={telHref}
                  className="bg-bottle text-white font-semibold px-5 py-2.5 inline-flex items-center gap-2 hover:bg-bottle-dark"
                >
                  <Phone size={16} aria-hidden="true" />
                  {t('phone')}: {settings?.phone_e164}
                </a>
              ) : (
                <span className="border border-rule px-4 py-2.5 text-sm text-ink-muted">
                  {t('phone')}: [TBD in Admin → Settings]
                </span>
              )}

              {waHref ? (
                <a
                  href={waHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="border border-bottle text-bottle font-semibold px-5 py-2.5 inline-flex items-center gap-2 hover:bg-bottle-tint"
                >
                  <MessageCircle size={16} aria-hidden="true" />
                  {t('whatsapp')}
                </a>
              ) : (
                <span className="border border-rule px-4 py-2.5 text-sm text-ink-muted">
                  {t('whatsapp')}: [TBD in Admin → Settings]
                </span>
              )}
            </div>

            <div className="flex items-center gap-2 text-sm text-ink">
              <Mail size={15} aria-hidden="true" />
              {settings?.email && !settings.email.endsWith('.invalid') ? (
                <a href={`mailto:${settings.email}`} className="text-bottle underline underline-offset-4">
                  {settings.email}
                </a>
              ) : (
                <span className="text-ink-muted">[Email TBD]</span>
              )}
            </div>
          </div>

          <div className="border-t border-rule pt-4 space-y-1 text-sm">
            <div className="font-bold text-ink">{t('grievanceTitle')}</div>
            <div className="text-ink-muted">
              {settings?.grievance_officer_name || '[Grievance Officer Name TBD]'}
            </div>
            <div className="text-ink-muted">
              {settings?.grievance_officer_email && !settings.grievance_officer_email.endsWith('.invalid')
                ? settings.grievance_officer_email
                : '[Grievance Email TBD]'}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="font-heading font-bold text-xl text-ink">{t('mapTitle')}</h2>
          {settings?.map_embed_url ? (
            <div className="aspect-[16/10] w-full border border-ink">
              <iframe
                src={settings.map_embed_url}
                title={t('mapTitle')}
                className="w-full h-full"
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          ) : (
            <EmptyNotice message={t('mapPending')} />
          )}

          {settings?.map_link_url && (
            <a
              href={settings.map_link_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-block text-sm font-semibold text-bottle underline underline-offset-4"
            >
              {t('openMap')} →
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
