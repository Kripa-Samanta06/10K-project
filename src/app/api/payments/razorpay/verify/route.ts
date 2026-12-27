import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getRazorpayStatus } from '@/lib/env';
import { assertParentOwnsStudent, getStudentForProfile, requireActiveRole } from '@/lib/portal-auth';
import { verifyRazorpayCheckoutSignature } from '@/lib/razorpay';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const verifySchema = z.object({
  razorpay_order_id: z.string().min(4),
  razorpay_payment_id: z.string().min(4),
  razorpay_signature: z.string().min(10)
});

export async function POST(request: Request) {
  const auth = await requireActiveRole(['parent', 'student', 'admin']);
  if (!auth.ok) {
    const status = auth.reason === 'unconfigured' ? 503 : auth.reason === 'unauthenticated' ? 401 : 403;
    return NextResponse.json({ error: `Access denied (${auth.reason})` }, { status });
  }

  const rzpStatus = getRazorpayStatus();
  if (!rzpStatus.configured) {
    return NextResponse.json({ error: 'Razorpay is not configured yet.' }, { status: 503 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = verifySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Missing payment verification fields.' }, { status: 400 });
  }

  const isValid = verifyRazorpayCheckoutSignature({
    orderId: parsed.data.razorpay_order_id,
    paymentId: parsed.data.razorpay_payment_id,
    signature: parsed.data.razorpay_signature,
    keySecret: process.env.RAZORPAY_KEY_SECRET ?? ''
  });

  if (!isValid) {
    return NextResponse.json({ error: 'Invalid Razorpay signature.' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Server database unconfigured.' }, { status: 503 });
  }

  const { data: order } = await admin
    .from('payment_orders')
    .select('id, student_id, amount_paise, status')
    .eq('razorpay_order_id', parsed.data.razorpay_order_id)
    .maybeSingle<{ id: string; student_id: string; amount_paise: number; status: string }>();

  if (!order) {
    return NextResponse.json({ error: 'Payment order not found.' }, { status: 404 });
  }

  if (auth.profile.role === 'parent') {
    const owns = await assertParentOwnsStudent(auth.userId, order.student_id);
    if (!owns) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  } else if (auth.profile.role === 'student') {
    const self = await getStudentForProfile(auth.userId);
    if (!self || self.id !== order.student_id) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Record verified attempt as 'authorized' — final 'paid' & receipt issuance happens on webhook payment.captured
  await admin.from('payments').upsert(
    {
      payment_order_id: order.id,
      student_id: order.student_id,
      amount_paise: order.amount_paise,
      method: 'razorpay_upi',
      status: 'authorized',
      provider_payment_id: parsed.data.razorpay_payment_id,
      provider_signature_verified: true
    },
    { onConflict: 'provider_payment_id', ignoreDuplicates: true }
  );

  await admin
    .from('payment_orders')
    .update({ status: order.status === 'paid' ? 'paid' : 'attempted' })
    .eq('id', order.id);

  return NextResponse.json({
    verified: true,
    status: 'awaiting_webhook_capture',
    message: 'Payment signature verified. Receipt will be issued once Razorpay confirms capture.'
  });
}
