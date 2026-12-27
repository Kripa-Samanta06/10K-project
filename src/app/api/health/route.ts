import { NextResponse } from 'next/server';
import {
  getResendStatus,
  getSupabaseAdminStatus,
  getSupabasePublicStatus,
  getTurnstileStatus,
  getWhatsAppStatus
} from '@/lib/env';

export async function GET() {
  return NextResponse.json({
    ok: true,
    services: {
      supabasePublic: getSupabasePublicStatus().configured,
      supabaseAdmin: getSupabaseAdminStatus().configured,
      turnstile: getTurnstileStatus().configured,
      resend: getResendStatus().configured,
      whatsapp: getWhatsAppStatus().configured
    }
  });
}
