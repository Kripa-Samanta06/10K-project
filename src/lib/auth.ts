import { createSupabaseServerClient } from './supabase/server';
import type { ProfileRecord } from './types';

export interface AuthContext {
  configured: boolean;
  userId: string | null;
  email: string | null;
  profile: ProfileRecord | null;
}

export async function getAuthContext(): Promise<AuthContext> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return { configured: false, userId: null, email: null, profile: null };
  }

  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return { configured: true, userId: null, email: null, profile: null };
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, role, full_name, phone_e164, preferred_locale, is_active')
    .eq('id', user.id)
    .maybeSingle<ProfileRecord>();

  return {
    configured: true,
    userId: user.id,
    email: user.email ?? null,
    profile: profile ?? null
  };
}

export async function requireActiveAdmin(): Promise<
  | { ok: true; userId: string; profile: ProfileRecord }
  | { ok: false; reason: 'unconfigured' | 'unauthenticated' | 'inactive' | 'forbidden' }
> {
  const ctx = await getAuthContext();
  if (!ctx.configured) return { ok: false, reason: 'unconfigured' };
  if (!ctx.userId) return { ok: false, reason: 'unauthenticated' };
  if (!ctx.profile || !ctx.profile.is_active) return { ok: false, reason: 'inactive' };
  if (ctx.profile.role !== 'admin') return { ok: false, reason: 'forbidden' };
  return { ok: true, userId: ctx.userId, profile: ctx.profile };
}
