import { z } from 'zod';
import { normalizeIndianPhoneE164 } from './format';

export const localeSchema = z.enum(['en', 'hi', 'bn']);

export const i18nTextRequiredSchema = z.object({
  en: z.string().trim().min(1, 'English text is required'),
  hi: z.string().trim().optional().default(''),
  bn: z.string().trim().optional().default('')
});

export const i18nTextOptionalSchema = z.object({
  en: z.string().trim().optional().default(''),
  hi: z.string().trim().optional().default(''),
  bn: z.string().trim().optional().default('')
});

export const indianPhoneSchema = z
  .string()
  .trim()
  .transform((val) => normalizeIndianPhoneE164(val) ?? '')
  .refine((val) => /^\+[1-9]\d{7,14}$/.test(val), 'Enter a valid 10-digit Indian mobile number');

export const enquirySchema = z.object({
  request_type: z.enum(['enquiry', 'demo_class']),
  student_name: z.string().trim().min(2, 'Enter student name').max(120),
  parent_name: z.string().trim().min(2, 'Enter parent or guardian name').max(120),
  phone: indianPhoneSchema,
  email: z.string().trim().email('Enter a valid email').optional().or(z.literal('')),
  student_class: z.string().trim().min(1, 'Enter current class').max(40),
  course_id: z.string().uuid().optional().or(z.literal('')),
  batch_id: z.string().uuid().optional().or(z.literal('')),
  preferred_demo_slot: z.string().trim().max(120).optional().or(z.literal('')),
  message: z.string().trim().max(1000).optional().or(z.literal('')),
  preferred_locale: localeSchema.default('en'),
  callback_consent: z.literal(true, {
    error: 'Parental or adult consent is required to contact you'
  }),
  whatsapp_opt_in: z.boolean().optional().default(false),
  turnstile_token: z.string().optional().default(''),
  // Honeypot field — must always stay empty
  website: z.string().max(0, 'Spam rejected').optional().default('')
});

export const enquiryStatusSchema = z.enum([
  'new',
  'contacted',
  'demo_booked',
  'admitted',
  'closed'
]);

export const dataRequestSchema = z.object({
  request_type: z.enum([
    'access',
    'correction',
    'erasure',
    'consent_withdrawal',
    'grievance'
  ]),
  requester_name: z.string().trim().min(2, 'Enter your name').max(120),
  requester_contact: z.string().trim().min(5, 'Enter phone or email').max(160),
  details: z.string().trim().min(10, 'Provide brief details (at least 10 characters)').max(1500),
  turnstile_token: z.string().optional().default(''),
  website: z.string().max(0, 'Spam rejected').optional().default('')
});

export const courseInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/, 'Use lowercase letters, numbers, and hyphens only'),
  title: i18nTextRequiredSchema,
  summary: i18nTextRequiredSchema,
  description: i18nTextOptionalSchema,
  target_classes: z.string().trim().min(1).max(80),
  exam_focus: z.string().trim().min(1).max(120),
  subjects: z.array(z.string().trim().min(1)).default([]),
  duration_label: i18nTextOptionalSchema,
  medium: z.array(z.string().trim().min(1)).default(['English']),
  is_published: z.boolean().default(false),
  sort_order: z.number().int().min(0).max(999).default(0)
});

export const batchInputSchema = z.object({
  id: z.string().uuid().optional(),
  course_id: z.string().uuid(),
  code: z.string().trim().min(2).max(40),
  name: i18nTextRequiredSchema,
  start_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  end_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional()
    .or(z.literal('')),
  mode: z.enum(['offline', 'hybrid', 'online']),
  capacity: z.number().int().min(1).max(1000),
  room_label: z.string().trim().max(40).optional().or(z.literal('')),
  fee_summary_rupees: z.number().min(0).max(10000000),
  installment_available: z.boolean().default(false),
  is_open_for_admission: z.boolean().default(true),
  is_published: z.boolean().default(false)
});

export const feeStructureInputSchema = z.object({
  id: z.string().uuid().optional(),
  course_id: z.string().uuid().optional().or(z.literal('')),
  label: i18nTextRequiredSchema,
  tuition_rupees: z.number().min(0).max(10000000),
  admission_rupees: z.number().min(0).max(10000000).default(0),
  material_rupees: z.number().min(0).max(10000000).default(0),
  gst_percent: z.number().min(0).max(28).default(0),
  effective_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  is_published: z.boolean().default(false)
});

export const facultyInputSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2).max(120),
  role_title: i18nTextRequiredSchema,
  qualifications: i18nTextOptionalSchema,
  subjects: z.array(z.string().trim().min(1)).default([]),
  experience_note: i18nTextOptionalSchema,
  bio: i18nTextOptionalSchema,
  is_published: z.boolean().default(false),
  sort_order: z.number().int().min(0).max(999).default(0)
});

export const noticeInputSchema = z.object({
  id: z.string().uuid().optional(),
  title: i18nTextRequiredSchema,
  body: i18nTextRequiredSchema,
  scope: z.enum(['public', 'portal_all', 'batch']).default('public'),
  batch_id: z.string().uuid().optional().or(z.literal('')),
  is_pinned: z.boolean().default(false),
  is_published: z.boolean().default(false)
});

export const siteSettingsInputSchema = z.object({
  centre_name: i18nTextRequiredSchema,
  tagline_scope: i18nTextOptionalSchema,
  address_line: i18nTextRequiredSchema,
  city_state: z.string().trim().min(2).max(120),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Enter a 6-digit PIN code'),
  phone_e164: indianPhoneSchema,
  whatsapp_e164: indianPhoneSchema,
  email: z.string().trim().email(),
  map_embed_url: z.string().trim().url().optional().or(z.literal('')),
  map_link_url: z.string().trim().url().optional().or(z.literal('')),
  opening_hours: i18nTextOptionalSchema,
  grievance_officer_name: z.string().trim().max(120).optional().or(z.literal('')),
  grievance_officer_email: z.string().trim().email().optional().or(z.literal('')),
  legal_entity_name: z.string().trim().max(160).optional().or(z.literal('')),
  gstin: z.string().trim().max(20).optional().or(z.literal('')),
  receipt_prefix: z.string().trim().min(2).max(12).regex(/^[A-Z0-9-]+$/).default('REC')
});

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters')
});

export const signupSchema = z
  .object({
    role: z.enum(['parent', 'student', 'teacher', 'admin']),
    full_name: z.string().trim().min(2, 'Enter your full name').max(120),
    phone: indianPhoneSchema,
    email: z.string().trim().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters').max(128),
    confirm_password: z.string().min(8, 'Confirm your password'),
    preferred_locale: localeSchema.default('en'),
    terms_accepted: z.literal(true, {
      error: 'Accept the privacy notice and approval policy to continue'
    })
  })
  .refine((data) => data.password === data.confirm_password, {
    path: ['confirm_password'],
    message: 'Passwords do not match'
  });

export const allowedEnquiryTransitions: Record<string, string[]> = {
  new: ['contacted', 'demo_booked', 'admitted', 'closed'],
  contacted: ['demo_booked', 'admitted', 'closed', 'new'],
  demo_booked: ['admitted', 'contacted', 'closed'],
  admitted: ['closed'],
  closed: ['contacted']
};
