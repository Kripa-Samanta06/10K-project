import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import type { AppLocale } from '@/i18n/routing';
import { getSiteSettings } from '@/lib/data';
import { pickLocalizedText } from '@/lib/i18n-text';
import { getTranslations } from 'next-intl/server';
import type { ReactNode } from 'react';

export default async function PublicLayout({
  children,
  params
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale: rawLocale } = await params;
  const locale = rawLocale as AppLocale;
  const tBrand = await getTranslations('brand');
  const { data: settings } = await getSiteSettings();

  const centreName = pickLocalizedText(settings?.centre_name, locale, tBrand('fallbackName'));
  const cityState = settings?.city_state || tBrand('fallbackCity');
  const openingHours = pickLocalizedText(settings?.opening_hours, locale, tBrand('fallbackHours'));
  const addressLine = pickLocalizedText(settings?.address_line, locale, tBrand('fallbackAddress'));

  return (
    <>
      <SiteHeader
        centreName={centreName}
        cityState={cityState}
        openingHours={openingHours}
      />
      <main id="main-content" className="flex-1 w-full">
        {children}
      </main>
      <SiteFooter
        centreName={centreName}
        addressLine={addressLine}
        cityState={cityState}
        pincode={settings?.pincode || '000000'}
        phoneE164={settings?.phone_e164 || '+910000000000'}
        whatsappE164={settings?.whatsapp_e164 || '+910000000000'}
        email={settings?.email || ''}
        openingHours={openingHours}
      />
    </>
  );
}
