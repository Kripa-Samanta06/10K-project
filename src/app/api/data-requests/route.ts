import { NextResponse } from 'next/server';
import { enforceRateLimit, extractClientIp, hashIp } from '@/lib/security';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';
import { dataRequestSchema } from '@/lib/validation';

export async function POST(request: Request) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = dataRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message || 'Please check your input.' },
      { status: 400 }
    );
  }

  const ipHash = hashIp(extractClientIp(request));
  const allowed = await enforceRateLimit(`data_request:${ipHash}`, 5, 3600);
  if (!allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please wait and try again later.' },
      { status: 429 }
    );
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json(
      { error: 'Database is not configured yet. Set Supabase environment variables in .env.local.' },
      { status: 503 }
    );
  }

  const { data, error } = await admin
    .from('data_requests')
    .insert({
      requester_name: parsed.data.requester_name,
      requester_contact: parsed.data.requester_contact,
      request_type: parsed.data.request_type,
      details: parsed.data.details,
      status: 'received'
    })
    .select('id')
    .single<{ id: string }>();

  if (error || !data) {
    return NextResponse.json(
      { error: 'Could not record your request. Please try again.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ id: data.id }, { status: 201 });
}
