'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';

export default function ResetPasswordPage() {
  const t = useTranslations('auth');
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError('Supabase is not configured yet.');
      return;
    }
    setSubmitting(true);
    try {
      await supabase.auth.resetPasswordForEmail(email);
      setSent(true);
    } catch {
      setError('Could not process reset request.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="max-w-md mx-auto px-4 py-14 space-y-6">
      <header className="space-y-2 border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">{t('resetTitle')}</h1>
        <p className="text-sm text-ink-muted">{t('resetSubtitle')}</p>
      </header>

      {sent ? (
        <div role="status" className="border-l-4 border-bottle bg-bottle-tint p-4 text-ink">
          {t('resetSent')}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div role="alert" className="border-l-4 border-danger bg-danger-tint p-3 text-sm text-danger">
              {error}
            </div>
          )}
          <div>
            <label htmlFor="reset_email" className="block text-sm font-semibold mb-1">
              {t('email')}
            </label>
            <input
              id="reset_email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-bottle text-white font-semibold py-3 cursor-pointer"
          >
            {t('sendReset')}
          </button>
        </form>
      )}

      <Link href="/login" className="text-sm text-bottle underline underline-offset-4">
        ← Back to sign in
      </Link>
    </main>
  );
}
