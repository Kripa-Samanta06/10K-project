import { NextResponse } from 'next/server';
import { getRazorpayWebhookStatus } from '@/lib/env';
import {
  getIndianFinancialYear,
  hashPayload,
  verifyRazorpayWebhookSignature
} from '@/lib/razorpay';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

interface RazorpayWebhookBody {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id: string;
        order_id?: string;
        amount: number;
        method?: string;
        status?: string;
      };
    };
    refund?: {
      entity?: {
        id: string;
        payment_id: string;
        amount: number;
        status?: string;
      };
    };
  };
}

function mapMethod(raw?: string): 'razorpay_upi' | 'razorpay_card' | 'razorpay_netbanking' | 'razorpay_wallet' {
  if (raw === 'card') return 'razorpay_card';
  if (raw === 'netbanking') return 'razorpay_netbanking';
  if (raw === 'wallet') return 'razorpay_wallet';
  return 'razorpay_upi';
}

export async function POST(request: Request) {
  const whStatus = getRazorpayWebhookStatus();
  if (!whStatus.configured) {
    return NextResponse.json(
      { error: `Missing ${whStatus.missing.join(', ')}` },
      { status: 503 }
    );
  }

  // CRITICAL: Read raw text body BEFORE JSON.parse for exact HMAC signature check
  const rawBody = await request.text();
  const signature = request.headers.get('x-razorpay-signature') ?? '';
  const eventIdHeader = request.headers.get('x-razorpay-event-id');

  const valid = verifyRazorpayWebhookSignature({
    rawBody,
    signature,
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? ''
  });

  if (!valid) {
    return NextResponse.json({ error: 'Invalid webhook signature' }, { status: 400 });
  }

  let body: RazorpayWebhookBody;
  try {
    body = JSON.parse(rawBody) as RazorpayWebhookBody;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON payload' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) {
    return NextResponse.json({ error: 'Database unconfigured' }, { status: 503 });
  }

  const payloadHash = hashPayload(rawBody);
  const eventId = eventIdHeader || `${body.event}:${payloadHash.slice(0, 24)}`;

  // Idempotency guard via UNIQUE(provider, event_id)
  const { error: eventInsertErr } = await admin.from('webhook_events').insert({
    provider: 'razorpay',
    event_id: eventId,
    event_type: body.event,
    payload_hash: payloadHash,
    status: 'received'
  });

  if (eventInsertErr) {
    if (eventInsertErr.code === '23505') {
      return NextResponse.json({ ok: true, duplicate: true });
    }
    return NextResponse.json({ error: 'Failed to log webhook event' }, { status: 500 });
  }

  try {
    if (body.event === 'payment.captured' && body.payload?.payment?.entity) {
      const entity = body.payload.payment.entity;
      const { data: order } = await admin
        .from('payment_orders')
        .select('id, student_id, installment_ids, amount_paise, status')
        .eq('razorpay_order_id', entity.order_id ?? '')
        .maybeSingle<{
          id: string;
          student_id: string;
          installment_ids: string[];
          amount_paise: number;
          status: string;
        }>();

      if (order && Number(entity.amount) === Number(order.amount_paise)) {
        const { data: existingPayment } = await admin
          .from('payments')
          .select('id, status')
          .eq('provider_payment_id', entity.id)
          .maybeSingle<{ id: string; status: string }>();

        let paymentId = existingPayment?.id ?? null;

        if (!existingPayment) {
          const { data: inserted } = await admin
            .from('payments')
            .insert({
              payment_order_id: order.id,
              student_id: order.student_id,
              amount_paise: entity.amount,
              method: mapMethod(entity.method),
              status: 'captured',
              provider_payment_id: entity.id,
              provider_signature_verified: true
            })
            .select('id')
            .single<{ id: string }>();
          paymentId = inserted?.id ?? null;
        } else if (existingPayment.status !== 'captured') {
          await admin
            .from('payments')
            .update({ status: 'captured', provider_signature_verified: true })
            .eq('id', existingPayment.id);
        }

        if (paymentId && existingPayment?.status !== 'captured') {
          // Allocate paise across installments without double counting
          let remaining = Number(entity.amount);
          const { data: insts } = await admin
            .from('fee_installments')
            .select('id, label, amount_paise, paid_paise')
            .in('id', order.installment_ids)
            .returns<Array<{ id: string; label: { en?: string }; amount_paise: number; paid_paise: number }>>();

          const receiptItems: Array<{ label: string; amount_paise: number }> = [];

          for (const inst of insts ?? []) {
            if (remaining <= 0) break;
            const due = Math.max(0, Number(inst.amount_paise) - Number(inst.paid_paise));
            const alloc = Math.min(due, remaining);
            if (alloc <= 0) continue;

            const { error: allocErr } = await admin.from('payment_allocations').insert({
              payment_id: paymentId,
              installment_id: inst.id,
              allocated_paise: alloc
            });
            if (!allocErr) {
              const newPaid = Number(inst.paid_paise) + alloc;
              await admin
                .from('fee_installments')
                .update({
                  paid_paise: newPaid,
                  status: newPaid >= Number(inst.amount_paise) ? 'paid' : 'partial'
                })
                .eq('id', inst.id);
              receiptItems.push({ label: inst.label?.en || 'Fee Instalment', amount_paise: alloc });
              remaining -= alloc;
            }
          }

          await admin.from('payment_orders').update({ status: 'paid' }).eq('id', order.id);

          // Unique sequential receipt number
          const { data: settings } = await admin
            .from('site_settings')
            .select('centre_name, address_line, city_state, pincode, phone_e164, gstin, receipt_prefix')
            .eq('id', 1)
            .maybeSingle<{
              centre_name: { en?: string };
              address_line: { en?: string };
              city_state: string;
              pincode: string;
              phone_e164: string;
              gstin: string | null;
              receipt_prefix: string;
            }>();

          const { data: student } = await admin
            .from('students')
            .select('full_name, admission_no')
            .eq('id', order.student_id)
            .maybeSingle<{ full_name: string; admission_no: string }>();

          const fy = getIndianFinancialYear();
          const { data: receiptNumber } = await admin.rpc('next_receipt_number', {
            p_financial_year: fy,
            p_prefix: settings?.receipt_prefix || 'REC'
          });

          if (receiptNumber) {
            await admin.from('receipts').insert({
              receipt_number: receiptNumber,
              payment_id: paymentId,
              student_id: order.student_id,
              snapshot: {
                receipt_number: receiptNumber,
                issued_at: new Date().toISOString(),
                centre_name: settings?.centre_name?.en || '[Coaching Centre Name]',
                centre_address: `${settings?.address_line?.en || ''}, ${settings?.city_state || ''} - ${settings?.pincode || ''}`,
                centre_phone: settings?.phone_e164 || '',
                gstin: settings?.gstin ?? null,
                student_name: student?.full_name || 'Student',
                admission_no: student?.admission_no || '',
                payment_method: mapMethod(entity.method),
                provider_payment_id: entity.id,
                amount_paise: entity.amount,
                items: receiptItems.length > 0 ? receiptItems : [{ label: 'Fee payment', amount_paise: entity.amount }]
              }
            });
          }

          await admin.from('fee_audit_logs').insert({
            entity_type: 'payment',
            entity_id: paymentId,
            action: 'razorpay.payment_captured',
            after_state: { amount_paise: entity.amount, razorpay_payment_id: entity.id, receipt_number: receiptNumber }
          });
        }
      }
    } else if (body.event === 'payment.failed' && body.payload?.payment?.entity) {
      const entity = body.payload.payment.entity;
      await admin
        .from('payments')
        .update({ status: 'failed' })
        .eq('provider_payment_id', entity.id);
    } else if (
      (body.event === 'refund.created' || body.event === 'refund.processed') &&
      body.payload?.refund?.entity
    ) {
      const ref = body.payload.refund.entity;
      const { data: payment } = await admin
        .from('payments')
        .select('id, amount_paise')
        .eq('provider_payment_id', ref.payment_id)
        .maybeSingle<{ id: string; amount_paise: number }>();

      if (payment) {
        await admin.from('refunds').upsert(
          {
            payment_id: payment.id,
            provider_refund_id: ref.id,
            amount_paise: ref.amount,
            reason: 'Razorpay webhook refund',
            status: body.event === 'refund.processed' ? 'processed' : 'pending',
            processed_at: body.event === 'refund.processed' ? new Date().toISOString() : null
          },
          { onConflict: 'provider_refund_id' }
        );

        if (body.event === 'refund.processed') {
          const fullRefund = Number(ref.amount) >= Number(payment.amount_paise);
          await admin
            .from('payments')
            .update({ status: fullRefund ? 'refunded' : 'partially_refunded' })
            .eq('id', payment.id);

          await admin.from('fee_audit_logs').insert({
            entity_type: 'refund',
            entity_id: payment.id,
            action: 'razorpay.refund_processed',
            after_state: { refund_id: ref.id, amount_paise: ref.amount }
          });
        }
      }
    }

    await admin
      .from('webhook_events')
      .update({ status: 'processed', processed_at: new Date().toISOString() })
      .eq('provider', 'razorpay')
      .eq('event_id', eventId);

    return NextResponse.json({ ok: true });
  } catch (err) {
    await admin
      .from('webhook_events')
      .update({ status: 'failed', error_message: err instanceof Error ? err.message : 'Error' })
      .eq('provider', 'razorpay')
      .eq('event_id', eventId);

    return NextResponse.json({ error: 'Webhook processing error' }, { status: 500 });
  }
}
