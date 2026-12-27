import type { AppLocale } from '@/i18n/routing';
import type { I18nText } from './i18n-text';

export type AppRole = 'admin' | 'teacher' | 'student' | 'parent';
export type EnquiryStatus = 'new' | 'contacted' | 'demo_booked' | 'admitted' | 'closed';

export interface SiteSettings {
  id: number;
  centre_name: I18nText;
  tagline_scope: I18nText;
  address_line: I18nText;
  city_state: string;
  pincode: string;
  phone_e164: string;
  whatsapp_e164: string;
  email: string;
  map_embed_url: string | null;
  map_link_url: string | null;
  geo_lat: number | null;
  geo_lng: number | null;
  opening_hours: I18nText;
  grievance_officer_name: string | null;
  grievance_officer_email: string | null;
  legal_entity_name: string | null;
  gstin: string | null;
  receipt_prefix: string;
}

export interface Course {
  id: string;
  slug: string;
  title: I18nText;
  summary: I18nText;
  description: I18nText;
  target_classes: string;
  exam_focus: string;
  subjects: string[];
  duration_label: I18nText;
  medium: string[];
  is_published: boolean;
  sort_order: number;
}

export interface BatchSchedule {
  id: string;
  batch_id: string;
  weekday: number;
  start_time: string;
  end_time: string;
  subject: I18nText;
}

export interface Batch {
  id: string;
  course_id: string;
  code: string;
  name: I18nText;
  start_date: string;
  end_date: string | null;
  mode: 'offline' | 'hybrid' | 'online';
  capacity: number;
  room_label: string | null;
  fee_summary_paise: number;
  installment_available: boolean;
  is_open_for_admission: boolean;
  is_published: boolean;
  course?: Pick<Course, 'id' | 'slug' | 'title' | 'target_classes'> | null;
  schedules?: BatchSchedule[];
}

export interface FeeStructure {
  id: string;
  course_id: string | null;
  batch_id: string | null;
  label: I18nText;
  tuition_paise: number;
  admission_paise: number;
  material_paise: number;
  gst_rate_bps: number;
  installment_schedule: Array<{ label: string; amount_paise: number; due_note?: string }>;
  effective_from: string;
  is_published: boolean;
}

export interface FacultyMember {
  id: string;
  name: string;
  role_title: I18nText;
  qualifications: I18nText;
  subjects: string[];
  experience_note: I18nText;
  bio: I18nText;
  photo_path: string | null;
  is_published: boolean;
  sort_order: number;
}

export interface Notice {
  id: string;
  title: I18nText;
  body: I18nText;
  scope: 'public' | 'portal_all' | 'batch';
  batch_id: string | null;
  is_pinned: boolean;
  published_at: string;
  expires_at: string | null;
  is_published: boolean;
}

export interface PublicResult {
  id: string;
  exam_name: string;
  exam_year: number;
  score_label: string;
  rank_or_percentile: string | null;
  display_name: string;
  photo_path: string | null;
  created_at: string;
}

export interface PublicTestimonial {
  id: string;
  quote: I18nText;
  author_label: string;
  created_at: string;
}

export interface RecordedLecture {
  id: string;
  course_id: string | null;
  subject: I18nText;
  title: I18nText;
  description: I18nText;
  provider: 'youtube_unlisted' | 'bunny_stream';
  external_video_id: string;
  duration_seconds: number | null;
  is_free: boolean;
}

export interface EnquiryRecord {
  id: string;
  student_name: string;
  parent_name: string;
  phone_e164: string;
  email: string | null;
  student_class: string;
  course_id: string | null;
  batch_id: string | null;
  request_type: 'enquiry' | 'demo_class';
  preferred_demo_slot: string | null;
  message: string | null;
  preferred_locale: AppLocale;
  status: EnquiryStatus;
  whatsapp_opt_in: boolean;
  created_at: string;
}

export interface ProfileRecord {
  id: string;
  role: AppRole;
  full_name: string;
  phone_e164: string | null;
  preferred_locale: AppLocale;
  is_active: boolean;
}
