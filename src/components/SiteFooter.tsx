import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { buildTelHref, buildWhatsAppHref } from '@/lib/format';

interface SiteFooterProps {
  centreName: string;
  addressLine: string;
  cityState: string;
  pincode: string;
  phoneE164: string;
  whatsappE164: string;
  email: string;
  openingHours: string;
}

export function SiteFooter({
  centreName,
  addressLine,
  cityState,
  pincode,
  phoneE164,
  whatsappE164,
  email,
  openingHours
}: SiteFooterProps) {
  const tFooter = useTranslations('footer');
  const tNav = useTranslations('nav');
  const telHref = buildTelHref(phoneE164);
  const waHref = buildWhatsAppHref(whatsappE164);

  return (
    <footer className="border-t-2 border-ink bg-paper-tint mt-12">
      <div className="max-w-6xl mx-auto px-4 py-10 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-5 space-y-2.5">
          <div className="font-heading font-bold text-lg text-ink">{centreName}</div>
          <p className="text-sm text-ink-muted leading-relaxed">
            {addressLine}
            <br />
            {cityState} — {pincode}
          </p>
          <p className="text-sm text-ink-muted">{openingHours}</p>
          <div className="flex flex-wrap gap-x-4 gap-y-1 pt-1 text-sm font-semibold">
            {telHref ? (
              <a href={telHref} className="text-bottle underline underline-offset-4">
                {phoneE164}
              </a>
            ) : (
              <span className="text-ink-muted">[Phone TBD]</span>
            )}
            {waHref && (
              <a
                href={waHref}
                target="_blank"
                rel="noopener noreferrer"
                className="text-bottle underline underline-offset-4"
              >
                WhatsApp
              </a>
            )}
            {email && !email.endsWith('.invalid') ? (
              <a href={`mailto:${email}`} className="text-bottle underline underline-offset-4">
                {email}
              </a>
            ) : (
              <span className="text-ink-muted">[Email TBD]</span>
            )}
          </div>
        </div>

        <div className="md:col-span-3 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            {tFooter('quickLinks')}
          </div>
          <ul className="space-y-1.5 text-sm">
            <li><Link href="/courses" className="text-ink hover:text-bottle hover:underline">{tNav('courses')}</Link></li>
            <li><Link href="/batches" className="text-ink hover:text-bottle hover:underline">{tNav('batches')}</Link></li>
            <li><Link href="/fees" className="text-ink hover:text-bottle hover:underline">{tNav('fees')}</Link></li>
            <li><Link href="/faculty" className="text-ink hover:text-bottle hover:underline">{tNav('faculty')}</Link></li>
            <li><Link href="/results" className="text-ink hover:text-bottle hover:underline">{tNav('results')}</Link></li>
            <li><Link href="/notices" className="text-ink hover:text-bottle hover:underline">{tNav('notices')}</Link></li>
          </ul>
        </div>

        <div className="md:col-span-2 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            {tFooter('legal')}
          </div>
          <ul className="space-y-1.5 text-sm">
            <li><Link href="/legal/privacy" className="text-ink hover:text-bottle hover:underline">{tFooter('privacy')}</Link></li>
            <li><Link href="/legal/terms" className="text-ink hover:text-bottle hover:underline">{tFooter('terms')}</Link></li>
            <li><Link href="/legal/refund-policy" className="text-ink hover:text-bottle hover:underline">{tFooter('refunds')}</Link></li>
            <li><Link href="/legal/data-request" className="text-ink hover:text-bottle hover:underline">{tFooter('dataRequest')}</Link></li>
          </ul>
        </div>

        <div className="md:col-span-2 space-y-2">
          <div className="text-xs font-bold uppercase tracking-wider text-ink-muted">
            {tFooter('portal')}
          </div>
          <ul className="space-y-1.5 text-sm">
            <li><Link href="/login" className="text-bottle font-semibold hover:underline">Sign In</Link></li>
            <li><Link href="/signup" className="text-ink hover:text-bottle hover:underline">Sign Up</Link></li>
            <li><Link href="/admin" className="text-ink hover:text-bottle hover:underline">{tNav('admin')}</Link></li>
            <li><Link href="/enquire" className="text-ink hover:text-bottle hover:underline">{tNav('enquire')}</Link></li>
          </ul>
        </div>
      </div>

      <div className="border-t border-rule">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-ink-muted">
          <span>{centreName}</span>
          <span>{tFooter('noTracking')}</span>
        </div>
      </div>
    </footer>
  );
}
