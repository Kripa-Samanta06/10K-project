import { getTranslations } from 'next-intl/server';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { RoleDashboardShell } from '@/components/RoleDashboardShell';
import { signOutAction } from '@/lib/admin-actions';
import { getAuthContext } from '@/lib/auth';

export const dynamic = 'force-dynamic';

const roleHome = {
  parent: '/portal/parent',
  student: '/portal/student',
  teacher: '/portal/teacher',
  admin: '/admin'
} as const;

export default async function StudentLayout({
  children,
  params
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const t = await getTranslations('portal');
  const auth = await getAuthContext();

  if (auth.configured && auth.profile && auth.profile.role !== 'student') {
    redirect(`/${locale}${roleHome[auth.profile.role]}`);
  }

  async function handleSignOut() {
    'use server';
    await signOutAction(locale);
    redirect(`/${locale}/login?role=student`);
  }

  const navItems = [
    { href: '/portal/student', label: 'Today' },
    { href: '/portal/student/timetable', label: t('timetable') },
    { href: '/portal/student/materials', label: t('materials') },
    { href: '/portal/student/lectures', label: t('lectures') },
    { href: '/portal/student/tests', label: t('tests') },
    { href: '/portal/student/progress', label: t('progress') },
    { href: '/portal/student/live', label: t('liveClasses') },
    { href: '/portal/student/doubts', label: t('doubts') }
  ];

  return (
    <RoleDashboardShell
      badge={t('studentTitle')}
      title={auth.profile?.full_name || '[Student Account]'}
      navItems={navItems}
      switchLoginLabel="Switch"
      homeLabel="Home"
      signOutSlot={
        auth.userId ? (
          <form action={handleSignOut}>
            <button type="submit" className="bg-white text-bottle px-2.5 py-1 text-xs font-semibold cursor-pointer">
              {t('signOut')}
            </button>
          </form>
        ) : undefined
      }
    >
      {!auth.configured && (
        <div className="mb-5 border-l-4 border-marigold bg-marigold-tint px-4 py-3 text-sm text-ink">
          {t('setupNotice')}
        </div>
      )}
      {children}
    </RoleDashboardShell>
  );
}
