import crypto from 'node:crypto';
import { getTurnstileStatus } from './env';
import { createSupabaseAdminClient } from './supabase/admin';

export function hashIp(ip: string): string {
  const salt = process.env.IP_HASH_SALT || 'local-dev-salt-change-in-production';
  return crypto.createHash('sha256').update(`${salt}:${ip}`).digest('hex');
}

export function extractClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0]?.trim() || 'unknown';
  }
  return request.headers.get('x-real-ip') || 'unknown';
}

export interface TurnstileVerification {
  ok: boolean;
  reason: 'verified' | 'not_configured_dev_bypass' | 'missing_secret_prod' | 'missing_token' | 'rejected';
}

export async function verifyTurnstileToken(
  token: string,
  remoteIp: string
): Promise<TurnstileVerification> {
  const status = getTurnstileStatus();
  if (!status.configured) {
    if (process.env.NODE_ENV === 'production') {
      return { ok: false, reason: 'missing_secret_prod' };
    }
    return { ok: true, reason: 'not_configured_dev_bypass' };
  }

  if (!token) {
    return { ok: false, reason: 'missing_token' };
  }

  try {
    const body = new URLSearchParams({
      secret: process.env.TURNSTILE_SECRET_KEY ?? '',
      response: token,
      remoteip: remoteIp
    });

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body
    });

    if (!res.ok) {
      return { ok: false, reason: 'rejected' };
    }

    const data = (await res.json()) as { success?: boolean };
    return data.success ? { ok: true, reason: 'verified' } : { ok: false, reason: 'rejected' };
  } catch {
    return { ok: false, reason: 'rejected' };
  }
}

// In-memory fallback limiter strictly for local single-process dev when DB is absent
const memoryBuckets = new Map<string, { hits: number; resetAt: number }>();

export async function enforceRateLimit(
  bucketKey: string,
  maxHits: number,
  windowSeconds: number
): Promise<boolean> {
  const admin = createSupabaseAdminClient();
  if (admin) {
    const { data, error } = await admin.rpc('check_rate_limit', {
      p_bucket_key: bucketKey,
      p_max_hits: maxHits,
      p_window_seconds: windowSeconds
    });
    if (!error && typeof data === 'boolean') {
      return data;
    }
  }

  const now = Date.now();
  const entry = memoryBuckets.get(bucketKey);
  if (!entry || entry.resetAt <= now) {
    memoryBuckets.set(bucketKey, { hits: 1, resetAt: now + windowSeconds * 1000 });
    return true;
  }
  if (entry.hits >= maxHits) {
    return false;
  }
  entry.hits += 1;
  return true;
}

export function safeInternalRedirect(target: string | null | undefined, fallback: string): string {
  if (!target) return fallback;
  if (!target.startsWith('/') || target.startsWith('//')) return fallback;
  return target;
}

export function computeGstPaise(subtotalPaise: number, gstRateBps: number): number {
  return Math.round((subtotalPaise * gstRateBps) / 10000);
}
