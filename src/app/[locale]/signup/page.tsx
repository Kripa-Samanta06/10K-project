import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LoginForm } from '@/components/LoginForm';
import { getSupabasePublicStatus } from '@/lib/env';
import { buildNoIndexMetadata } from '@/lib/seo';
import type { AppRole } from '@/lib/types';

export async function generateMetadata(): Promise<Metadata> {
  return buildNoIndexMetadata('Sign Up');
}

const validRoles: AppRole[] = ['parent', 'student', 'teacher', 'admin'];

export default async function SignUpPage({
  searchParams
}: {
  searchParams: Promise<{ role?: string }>;
}) {
  const t = await getTranslations('auth');
  const sp = await searchParams;
  const supabaseConfigured = getSupabasePublicStatus().configured;
  const initialRole: AppRole =
    sp.role && validRoles.includes(sp.role as AppRole) ? (sp.role as AppRole) : 'parent';

  return (
    <main className="max-w-lg mx-auto px-4 py-10 sm:py-14 space-y-6">
      <header className="space-y-2 border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl sm:text-3xl text-ink">
          {t('tabSignUp')}
        </h1>
        <p className="text-sm text-ink-muted">{t('signupApprovalNote')}</p>
      </header>
      <LoginForm
        supabaseConfigured={supabaseConfigured}
        initialRole={initialRole}
        initialMode="signup"
      />
    </main>
  );
}
