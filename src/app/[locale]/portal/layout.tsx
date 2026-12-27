import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import type { ReactNode } from 'react';
import { getAuthContext } from '@/lib/auth';
import { buildNoIndexMetadata } from '@/lib/seo';

export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  return buildNoIndexMetadata('Portal');
}

// Thin auth-only wrapper — each role renders its OWN dedicated dashboard layout & options.
export default async function PortalLayout({
  children,
  params
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const auth = await getAuthContext();

  if (auth.configured) {
    if (!auth.userId) redirect(`/${locale}/login`);
    if (!auth.profile || !auth.profile.is_active) redirect(`/${locale}/pending-approval`);
  }

  return <>{children}</>;
}
