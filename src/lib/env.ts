export interface ServiceStatus {
  configured: boolean;
  missing: string[];
}

export function getSupabasePublicStatus(): ServiceStatus {
  const missing: string[] = [];
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) missing.push('NEXT_PUBLIC_SUPABASE_URL');
  if (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) missing.push('NEXT_PUBLIC_SUPABASE_ANON_KEY');
  return { configured: missing.length === 0, missing };
}

export function getSupabaseAdminStatus(): ServiceStatus {
  const missing = getSupabasePublicStatus().missing;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push('SUPABASE_SERVICE_ROLE_KEY');
  return { configured: missing.length === 0, missing };
}

export function getTurnstileStatus(): ServiceStatus {
  const missing: string[] = [];
  if (!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY) missing.push('NEXT_PUBLIC_TURNSTILE_SITE_KEY');
  if (!process.env.TURNSTILE_SECRET_KEY) missing.push('TURNSTILE_SECRET_KEY');
  return { configured: missing.length === 0, missing };
}

export function getResendStatus(): ServiceStatus {
  const missing: string[] = [];
  if (!process.env.RESEND_API_KEY) missing.push('RESEND_API_KEY');
  if (!process.env.EMAIL_FROM) missing.push('EMAIL_FROM');
  return { configured: missing.length === 0, missing };
}

export function getWhatsAppStatus(): ServiceStatus {
  const missing: string[] = [];
  if (!process.env.WHATSAPP_ACCESS_TOKEN) missing.push('WHATSAPP_ACCESS_TOKEN');
  if (!process.env.WHATSAPP_PHONE_NUMBER_ID) missing.push('WHATSAPP_PHONE_NUMBER_ID');
  return { configured: missing.length === 0, missing };
}

export function getRazorpayStatus(): ServiceStatus {
  const missing: string[] = [];
  if (!process.env.RAZORPAY_KEY_ID) missing.push('RAZORPAY_KEY_ID');
  if (!process.env.RAZORPAY_KEY_SECRET) missing.push('RAZORPAY_KEY_SECRET');
  return { configured: missing.length === 0, missing };
}

export function getRazorpayWebhookStatus(): ServiceStatus {
  const missing: string[] = [];
  if (!process.env.RAZORPAY_WEBHOOK_SECRET) missing.push('RAZORPAY_WEBHOOK_SECRET');
  return { configured: missing.length === 0, missing };
}

export function getBunnyStatus(): ServiceStatus {
  const missing: string[] = [];
  if (!process.env.BUNNY_STREAM_LIBRARY_ID) missing.push('BUNNY_STREAM_LIBRARY_ID');
  if (!process.env.BUNNY_STREAM_TOKEN_KEY) missing.push('BUNNY_STREAM_TOKEN_KEY');
  return { configured: missing.length === 0, missing };
}

export function getSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000';
  return raw.replace(/\/$/, '');
}
