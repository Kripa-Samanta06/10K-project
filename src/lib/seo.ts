import type { Metadata } from 'next';
import type { AppLocale } from '@/i18n/routing';
import { getSiteUrl } from './env';
import { pickLocalizedText } from './i18n-text';
import type { SiteSettings } from './types';

export function buildPublicMetadata(params: {
  locale: AppLocale;
  path: string;
  title: string;
  description: string;
}): Metadata {
  const siteUrl = getSiteUrl();
  const cleanPath = params.path.startsWith('/') ? params.path : `/${params.path}`;
  return {
    title: params.title,
    description: params.description,
    alternates: {
      canonical: `${siteUrl}/${params.locale}${cleanPath}`,
      languages: {
        en: `${siteUrl}/en${cleanPath}`,
        hi: `${siteUrl}/hi${cleanPath}`,
        bn: `${siteUrl}/bn${cleanPath}`
      }
    },
    robots: { index: true, follow: true }
  };
}

export function buildNoIndexMetadata(title: string): Metadata {
  return {
    title,
    robots: { index: false, follow: false, nocache: true }
  };
}

export function buildEducationalOrganizationJsonLd(
  settings: SiteSettings | null,
  locale: AppLocale
) {
  const siteUrl = getSiteUrl();
  const name = pickLocalizedText(settings?.centre_name, locale, '[Coaching Centre Name]');
  const street = pickLocalizedText(settings?.address_line, locale, '[Street Address]');

  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name,
    url: `${siteUrl}/${locale}`,
    telephone: settings?.phone_e164 || undefined,
    email: settings?.email || undefined,
    address: {
      '@type': 'PostalAddress',
      streetAddress: street,
      addressLocality: settings?.city_state || '[City, State]',
      postalCode: settings?.pincode || '000000',
      addressCountry: 'IN'
    }
  };
}
