'use client';

import { usePathname, useRouter } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { useLocale } from 'next-intl';

const localeLabels: Record<AppLocale, string> = {
  en: 'EN',
  hi: 'हिन्दी',
  bn: 'বাংলা'
};

const localeAria: Record<AppLocale, string> = {
  en: 'English',
  hi: 'Hindi',
  bn: 'Bengali'
};

export function LanguageSwitcher({ inverted = false }: { inverted?: boolean }) {
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  const router = useRouter();

  function switchTo(nextLocale: AppLocale) {
    if (nextLocale === locale) return;
    router.replace(pathname, { locale: nextLocale });
  }

  return (
    <div
      className="inline-flex items-center gap-1 shrink-0"
      role="group"
      aria-label="Language"
    >
      {(['en', 'hi', 'bn'] as const).map((loc, idx) => {
        const active = locale === loc;
        return (
          <span key={loc} className="inline-flex items-center">
            {idx > 0 && (
              <span
                className={inverted ? 'text-white/50 px-1 text-xs' : 'text-rule px-1 text-xs'}
                aria-hidden="true"
              >
                |
              </span>
            )}
            <button
              type="button"
              onClick={() => switchTo(loc)}
              aria-pressed={active}
              aria-label={localeAria[loc]}
              className={
                inverted
                  ? `text-xs px-1.5 py-0.5 cursor-pointer transition-colors ${
                      active
                        ? 'font-bold text-ink bg-marigold'
                        : 'text-white hover:underline underline-offset-2'
                    }`
                  : `text-xs px-1.5 py-0.5 cursor-pointer transition-colors ${
                      active
                        ? 'font-bold text-white bg-bottle'
                        : 'text-ink-muted hover:text-ink underline-offset-2 hover:underline'
                    }`
              }
            >
              {localeLabels[loc]}
            </button>
          </span>
        );
      })}
    </div>
  );
}
