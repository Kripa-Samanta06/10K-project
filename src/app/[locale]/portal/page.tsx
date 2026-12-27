import { redirect } from 'next/navigation';
import { getAuthContext } from '@/lib/auth';
import { Link } from '@/i18n/navigation';

export default async function PortalIndexPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const auth = await getAuthContext();

  if (auth.configured && auth.profile) {
    if (auth.profile.role === 'admin') redirect(`/${locale}/admin`);
    if (auth.profile.role === 'teacher') redirect(`/${locale}/portal/teacher`);
    if (auth.profile.role === 'student') redirect(`/${locale}/portal/student`);
    if (auth.profile.role === 'parent') redirect(`/${locale}/portal/parent`);
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-12 space-y-5">
      <h1 className="font-heading font-bold text-2xl text-ink">Select your dashboard</h1>
      <p className="text-sm text-ink-muted">
        Choose the dashboard for your role. Sign in with an admin-approved account to access live records.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Link href="/login?role=parent" className="border border-ink p-4 font-semibold hover:bg-bottle-tint">
          Parent Login →
        </Link>
        <Link href="/login?role=student" className="border border-ink p-4 font-semibold hover:bg-bottle-tint">
          Student Login →
        </Link>
        <Link href="/login?role=teacher" className="border border-ink p-4 font-semibold hover:bg-bottle-tint">
          Teacher Login →
        </Link>
        <Link href="/login?role=admin" className="border border-ink p-4 font-semibold hover:bg-bottle-tint">
          Admin Login →
        </Link>
      </div>
    </div>
  );
}
