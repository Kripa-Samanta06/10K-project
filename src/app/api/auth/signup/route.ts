import { NextResponse } from 'next/server';
import { getSupabaseAdminStatus } from '@/lib/env';
import { enforceRateLimit, extractClientIp, hashIp } from '@/lib/security';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { signupSchema } from '@/lib/validation';

/**
 * Role-requested Sign Up endpoint.
 * SECURITY INVARIANT:
 * New accounts are ALWAYS inserted with `is_active = false` in `profiles`.
 * Selecting `parent`, `student`, `teacher`, or `admin` records the requested role
 * for admin verification — it NEVER grants instant access to private records.
 */
export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = signupSchema.safeParse(rawBody);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.issues.forEach((issue) => {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    });
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Check the highlighted fields.', fieldErrors },
      { status: 400 }
    );
  }

  const ipHash = hashIp(extractClientIp(request));
  const allowed = await enforceRateLimit(`signup:${ipHash}`, 5, 900);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Too many sign-up attempts. Please wait 15 minutes and try again.' },
      { status: 429 }
    );
  }

  const adminStatus = getSupabaseAdminStatus();
  const admin = createSupabaseAdminClient();
  if (!adminStatus.configured || !admin) {
    return NextResponse.json(
      {
        error: `Supabase is not configured yet (missing ${adminStatus.missing.join(', ')}). Add them to .env.local to register real accounts.`
      },
      { status: 503 }
    );
  }

  const { role, full_name, phone, email, password, preferred_locale } = parsed.data;

  const { data: created, error: authErr } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: false,
    user_metadata: { full_name, requested_role: role }
  });

  if (authErr || !created.user) {
    const msg = authErr?.message || 'Could not create account.';
    const status = msg.toLowerCase().includes('already') ? 409 : 400;
    return NextResponse.json({ error: msg }, { status });
  }

  const { error: profileErr } = await admin.from('profiles').insert({
    id: created.user.id,
    role,
    full_name,
    phone_e164: phone,
    preferred_locale,
    is_active: false
  });

  if (profileErr) {
    // Roll back Auth user so we never leave orphan users without profiles
    await admin.auth.admin.deleteUser(created.user.id);
    return NextResponse.json(
      { error: profileErr.message || 'Could not save account profile.' },
      { status: 500 }
    );
  }

  await admin.from('admin_audit_logs').insert({
    actor_id: created.user.id,
    action: 'account.signup_pending_approval',
    target_table: 'profiles',
    target_id: created.user.id,
    metadata: { requested_role: role }
  });

  return NextResponse.json(
    {
      ok: true,
      user_id: created.user.id,
      requested_role: role,
      status: 'pending_approval',
      message: `Your ${role} account request has been created and is awaiting admin approval before sign-in.`
    },
    { status: 201 }
  );
}
