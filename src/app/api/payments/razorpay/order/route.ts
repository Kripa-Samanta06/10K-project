import crypto from 'node:crypto';
import { NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { z } from 'zod';
import { getRazorpayStatus } from '@/lib/env';
import { assertParentOwnsStudent, getStudentForProfile, requireActiveRole } from '@/lib/portal-auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

const orderRequestSchema = z.object({
  student_id: z.string().uuid(),
  installment_ids: z.array(z.string().uuid()).min(1).max(20)
});

export async function POST(request: Request) {
  const auth = await requireActiveRole(['parent', 'student', 'admin']);
  if (!auth.ok) {
    const status = auth.reason === 'unconfigured' ? 503 : auth.reason === 'unauthenticated' ? 401 : 403;
    return NextResponse.json({ error: `Access denied (${auth.reason})` }, { status });
  }

  const rzpStatus = getRazorpayStatus();
  if (!rzpStatus.configured) {
    return NextResponse.json(
      { error: `Razorpay is not configured yet (missing ${rzpStatus.missing.join(', ')}).` },
      { status: 503 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body.' }, { status: 400 });
  }

  const parsed = orderRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: 'Invalid student or installment selection.' }, { status: 400 });
  }

  const { student_id, installment_ids } = parsed.data;

  // Enforce strict ownership check (one student/parent can NEVER order for another)
  if (auth.profile.role === 'parent') {
    const owns = await assertParentOwnsStudent(auth.userId, student_id);
    if (!owns) return NextResponse.json({ error: 'Forbidden: student not linked to your account.' }, { status: 403 });
  } else if (auth.profile.role === 'student') {
    const self = await getStudentForProfile(auth.userId);
    if (!self || self.id !== student_id) {
      return NextResponse.json({ error: 'Forbidden: cannot pay for another student.' }, { status: 403 });
    }
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Server database client unconfigured.' }, { status: 503 });
  }

  // Server-side ONLY amount calculation from authoritative DB installments
  const { data: installments, error: fetchErr } = await admin
    .from('fee_installments')
    .select('id, student_id, amount_paise, paid_paise, status')
    .in('id', installment_ids)
    .eq('student_id', student_id)
    .returns<
      Array<{
        id: string;
        student_id: string;
        amount_paise: number;
        paid_paise: number;
        status: string;
      }>
    >();

  if (fetchErr || !installments || installments.length !== installment_ids.length) {
    return NextResponse.json({ error: 'One or more fee instalments are invalid.' }, { status: 400 });
  }

  let amountPaise = 0;
  for (const inst of installments) {
    if (inst.status === 'paid' || inst.status === 'waived') {
      return NextResponse.json({ error: 'Selected instalment is already settled.' }, { status: 409 });
    }
    const due = Math.max(0, Number(inst.amount_paise) - Number(inst.paid_paise));
    amountPaise += due;
  }

  if (amountPaise <= 0) {
    return NextResponse.json({ error: 'No pending balance due for selected instalments.' }, { status: 400 });
  }

  const keyId = process.env.RAZORPAY_KEY_ID ?? '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET ?? '';
  const razorpay = new Razorpay({ key_id: keyId, key_secret: keySecret });
  const idempotencyKey = crypto.randomUUID();

  try {
    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: 'INR',
      receipt: `inst_${idempotencyKey.slice(0, 18)}`,
      notes: {
        student_id,
        installment_ids: installment_ids.join(',')
      }
    });

    const { error: saveErr } = await admin.from('payment_orders').insert({
      student_id,
      installment_ids,
      amount_paise: amountPaise,
      currency: 'INR',
      razorpay_order_id: order.id,
      idempotency_key: idempotencyKey,
      status: 'created',
      created_by: auth.userId
    });

    if (saveErr) {
      return NextResponse.json({ error: 'Could not persist payment order.' }, { status: 500 });
    }

    return NextResponse.json({
      razorpay_order_id: order.id,
      amount_paise: amountPaise,
      currency: 'INR',
      key_id: keyId
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Razorpay order creation failed.' },
      { status: 502 }
    );
  }
}
