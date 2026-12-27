import type { AppLocale } from '@/i18n/routing';

export interface I18nText {
  en?: string | null;
  hi?: string | null;
  bn?: string | null;
}

export function pickLocalizedText(
  value: I18nText | null | undefined,
  locale: AppLocale,
  fallback = ''
): string {
  if (!value) return fallback;
  const localized = value[locale];
  if (typeof localized === 'string' && localized.trim().length > 0) {
    return localized.trim();
  }
  const en = value.en;
  if (typeof en === 'string' && en.trim().length > 0) {
    return en.trim();
  }
  return fallback;
}

export function missingTranslations(value: I18nText | null | undefined): AppLocale[] {
  const missing: AppLocale[] = [];
  (['en', 'hi', 'bn'] as const).forEach((loc) => {
    const text = value?.[loc];
    if (typeof text !== 'string' || text.trim().length === 0) {
      missing.push(loc);
    }
  });
  return missing;
}
