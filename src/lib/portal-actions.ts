'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { requireActiveAdmin } from './auth';
import { sendWhatsAppTemplate } from './notifications';
import {
  assertTeacherOwnsBatch,
  requireActiveRole
} from './portal-auth';
import { getIndianFinancialYear } from './razorpay';
import { createSupabaseAdminClient } from './supabase/admin';
import { createSupabaseServerClient } from './supabase/server';

export async function recordCashPaymentAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const installmentId = String(formData.get('installment_id') ?? '');
  const amountRupees = Number(formData.get('amount_rupees') ?? 0);
  const referenceNote = String(formData.get('reference_note') ?? '').trim();

  if (!installmentId || Number.isNaN(amountRupees) || amountRupees <= 0) {
    return { ok: false, error: 'Enter a valid instalment and positive amount.' };
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, error: 'Server database unconfigured' };

  const { data: inst } = await admin
    .from('fee_installments')
    .select('id, student_id, label, amount_paise, paid_paise')
    .eq('id', installmentId)
    .maybeSingle<{
      id: string;
      student_id: string;
      label: { en?: string };
      amount_paise: number;
      paid_paise: number;
    }>();

  if (!inst) return { ok: false, error: 'Instalment not found.' };

  const amountPaise = Math.round(amountRupees * 100);
  const duePaise = Math.max(0, Number(inst.amount_paise) - Number(inst.paid_paise));
  if (amountPaise > duePaise) {
    return { ok: false, error: `Amount exceeds remaining balance (INR ${(duePaise / 100).toFixed(2)}).` };
  }

  const { data: payment, error: pErr } = await admin
    .from('payments')
    .insert({
      student_id: inst.student_id,
      amount_paise: amountPaise,
      method: 'cash',
      status: 'captured',
      provider_signature_verified: true,
      reference_note: referenceNote || 'Cash collected at office',
      recorded_by: auth.userId
    })
    .select('id')
    .single<{ id: string }>();

  if (pErr || !payment) return { ok: false, error: pErr?.message || 'Failed to record payment.' };

  await admin.from('payment_allocations').insert({
    payment_id: payment.id,
    installment_id: inst.id,
    allocated_paise: amountPaise
  });

  const newPaid = Number(inst.paid_paise) + amountPaise;
  await admin
    .from('fee_installments')
    .update({
      paid_paise: newPaid,
      status: newPaid >= Number(inst.amount_paise) ? 'paid' : 'partial'
    })
    .eq('id', inst.id);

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
    .eq('id', inst.student_id)
    .maybeSingle<{ full_name: string; admission_no: string }>();

  const { data: receiptNumber } = await admin.rpc('next_receipt_number', {
    p_financial_year: getIndianFinancialYear(),
    p_prefix: settings?.receipt_prefix || 'REC'
  });

  if (receiptNumber) {
    await admin.from('receipts').insert({
      receipt_number: receiptNumber,
      payment_id: payment.id,
      student_id: inst.student_id,
      snapshot: {
        receipt_number: receiptNumber,
        issued_at: new Date().toISOString(),
        centre_name: settings?.centre_name?.en || '[Coaching Centre Name]',
        centre_address: `${settings?.address_line?.en || ''}, ${settings?.city_state || ''} - ${settings?.pincode || ''}`,
        centre_phone: settings?.phone_e164 || '',
        gstin: settings?.gstin ?? null,
        student_name: student?.full_name || 'Student',
        admission_no: student?.admission_no || '',
        payment_method: 'cash',
        reference_note: referenceNote || 'Cash collected at office',
        amount_paise: amountPaise,
        items: [{ label: inst.label?.en || 'Fee Instalment', amount_paise: amountPaise }]
      }
    });
  }

  await admin.from('fee_audit_logs').insert({
    entity_type: 'payment',
    entity_id: payment.id,
    actor_id: auth.userId,
    action: 'admin.cash_payment_recorded',
    after_state: { installment_id: inst.id, amount_paise: amountPaise, receipt_number: receiptNumber }
  });

  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function createStudentRecordAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const schema = z.object({
    admission_no: z.string().trim().min(3).max(40),
    full_name: z.string().trim().min(2).max(120),
    dob: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    current_class: z.string().trim().min(1).max(40),
    batch_id: z.string().uuid().optional().or(z.literal(''))
  });

  const parsed = schema.safeParse({
    admission_no: String(formData.get('admission_no') ?? ''),
    full_name: String(formData.get('full_name') ?? ''),
    dob: String(formData.get('dob') ?? ''),
    current_class: String(formData.get('current_class') ?? ''),
    batch_id: String(formData.get('batch_id') ?? '')
  });

  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid student input' };

  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, error: 'Database unconfigured' };

  const { data: student, error } = await admin
    .from('students')
    .insert({
      admission_no: parsed.data.admission_no,
      full_name: parsed.data.full_name,
      dob: parsed.data.dob,
      current_class: parsed.data.current_class
    })
    .select('id')
    .single<{ id: string }>();

  if (error || !student) return { ok: false, error: error?.message || 'Could not create student' };

  if (parsed.data.batch_id) {
    await admin.from('enrollments').insert({
      student_id: student.id,
      batch_id: parsed.data.batch_id,
      status: 'active'
    });
  }

  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function markAttendanceAction(formData: FormData) {
  const auth = await requireActiveRole(['teacher', 'admin']);
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const batchId = String(formData.get('batch_id') ?? '');
  const sessionDate = String(formData.get('session_date') ?? '');
  if (!batchId || !/^\d{4}-\d{2}-\d{2}$/.test(sessionDate)) {
    return { ok: false, error: 'Valid batch and date are required.' };
  }

  if (auth.profile.role === 'teacher') {
    const owns = await assertTeacherOwnsBatch(auth.userId, batchId);
    if (!owns) return { ok: false, error: 'Forbidden: batch not assigned to you.' };
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, error: 'Database unconfigured' };

  const { data: session, error: sessErr } = await admin
    .from('attendance_sessions')
    .upsert(
      {
        batch_id: batchId,
        session_date: sessionDate,
        schedule_id: null,
        marked_by: auth.userId,
        marked_at: new Date().toISOString()
      },
      { onConflict: 'batch_id,session_date,schedule_id' }
    )
    .select('id')
    .single<{ id: string }>();

  if (sessErr || !session) return { ok: false, error: sessErr?.message || 'Could not create attendance session.' };

  for (const [key, value] of formData.entries()) {
    if (!key.startsWith('status_')) continue;
    const studentId = key.replace('status_', '');
    const status = String(value);
    if (!['present', 'absent', 'late', 'excused'].includes(status)) continue;

    await admin.from('attendance_records').upsert(
      {
        session_id: session.id,
        student_id: studentId,
        status
      },
      { onConflict: 'session_id,student_id' }
    );

    // Send WhatsApp absence alert if parent has active transactional consent
    if (status === 'absent') {
      const { data: links } = await admin
        .from('parent_student_links')
        .select('parent:parents(phone_e164, preferred_locale)')
        .eq('student_id', studentId);

      const { data: consent } = await admin
        .from('consent_records')
        .select('id')
        .eq('student_id', studentId)
        .eq('purpose', 'whatsapp_transactional')
        .is('withdrawn_at', null)
        .limit(1)
        .maybeSingle();

      const parentRow = (links?.[0]?.parent as unknown as { phone_e164: string; preferred_locale: string } | null) ?? null;
      if (parentRow) {
        await sendWhatsAppTemplate({
          toE164: parentRow.phone_e164,
          templateName: process.env.WHATSAPP_TEMPLATE_ABSENCE_ALERT || 'student_absent_v1',
          languageCode: parentRow.preferred_locale === 'en' ? 'en_IN' : parentRow.preferred_locale,
          bodyParameters: [sessionDate],
          hasConsent: Boolean(consent),
          relatedTable: 'attendance_sessions',
          relatedId: session.id
        });
      }
    }
  }

  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function createLiveClassAction(formData: FormData) {
  const auth = await requireActiveRole(['teacher', 'admin']);
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const batchId = String(formData.get('batch_id') ?? '');
  const titleEn = String(formData.get('title_en') ?? '').trim();
  const subjectEn = String(formData.get('subject_en') ?? '').trim();
  const provider = String(formData.get('provider') ?? 'google_meet');
  const joinUrl = String(formData.get('join_url') ?? '').trim();
  const startsAt = String(formData.get('starts_at') ?? '');
  const endsAt = String(formData.get('ends_at') ?? '');

  if (!batchId || !titleEn || !subjectEn || !joinUrl.startsWith('https://') || !startsAt || !endsAt) {
    return { ok: false, error: 'All fields are required and join URL must use https://.' };
  }

  if (auth.profile.role === 'teacher') {
    const owns = await assertTeacherOwnsBatch(auth.userId, batchId);
    if (!owns) return { ok: false, error: 'Forbidden: batch not assigned.' };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { error } = await supabase.from('live_classes').insert({
    batch_id: batchId,
    subject: { en: subjectEn },
    title: { en: titleEn },
    provider: ['zoom', 'google_meet', 'other'].includes(provider) ? provider : 'google_meet',
    join_url: joinUrl,
    starts_at: new Date(startsAt).toISOString(),
    ends_at: new Date(endsAt).toISOString(),
    passcode_note: String(formData.get('passcode_note') ?? '').trim() || null,
    created_by: auth.userId,
    is_published: true
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function createDoubtThreadAction(formData: FormData) {
  const auth = await requireActiveRole(['student', 'teacher', 'admin']);
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const batchId = String(formData.get('batch_id') ?? '');
  const subject = String(formData.get('subject') ?? '').trim();
  const title = String(formData.get('title') ?? '').trim();
  const body = String(formData.get('body') ?? '').trim();

  if (!batchId || subject.length < 2 || title.length < 4 || body.length < 10) {
    return { ok: false, error: 'Enter subject, title (4+ chars), and question details (10+ chars).' };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { error } = await supabase.from('doubt_threads').insert({
    batch_id: batchId,
    author_profile_id: auth.userId,
    subject,
    title,
    body,
    moderation_status: auth.profile.role === 'student' ? 'pending' : 'approved'
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function moderateDoubtThreadAction(formData: FormData) {
  const auth = await requireActiveRole(['teacher', 'admin']);
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const threadId = String(formData.get('thread_id') ?? '');
  const status = String(formData.get('status') ?? '');
  if (!threadId || !['approved', 'hidden', 'resolved', 'pending'].includes(status)) {
    return { ok: false, error: 'Invalid moderation action.' };
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { error } = await supabase
    .from('doubt_threads')
    .update({
      moderation_status: status,
      moderated_by: auth.userId,
      moderated_at: new Date().toISOString()
    })
    .eq('id', threadId);

  if (error) return { ok: false, error: error.message };
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function approveUserProfileAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const profileId = String(formData.get('profile_id') ?? '');
  const active = String(formData.get('is_active') ?? 'true') === 'true';
  const role = String(formData.get('role') ?? '');
  if (!profileId || !['parent', 'student', 'teacher', 'admin'].includes(role)) {
    return { ok: false, error: 'Invalid profile or role.' };
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return { ok: false, error: 'Database unconfigured' };

  const { error } = await admin
    .from('profiles')
    .update({
      role,
      is_active: active,
      approved_by: auth.userId,
      approved_at: active ? new Date().toISOString() : null
    })
    .eq('id', profileId);

  if (error) return { ok: false, error: error.message };

  await admin.from('admin_audit_logs').insert({
    actor_id: auth.userId,
    action: active ? 'profile.approved' : 'profile.deactivated',
    target_table: 'profiles',
    target_id: profileId,
    metadata: { role, is_active: active }
  });

  revalidatePath('/', 'layout');
  return { ok: true };
}
