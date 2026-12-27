'use client';

import { useState } from 'react';
import { BookOpen, GraduationCap, ShieldCheck, Users } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Link, useRouter } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { createSupabaseBrowserClient } from '@/lib/supabase/client';
import type { AppRole } from '@/lib/types';
import { loginSchema, signupSchema } from '@/lib/validation';

const roleTargetPath: Record<AppRole, string> = {
  parent: '/portal/parent',
  student: '/portal/student',
  teacher: '/portal/teacher',
  admin: '/admin'
};

interface LoginFormProps {
  supabaseConfigured: boolean;
  initialRole?: AppRole;
  initialMode?: 'signin' | 'signup';
}

export function LoginForm({
  supabaseConfigured,
  initialRole = 'parent',
  initialMode = 'signin'
}: LoginFormProps) {
  const t = useTranslations('auth');
  const locale = useLocale() as AppLocale;
  const router = useRouter();

  const [mode, setMode] = useState<'signin' | 'signup'>(initialMode);
  const [selectedRole, setSelectedRole] = useState<AppRole>(initialRole);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [termsAccepted, setTermsAccepted] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const roles: Array<{ id: AppRole; label: string; desc: string; Icon: typeof Users }> = [
    { id: 'parent', label: t('roleParent'), desc: t('roleParentDesc'), Icon: Users },
    { id: 'student', label: t('roleStudent'), desc: t('roleStudentDesc'), Icon: GraduationCap },
    { id: 'teacher', label: t('roleTeacher'), desc: t('roleTeacherDesc'), Icon: BookOpen },
    { id: 'admin', label: t('roleAdmin'), desc: t('roleAdminDesc'), Icon: ShieldCheck }
  ];

  const activeMeta = roles.find((r) => r.id === selectedRole) ?? roles[0]!;

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check your email and password.');
      return;
    }

    const supabase = createSupabaseBrowserClient();
    if (!supabase) {
      setError(
        'Supabase is not configured yet. Add keys in .env.local to authenticate real accounts, or use the setup-mode dashboard preview button below.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const { data: signInData, error: authErr } = await supabase.auth.signInWithPassword({
        email: parsed.data.email,
        password: parsed.data.password
      });

      if (authErr || !signInData.user) {
        setError(authErr?.message || 'Sign-in failed.');
        return;
      }

      // Server-authoritative role check: selecting a tab NEVER grants a different role
      const { data: profile } = await supabase
        .from('profiles')
        .select('role, is_active')
        .eq('id', signInData.user.id)
        .maybeSingle<{ role: AppRole; is_active: boolean }>();

      if (!profile || !profile.is_active) {
        router.replace('/pending-approval', { locale });
        router.refresh();
        return;
      }

      if (profile.role !== selectedRole) {
        await supabase.auth.signOut();
        setError(
          `This account belongs to the ${profile.role.toUpperCase()} dashboard. Select "${profile.role.charAt(0).toUpperCase() + profile.role.slice(1)}" above to sign in.`
        );
        return;
      }

      router.replace(roleTargetPath[profile.role], { locale });
      router.refresh();
    } catch {
      setError('Network error while signing in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSignUp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const parsed = signupSchema.safeParse({
      role: selectedRole,
      full_name: fullName,
      phone,
      email,
      password,
      confirm_password: confirmPassword,
      preferred_locale: locale,
      terms_accepted: termsAccepted
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || 'Check all required fields.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data)
      });
      const data = (await res.json()) as { message?: string; error?: string };
      if (!res.ok) {
        setError(data.error || 'Could not create account.');
        return;
      }
      setSuccessMsg(
        data.message || 'Account created and awaiting admin approval before sign-in.'
      );
      setPassword('');
      setConfirmPassword('');
      setTermsAccepted(false);
    } catch {
      setError('Network error while creating account.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Sign In / Sign Up Switcher */}
      <div className="grid grid-cols-2 border-2 border-ink bg-paper" role="tablist" aria-label="Authentication mode">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signin'}
          onClick={() => {
            setMode('signin');
            setError(null);
            setSuccessMsg(null);
          }}
          className={`py-2.5 text-sm sm:text-base font-bold cursor-pointer ${
            mode === 'signin' ? 'bg-ink text-white' : 'bg-paper text-ink hover:bg-paper-tint'
          }`}
        >
          {t('tabSignIn')}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'signup'}
          onClick={() => {
            setMode('signup');
            setError(null);
            setSuccessMsg(null);
          }}
          className={`py-2.5 text-sm sm:text-base font-bold cursor-pointer border-l-2 border-ink ${
            mode === 'signup' ? 'bg-ink text-white' : 'bg-paper text-ink hover:bg-paper-tint'
          }`}
        >
          {t('tabSignUp')}
        </button>
      </div>

      {/* Dashboard / Role Selector */}
      <fieldset className="space-y-2.5">
        <legend className="text-sm font-bold text-ink">{t('selectDashboard')}</legend>
        <div className="grid grid-cols-2 gap-2">
          {roles.map(({ id, label, Icon }) => {
            const active = selectedRole === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setSelectedRole(id);
                  setError(null);
                  setSuccessMsg(null);
                }}
                className={`border px-3 py-3 text-left flex items-center gap-2.5 cursor-pointer transition-colors ${
                  active
                    ? 'bg-bottle text-white border-bottle font-bold'
                    : 'bg-paper text-ink border-rule hover:border-ink font-semibold'
                }`}
              >
                <Icon size={18} aria-hidden="true" className="shrink-0" />
                <span className="text-sm sm:text-base">{label}</span>
              </button>
            );
          })}
        </div>
        <p className="border-l-4 border-marigold bg-marigold-tint px-3 py-2 text-xs sm:text-sm text-ink">
          <strong>{activeMeta.label}:</strong> {activeMeta.desc}
        </p>
      </fieldset>

      {!supabaseConfigured && (
        <div role="status" className="border-l-4 border-bottle bg-paper-tint p-3.5 text-sm text-ink space-y-2.5">
          <div>
            Supabase authentication is not configured yet (add keys in <code>.env.local</code> for live {mode === 'signup' ? 'account creation' : 'login'}). You can preview the selected dashboard layout now:
          </div>
          <Link
            href={roleTargetPath[selectedRole]}
            className="inline-block bg-bottle text-white text-xs sm:text-sm font-semibold px-4 py-2 hover:bg-bottle-dark"
          >
            Open {activeMeta.label} Dashboard (setup preview) →
          </Link>
        </div>
      )}

      {error && (
        <div role="alert" className="border-l-4 border-danger bg-danger-tint p-3.5 text-sm text-danger">
          {error}
        </div>
      )}

      {successMsg && (
        <div role="status" className="border-l-4 border-bottle bg-bottle-tint p-3.5 text-sm text-bottle font-medium">
          {successMsg}
        </div>
      )}

      {mode === 'signin' ? (
        <form onSubmit={handleSignIn} className="space-y-4" noValidate>
          <div>
            <label htmlFor="login_email" className="block text-sm font-semibold text-ink mb-1">
              {t('email')}
            </label>
            <input
              id="login_email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
            />
          </div>

          <div>
            <label htmlFor="login_password" className="block text-sm font-semibold text-ink mb-1">
              {t('password')}
            </label>
            <input
              id="login_password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
            />
          </div>

          <button
            type="submit"
            disabled={submitting || !supabaseConfigured}
            className="w-full bg-bottle text-white font-semibold py-3 hover:bg-bottle-dark disabled:opacity-60 cursor-pointer"
          >
            {submitting ? t('signingIn') : `${t('signIn')} → ${activeMeta.label}`}
          </button>

          <div className="flex items-center justify-between text-sm pt-2">
            <Link href="/reset-password" className="text-bottle underline underline-offset-4">
              {t('forgotPassword')}
            </Link>
            <Link href="/" className="text-ink-muted hover:text-ink underline underline-offset-4">
              ← Home
            </Link>
          </div>
        </form>
      ) : (
        <form onSubmit={handleSignUp} className="space-y-4" noValidate>
          <p className="text-xs text-ink-muted">{t('signupApprovalNote')}</p>

          <div>
            <label htmlFor="signup_name" className="block text-sm font-semibold text-ink mb-1">
              {t('fullName')} *
            </label>
            <input
              id="signup_name"
              type="text"
              autoComplete="name"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
            />
          </div>

          <div>
            <label htmlFor="signup_phone" className="block text-sm font-semibold text-ink mb-1">
              {t('phone')} *
            </label>
            <input
              id="signup_phone"
              type="tel"
              placeholder="9876543210"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full border border-ink px-3 py-2.5 text-base bg-paper tabular-nums"
            />
          </div>

          <div>
            <label htmlFor="signup_email" className="block text-sm font-semibold text-ink mb-1">
              {t('email')} *
            </label>
            <input
              id="signup_email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="signup_password" className="block text-sm font-semibold text-ink mb-1">
                {t('password')} *
              </label>
              <input
                id="signup_password"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
              />
            </div>

            <div>
              <label htmlFor="signup_confirm" className="block text-sm font-semibold text-ink mb-1">
                {t('confirmPassword')} *
              </label>
              <input
                id="signup_confirm"
                type="password"
                autoComplete="new-password"
                minLength={8}
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full border border-ink px-3 py-2.5 text-base bg-paper"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-sm text-ink cursor-pointer">
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(e) => setTermsAccepted(e.target.checked)}
              className="mt-1 accent-[#114b36]"
              required
            />
            <span>{t('signupTerms')}</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full bg-bottle text-white font-semibold py-3 hover:bg-bottle-dark disabled:opacity-60 cursor-pointer"
          >
            {submitting ? t('creatingAccount') : `${t('createAccount')} → ${activeMeta.label}`}
          </button>

          <div className="text-right text-sm pt-1">
            <Link href="/" className="text-ink-muted hover:text-ink underline underline-offset-4">
              ← Home
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}
