import { useTranslations } from 'next-intl';

export function DbUnconfiguredBanner() {
  const t = useTranslations('common');
  return (
    <div
      role="status"
      className="border-l-4 border-marigold bg-marigold-tint px-4 py-3 text-sm text-ink"
    >
      <div className="font-semibold">{t('dbUnconfiguredTitle')}</div>
      <p className="text-ink-muted mt-1">{t('dbUnconfiguredBody')}</p>
    </div>
  );
}

export function EmptyNotice({ message }: { message: string }) {
  return (
    <div className="border-l-4 border-bottle bg-paper-tint px-4 py-3.5 text-base text-ink">
      {message}
    </div>
  );
}

export function ErrorNotice({ title, body }: { title: string; body: string }) {
  return (
    <div
      role="alert"
      className="border-l-4 border-danger bg-danger-tint px-4 py-3.5 text-ink"
    >
      <div className="font-heading font-bold text-danger">{title}</div>
      <p className="text-sm mt-1">{body}</p>
    </div>
  );
}
