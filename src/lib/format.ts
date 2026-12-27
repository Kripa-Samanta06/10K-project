import type { AppLocale } from '@/i18n/routing';

const intlLocaleMap: Record<AppLocale, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  bn: 'bn-IN'
};

export function formatINRFromPaise(paise: number): string {
  const rupees = Math.round(paise) / 100;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: rupees % 1 === 0 ? 0 : 2
  }).format(rupees);
}

export function formatDateIndian(isoDate: string | null | undefined, locale: AppLocale): string {
  if (!isoDate) return '[TBD]';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  return new Intl.DateTimeFormat(intlLocaleMap[locale], {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(parsed);
}

export function formatTime12h(timeStr: string): string {
  const [hRaw, mRaw] = timeStr.split(':');
  const h = Number(hRaw);
  const m = Number(mRaw);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

const weekdayLabels: Record<AppLocale, string[]> = {
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
  hi: ['रवि', 'सोम', 'मंगल', 'बुध', 'गुरु', 'शुक्र', 'शनि'],
  bn: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি']
};

export function weekdayLabel(weekday: number, locale: AppLocale): string {
  return weekdayLabels[locale][weekday] ?? '';
}

export function normalizeIndianPhoneE164(raw: string): string | null {
  const digits = raw.replace(/[^\d+]/g, '');
  if (/^\+91[6-9]\d{9}$/.test(digits)) return digits;
  if (/^[6-9]\d{9}$/.test(digits)) return `+91${digits}`;
  if (/^91[6-9]\d{9}$/.test(digits)) return `+${digits}`;
  if (/^\+[1-9]\d{7,14}$/.test(digits)) return digits;
  return null;
}

export function isRealPhoneConfigured(phoneE164: string | null | undefined): boolean {
  if (!phoneE164) return false;
  return /^\+[1-9]\d{7,14}$/.test(phoneE164) && !phoneE164.includes('00000000');
}

export function buildTelHref(phoneE164: string): string | null {
  if (!isRealPhoneConfigured(phoneE164)) return null;
  return `tel:${phoneE164}`;
}

export function buildWhatsAppHref(phoneE164: string, prefill?: string): string | null {
  if (!isRealPhoneConfigured(phoneE164)) return null;
  const digits = phoneE164.replace(/\D/g, '');
  const query = prefill ? `?text=${encodeURIComponent(prefill)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export function redactContact(value: string): string {
  if (value.includes('@')) {
    const [user = '', domain = ''] = value.split('@');
    const safeUser = user.length <= 2 ? '*' : `${user.slice(0, 2)}***`;
    return `${safeUser}@${domain}`;
  }
  const digits = value.replace(/\D/g, '');
  if (digits.length <= 4) return '****';
  return `***${digits.slice(-4)}`;
}
