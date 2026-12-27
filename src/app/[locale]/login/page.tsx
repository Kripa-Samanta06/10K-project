import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LoginForm } from '@/components/LoginForm';
import { getSupabasePublicStatus } from '@/lib/env';
import { buildNoIndexMetadata } from '@/lib/seo';
import type { AppRole } from '@/lib/types';

export async function generateMetadata(): Promise<Metadata> {
  return buildNoIndexMetadata('Sign In / Sign Up');
}

const validRoles: AppRole[] = ['parent', 'student', 'teacher', 'admin'];

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{ role?: string; mode?: string }>;
}) {
  const t = await getTranslations('auth');
  const sp = await searchParams;
  const supabaseConfigured = getSupabasePublicStatus().configured;
  const initialRole: AppRole =
    sp.role && validRoles.includes(sp.role as AppRole) ? (sp.role as AppRole) : 'parent';
  const initialMode = sp.mode === 'signup' ? 'signup' : 'signin';

  return (
    <main className="max-w-lg mx-auto px-4 py-10 sm:py-14 space-y-6">
      <header className="space-y-2 border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl sm:text-3xl text-ink">
          {t('loginTitle')}
        </h1>
        <p className="text-sm text-ink-muted">{t('loginSubtitle')}</p>
      </header>
      <LoginForm
        supabaseConfigured={supabaseConfigured}
        initialRole={initialRole}
        initialMode={initialMode}
      />
    </main>
  );
}
