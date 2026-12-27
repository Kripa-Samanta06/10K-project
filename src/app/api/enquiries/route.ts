import { NextResponse } from 'next/server';
import { sendTransactionalEmail, sendWhatsAppTemplate } from '@/lib/notifications';
import { enforceRateLimit, extractClientIp, hashIp, verifyTurnstileToken } from '@/lib/security';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { enquirySchema } from '@/lib/validation';

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = enquirySchema.safeParse(rawBody);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    parsed.error.issues.forEach((issue) => {
      const key = String(issue.path[0] ?? 'form');
      if (!fieldErrors[key]) fieldErrors[key] = issue.message;
    });
    return NextResponse.json(
      { error: 'Please check the highlighted fields.', fieldErrors },
      { status: 400 }
    );
  }

  const input = parsed.data;
  const ip = extractClientIp(request);
  const ipHash = hashIp(ip);

  // Rate limit: 5 enquiries per 15 minutes per IP hash
  const allowed = await enforceRateLimit(`enquiry:${ipHash}`, 5, 900);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Too many requests from this connection. Please wait 15 minutes and try again.' },
      { status: 429 }
    );
  }

  // Verify Cloudflare Turnstile (fail-closed in production if unconfigured)
  const turnstile = await verifyTurnstileToken(input.turnstile_token, ip);
  if (!turnstile.ok) {
    const status = turnstile.reason === 'missing_secret_prod' ? 503 : 400;
    const message =
      turnstile.reason === 'missing_secret_prod'
        ? 'Spam verification is not configured on the server yet (missing TURNSTILE_SECRET_KEY).'
        : 'Please complete the spam verification check and try again.';
    return NextResponse.json({ error: message }, { status });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      {
        error:
          'Database is not configured yet. Add NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, and SUPABASE_SERVICE_ROLE_KEY to .env.local.'
      },
      { status: 503 }
    );
  }

  const { data: inserted, error: insertError } = await admin
    .from('enquiries')
    .insert({
      student_name: input.student_name,
      parent_name: input.parent_name,
      phone_e164: input.phone,
      email: input.email || null,
      student_class: input.student_class,
      course_id: input.course_id || null,
      batch_id: input.batch_id || null,
      request_type: input.request_type,
      preferred_demo_slot: input.preferred_demo_slot || null,
      message: input.message || null,
      preferred_locale: input.preferred_locale,
      status: 'new',
      callback_consent_at: new Date().toISOString(),
      whatsapp_opt_in: input.whatsapp_opt_in,
      source_page: 'enquire'
    })
    .select('id')
    .single<{ id: string }>();

  if (insertError || !inserted) {
    return NextResponse.json(
      { error: 'Unable to save your enquiry right now. Please try again.' },
      { status: 500 }
    );
  }

  // Trigger real staff & parent notifications (truthfully reports not_configured if keys missing)
  const staffEmailAddr = process.env.STAFF_ALERT_EMAIL;
  const staffEmailRes = staffEmailAddr
    ? await sendTransactionalEmail({
        to: staffEmailAddr,
        subject: `New ${input.request_type === 'demo_class' ? 'demo class' : 'admission'} enquiry (${input.student_class})`,
        text: [
          `Reference ID: ${inserted.id}`,
          `Student: ${input.student_name}`,
          `Parent: ${input.parent_name}`,
          `Phone: ${input.phone}`,
          `Email: ${input.email || 'Not provided'}`,
          `Class: ${input.student_class}`,
          `Preferred demo slot: ${input.preferred_demo_slot || 'Not specified'}`,
          `Message: ${input.message || 'None'}`
        ].join('\n'),
        templateKey: 'staff_new_enquiry',
        relatedTable: 'enquiries',
        relatedId: inserted.id
      })
    : { status: 'not_configured' as const };

  const parentEmailRes = input.email
    ? await sendTransactionalEmail({
        to: input.email,
        subject: `Enquiry received — Reference ${inserted.id.slice(0, 8)}`,
        text: `Dear ${input.parent_name},\n\nWe have received your ${
          input.request_type === 'demo_class' ? 'demo class request' : 'admission enquiry'
        } for ${input.student_name}. Our office will contact you shortly.\n\nReference ID: ${inserted.id}`,
        templateKey: 'parent_enquiry_ack',
        relatedTable: 'enquiries',
        relatedId: inserted.id
      })
    : { status: 'skipped_no_consent' as const };

  const parentWhatsAppRes = await sendWhatsAppTemplate({
    toE164: input.phone,
    templateName: process.env.WHATSAPP_TEMPLATE_ENQUIRY_ACK || 'enquiry_received_v1',
    languageCode: input.preferred_locale === 'en' ? 'en_IN' : input.preferred_locale,
    bodyParameters: [input.parent_name, input.student_name, inserted.id.slice(0, 8)],
    hasConsent: input.whatsapp_opt_in,
    relatedTable: 'enquiries',
    relatedId: inserted.id
  });

  return NextResponse.json(
    {
      id: inserted.id,
      notifications: {
        staffEmail: staffEmailRes.status,
        parentEmail: parentEmailRes.status,
        parentWhatsApp: parentWhatsAppRes.status
      }
    },
    { status: 201 }
  );
}
