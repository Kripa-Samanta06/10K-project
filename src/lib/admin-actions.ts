'use server';

import { revalidatePath } from 'next/cache';
import { requireActiveAdmin } from './auth';
import { createSupabaseServerClient } from './supabase/server';
import {
  allowedEnquiryTransitions,
  batchInputSchema,
  courseInputSchema,
  enquiryStatusSchema,
  facultyInputSchema,
  feeStructureInputSchema,
  noticeInputSchema,
  siteSettingsInputSchema
} from './validation';

async function auditAdminAction(
  actorId: string,
  action: string,
  targetTable: string,
  targetId: string,
  metadata: Record<string, unknown> = {}
) {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return;
  try {
    await supabase.from('admin_audit_logs').insert({
      actor_id: actorId,
      action,
      target_table: targetTable,
      target_id: targetId,
      metadata
    });
  } catch {
    // Audit logging failure should not crash response
  }
}

export async function signOutAction(locale: string) {
  const supabase = await createSupabaseServerClient();
  if (supabase) {
    await supabase.auth.signOut();
  }
  revalidatePath(`/${locale}`, 'layout');
}

export async function updateEnquiryStatusAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const id = String(formData.get('id') ?? '');
  const nextStatusRaw = String(formData.get('status') ?? '');
  const parsed = enquiryStatusSchema.safeParse(nextStatusRaw);
  if (!id || !parsed.success) return { ok: false, error: 'Invalid status' };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { data: current } = await supabase
    .from('enquiries')
    .select('status')
    .eq('id', id)
    .maybeSingle<{ status: string }>();

  if (!current) return { ok: false, error: 'Enquiry not found' };

  if (
    current.status !== parsed.data &&
    !(allowedEnquiryTransitions[current.status] ?? []).includes(parsed.data)
  ) {
    return { ok: false, error: `Cannot transition from ${current.status} to ${parsed.data}` };
  }

  const { error } = await supabase
    .from('enquiries')
    .update({ status: parsed.data })
    .eq('id', id);

  if (error) return { ok: false, error: error.message };

  await auditAdminAction(auth.userId, 'enquiry.status_changed', 'enquiries', id, {
    from: current.status,
    to: parsed.data
  });

  revalidatePath('/en/admin/enquiries');
  revalidatePath('/hi/admin/enquiries');
  revalidatePath('/bn/admin/enquiries');
  return { ok: true };
}

export async function addEnquiryNoteAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const enquiryId = String(formData.get('enquiry_id') ?? '');
  const note = String(formData.get('note') ?? '').trim();
  if (!enquiryId || note.length === 0) return { ok: false, error: 'Note cannot be empty' };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { error } = await supabase.from('enquiry_notes').insert({
    enquiry_id: enquiryId,
    author_id: auth.userId,
    note
  });

  if (error) return { ok: false, error: error.message };
  revalidatePath('/en/admin/enquiries');
  return { ok: true };
}

export async function createCourseAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const parsed = courseInputSchema.safeParse({
    slug: String(formData.get('slug') ?? ''),
    title: {
      en: String(formData.get('title_en') ?? ''),
      hi: String(formData.get('title_hi') ?? ''),
      bn: String(formData.get('title_bn') ?? '')
    },
    summary: {
      en: String(formData.get('summary_en') ?? ''),
      hi: String(formData.get('summary_hi') ?? ''),
      bn: String(formData.get('summary_bn') ?? '')
    },
    description: {
      en: String(formData.get('description_en') ?? ''),
      hi: String(formData.get('description_hi') ?? ''),
      bn: String(formData.get('description_bn') ?? '')
    },
    target_classes: String(formData.get('target_classes') ?? ''),
    exam_focus: String(formData.get('exam_focus') ?? ''),
    subjects: String(formData.get('subjects') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    duration_label: {
      en: String(formData.get('duration_en') ?? '')
    },
    medium: String(formData.get('medium') ?? 'English')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    is_published: formData.get('is_published') === 'on',
    sort_order: Number(formData.get('sort_order') || 0)
  });

  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { data, error } = await supabase
    .from('courses')
    .insert(parsed.data)
    .select('id')
    .single<{ id: string }>();

  if (error || !data) return { ok: false, error: error?.message || 'Insert failed' };
  await auditAdminAction(auth.userId, 'course.created', 'courses', data.id);
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function createBatchAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const parsed = batchInputSchema.safeParse({
    course_id: String(formData.get('course_id') ?? ''),
    code: String(formData.get('code') ?? ''),
    name: {
      en: String(formData.get('name_en') ?? ''),
      hi: String(formData.get('name_hi') ?? ''),
      bn: String(formData.get('name_bn') ?? '')
    },
    start_date: String(formData.get('start_date') ?? ''),
    end_date: String(formData.get('end_date') ?? ''),
    mode: String(formData.get('mode') ?? 'offline'),
    capacity: Number(formData.get('capacity') || 30),
    room_label: String(formData.get('room_label') ?? ''),
    fee_summary_rupees: Number(formData.get('fee_summary_rupees') || 0),
    installment_available: formData.get('installment_available') === 'on',
    is_open_for_admission: formData.get('is_open_for_admission') === 'on',
    is_published: formData.get('is_published') === 'on'
  });

  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { data, error } = await supabase
    .from('batches')
    .insert({
      course_id: parsed.data.course_id,
      code: parsed.data.code,
      name: parsed.data.name,
      start_date: parsed.data.start_date,
      end_date: parsed.data.end_date || null,
      mode: parsed.data.mode,
      capacity: parsed.data.capacity,
      room_label: parsed.data.room_label || null,
      fee_summary_paise: Math.round(parsed.data.fee_summary_rupees * 100),
      installment_available: parsed.data.installment_available,
      is_open_for_admission: parsed.data.is_open_for_admission,
      is_published: parsed.data.is_published
    })
    .select('id')
    .single<{ id: string }>();

  if (error || !data) return { ok: false, error: error?.message || 'Insert failed' };
  await auditAdminAction(auth.userId, 'batch.created', 'batches', data.id);
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function createFeeStructureAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const parsed = feeStructureInputSchema.safeParse({
    course_id: String(formData.get('course_id') ?? ''),
    label: {
      en: String(formData.get('label_en') ?? ''),
      hi: String(formData.get('label_hi') ?? ''),
      bn: String(formData.get('label_bn') ?? '')
    },
    tuition_rupees: Number(formData.get('tuition_rupees') || 0),
    admission_rupees: Number(formData.get('admission_rupees') || 0),
    material_rupees: Number(formData.get('material_rupees') || 0),
    gst_percent: Number(formData.get('gst_percent') || 0),
    effective_from: String(formData.get('effective_from') ?? ''),
    is_published: formData.get('is_published') === 'on'
  });

  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { data, error } = await supabase
    .from('fee_structures')
    .insert({
      course_id: parsed.data.course_id || null,
      label: parsed.data.label,
      tuition_paise: Math.round(parsed.data.tuition_rupees * 100),
      admission_paise: Math.round(parsed.data.admission_rupees * 100),
      material_paise: Math.round(parsed.data.material_rupees * 100),
      gst_rate_bps: Math.round(parsed.data.gst_percent * 100),
      effective_from: parsed.data.effective_from,
      is_published: parsed.data.is_published
    })
    .select('id')
    .single<{ id: string }>();

  if (error || !data) return { ok: false, error: error?.message || 'Insert failed' };
  await auditAdminAction(auth.userId, 'fee_structure.created', 'fee_structures', data.id);
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function createFacultyAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const parsed = facultyInputSchema.safeParse({
    name: String(formData.get('name') ?? ''),
    role_title: {
      en: String(formData.get('role_en') ?? ''),
      hi: String(formData.get('role_hi') ?? ''),
      bn: String(formData.get('role_bn') ?? '')
    },
    qualifications: { en: String(formData.get('qualifications_en') ?? '') },
    subjects: String(formData.get('subjects') ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    bio: { en: String(formData.get('bio_en') ?? '') },
    is_published: formData.get('is_published') === 'on',
    sort_order: Number(formData.get('sort_order') || 0)
  });

  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { data, error } = await supabase
    .from('faculty_members')
    .insert(parsed.data)
    .select('id')
    .single<{ id: string }>();

  if (error || !data) return { ok: false, error: error?.message || 'Insert failed' };
  await auditAdminAction(auth.userId, 'faculty.created', 'faculty_members', data.id);
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function createNoticeAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const parsed = noticeInputSchema.safeParse({
    title: {
      en: String(formData.get('title_en') ?? ''),
      hi: String(formData.get('title_hi') ?? ''),
      bn: String(formData.get('title_bn') ?? '')
    },
    body: {
      en: String(formData.get('body_en') ?? ''),
      hi: String(formData.get('body_hi') ?? ''),
      bn: String(formData.get('body_bn') ?? '')
    },
    scope: String(formData.get('scope') ?? 'public'),
    is_pinned: formData.get('is_pinned') === 'on',
    is_published: formData.get('is_published') === 'on'
  });

  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { data, error } = await supabase
    .from('notices')
    .insert({
      title: parsed.data.title,
      body: parsed.data.body,
      scope: parsed.data.scope,
      batch_id: null,
      is_pinned: parsed.data.is_pinned,
      is_published: parsed.data.is_published,
      created_by: auth.userId
    })
    .select('id')
    .single<{ id: string }>();

  if (error || !data) return { ok: false, error: error?.message || 'Insert failed' };
  await auditAdminAction(auth.userId, 'notice.created', 'notices', data.id);
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function withdrawConsentAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const consentId = String(formData.get('consent_id') ?? '');
  if (!consentId) return { ok: false, error: 'Missing consent ID' };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { error } = await supabase
    .from('consent_records')
    .update({
      withdrawn_at: new Date().toISOString(),
      withdrawn_by: auth.userId
    })
    .eq('id', consentId);

  if (error) return { ok: false, error: error.message };
  await auditAdminAction(auth.userId, 'consent.withdrawn', 'consent_records', consentId);
  revalidatePath('/', 'layout');
  return { ok: true };
}

export async function updateSiteSettingsAction(formData: FormData) {
  const auth = await requireActiveAdmin();
  if (!auth.ok) return { ok: false, error: `Unauthorized (${auth.reason})` };

  const parsed = siteSettingsInputSchema.safeParse({
    centre_name: {
      en: String(formData.get('name_en') ?? ''),
      hi: String(formData.get('name_hi') ?? ''),
      bn: String(formData.get('name_bn') ?? '')
    },
    tagline_scope: {
      en: String(formData.get('tagline_en') ?? ''),
      hi: String(formData.get('tagline_hi') ?? ''),
      bn: String(formData.get('tagline_bn') ?? '')
    },
    address_line: {
      en: String(formData.get('address_en') ?? ''),
      hi: String(formData.get('address_hi') ?? ''),
      bn: String(formData.get('address_bn') ?? '')
    },
    city_state: String(formData.get('city_state') ?? ''),
    pincode: String(formData.get('pincode') ?? ''),
    phone_e164: String(formData.get('phone_e164') ?? ''),
    whatsapp_e164: String(formData.get('whatsapp_e164') ?? ''),
    email: String(formData.get('email') ?? ''),
    map_embed_url: String(formData.get('map_embed_url') ?? ''),
    map_link_url: String(formData.get('map_link_url') ?? ''),
    opening_hours: {
      en: String(formData.get('hours_en') ?? ''),
      hi: String(formData.get('hours_hi') ?? ''),
      bn: String(formData.get('hours_bn') ?? '')
    },
    grievance_officer_name: String(formData.get('grievance_officer_name') ?? ''),
    grievance_officer_email: String(formData.get('grievance_officer_email') ?? ''),
    legal_entity_name: String(formData.get('legal_entity_name') ?? ''),
    gstin: String(formData.get('gstin') ?? ''),
    receipt_prefix: String(formData.get('receipt_prefix') ?? 'REC')
  });

  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message || 'Invalid input' };

  const supabase = await createSupabaseServerClient();
  if (!supabase) return { ok: false, error: 'Database unconfigured' };

  const { error } = await supabase.from('site_settings').upsert({
    id: 1,
    centre_name: parsed.data.centre_name,
    tagline_scope: parsed.data.tagline_scope,
    address_line: parsed.data.address_line,
    city_state: parsed.data.city_state,
    pincode: parsed.data.pincode,
    phone_e164: parsed.data.phone_e164,
    whatsapp_e164: parsed.data.whatsapp_e164,
    email: parsed.data.email,
    map_embed_url: parsed.data.map_embed_url || null,
    map_link_url: parsed.data.map_link_url || null,
    opening_hours: parsed.data.opening_hours,
    grievance_officer_name: parsed.data.grievance_officer_name || null,
    grievance_officer_email: parsed.data.grievance_officer_email || null,
    legal_entity_name: parsed.data.legal_entity_name || null,
    gstin: parsed.data.gstin || null,
    receipt_prefix: parsed.data.receipt_prefix
  });

  if (error) return { ok: false, error: error.message };
  await auditAdminAction(auth.userId, 'settings.updated', 'site_settings', '1');
  revalidatePath('/', 'layout');
  return { ok: true };
}
