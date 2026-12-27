import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { Link } from '@/i18n/navigation';
import { signOutAction } from '@/lib/admin-actions';
import { getAuthContext } from '@/lib/auth';
import { buildNoIndexMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildNoIndexMetadata('Admin Console');
}

export default async function AdminLayout({
  children,
  params
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations('admin');
  const auth = await getAuthContext();

  // Redirect authenticated non-admin or pending accounts cleanly
  if (auth.configured) {
    if (!auth.userId) {
      redirect(`/${locale}/login`);
    }
    if (!auth.profile || !auth.profile.is_active) {
      redirect(`/${locale}/pending-approval`);
    }
    if (auth.profile.role !== 'admin') {
      redirect(`/${locale}/login`);
    }
  }

  const links = [
    { href: '/admin', label: t('overview') },
    { href: '/admin/enquiries', label: t('enquiries') },
    { href: '/admin/courses', label: t('courses') },
    { href: '/admin/batches', label: t('batches') },
    { href: '/admin/fees', label: t('fees') },
    { href: '/admin/faculty', label: t('faculty') },
    { href: '/admin/notices', label: t('notices') },
    { href: '/admin/results', label: t('results') },
    { href: '/admin/consents', label: t('consents') },
    { href: '/admin/users', label: t('users') },
    { href: '/admin/reports', label: t('reports') },
    { href: '/admin/doubts', label: t('doubts') },
    { href: '/admin/settings', label: t('settings') },
    { href: '/admin/logs', label: t('logs') }
  ];

  async function handleSignOut() {
    'use server';
    await signOutAction(locale);
    redirect(`/${locale}/login`);
  }

  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <header className="bg-bottle text-white border-b-2 border-ink">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div>
            <div className="font-heading font-bold text-lg leading-tight">{t('title')}</div>
            <div className="text-xs opacity-90">
              {auth.profile ? `${auth.profile.full_name} (Admin)` : 'Setup required'}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link href="/login" className="border border-white/70 px-3 py-1.5 text-xs font-semibold">
              Switch
            </Link>
            <Link href="/" className="border border-white/70 px-3 py-1.5 text-xs font-semibold hidden sm:inline-block">
              {t('backToSite')}
            </Link>
            {auth.userId && (
              <form action={handleSignOut}>
                <button
                  type="submit"
                  className="bg-white text-bottle px-3 py-1.5 text-xs font-semibold cursor-pointer"
                >
                  Sign out
                </button>
              </form>
            )}
          </div>
        </div>
      </header>

      <div className="flex-1 max-w-7xl w-full mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <aside className="lg:col-span-3 xl:col-span-2">
          <nav aria-label="Admin sections" className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
            {links.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="px-3 py-2 text-sm font-medium border border-rule bg-paper-tint hover:bg-bottle-tint hover:text-bottle whitespace-nowrap"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </aside>

        <main className="lg:col-span-9 xl:col-span-10 min-w-0">
          {!auth.configured && (
            <div className="mb-6 border-l-4 border-marigold bg-marigold-tint p-4 text-sm text-ink">
              <div className="font-bold">{t('unconfiguredWarning')}</div>
              <p className="mt-1">
                Configure Supabase environment variables in <code>.env.local</code>, apply{' '}
                <code>supabase/migrations/*.sql</code>, and promote your user to an active{' '}
                <code>admin</code> in <code>profiles</code>.
              </p>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
