import { createSupabaseServerClient } from './supabase/server';
import type {
  Batch,
  Course,
  FacultyMember,
  FeeStructure,
  Notice,
  PublicResult,
  PublicTestimonial,
  RecordedLecture,
  SiteSettings
} from './types';

export interface DataResult<T> {
  configured: boolean;
  data: T;
  error: string | null;
}

export async function getSiteSettings(): Promise<DataResult<SiteSettings | null>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, data: null, error: null };

  const { data, error } = await supabase
    .from('site_settings')
    .select('*')
    .eq('id', 1)
    .maybeSingle<SiteSettings>();

  if (error) return { configured: true, data: null, error: error.message };
  return { configured: true, data: data ?? null, error: null };
}

export async function getPublishedCourses(): Promise<DataResult<Course[]>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, data: [], error: null };

  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('is_published', true)
    .order('sort_order', { ascending: true })
    .returns<Course[]>();

  if (error) return { configured: true, data: [], error: error.message };
  return { configured: true, data: data ?? [], error: null };
}

export async function getCourseBySlug(slug: string): Promise<DataResult<Course | null>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, data: null, error: null };

  const { data, error } = await supabase
    .from('courses')
    .select('*')
    .eq('slug', slug)
    .eq('is_published', true)
    .maybeSingle<Course>();

  if (error) return { configured: true, data: null, error: error.message };
  return { configured: true, data: data ?? null, error: null };
}

export async function getPublishedBatches(courseId?: string): Promise<DataResult<Batch[]>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, data: [], error: null };

  let query = supabase
    .from('batches')
    .select('*, course:courses(id, slug, title, target_classes), schedules:batch_schedules(*)')
    .eq('is_published', true)
    .order('start_date', { ascending: true });

  if (courseId) {
    query = query.eq('course_id', courseId);
  }

  const { data, error } = await query.returns<Batch[]>();
  if (error) return { configured: true, data: [], error: error.message };
  return { configured: true, data: data ?? [], error: null };
}

export async function getPublishedFeeStructures(): Promise<DataResult<FeeStructure[]>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, data: [], error: null };

  const { data, error } = await supabase
    .from('fee_structures')
    .select('*')
    .eq('is_published', true)
    .order('effective_from', { ascending: false })
    .returns<FeeStructure[]>();

  if (error) return { configured: true, data: [], error: error.message };
  return { configured: true, data: data ?? [], error: null };
}

export async function getPublishedFaculty(): Promise<DataResult<FacultyMember[]>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, data: [], error: null };

  const { data, error } = await supabase
    .from('faculty_members')
    .select('*')
    .eq('is_published', true)
    .order('sort_order', { ascending: true })
    .returns<FacultyMember[]>();

  if (error) return { configured: true, data: [], error: error.message };
  return { configured: true, data: data ?? [], error: null };
}

export async function getPublicNotices(limit = 50): Promise<DataResult<Notice[]>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, data: [], error: null };

  const { data, error } = await supabase
    .from('notices')
    .select('*')
    .eq('scope', 'public')
    .eq('is_published', true)
    .order('is_pinned', { ascending: false })
    .order('published_at', { ascending: false })
    .limit(limit)
    .returns<Notice[]>();

  if (error) return { configured: true, data: [], error: error.message };
  return { configured: true, data: data ?? [], error: null };
}

// Reads STRICTLY from consent-enforced PostgreSQL view public_results_v
export async function getConsentedPublicResults(): Promise<DataResult<PublicResult[]>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, data: [], error: null };

  const { data, error } = await supabase
    .from('public_results_v')
    .select('*')
    .order('exam_year', { ascending: false })
    .returns<PublicResult[]>();

  if (error) return { configured: true, data: [], error: error.message };
  return { configured: true, data: data ?? [], error: null };
}

// Reads STRICTLY from consent-enforced PostgreSQL view public_testimonials_v
export async function getConsentedPublicTestimonials(): Promise<DataResult<PublicTestimonial[]>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, data: [], error: null };

  const { data, error } = await supabase
    .from('public_testimonials_v')
    .select('*')
    .order('created_at', { ascending: false })
    .returns<PublicTestimonial[]>();

  if (error) return { configured: true, data: [], error: error.message };
  return { configured: true, data: data ?? [], error: null };
}

export async function getFreeSampleLectures(courseId: string): Promise<DataResult<RecordedLecture[]>> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return { configured: false, data: [], error: null };

  const { data, error } = await supabase
    .from('recorded_lectures')
    .select('id, course_id, subject, title, description, provider, external_video_id, duration_seconds, is_free')
    .eq('course_id', courseId)
    .eq('is_free', true)
    .eq('is_published', true)
    .eq('provider', 'youtube_unlisted')
    .returns<RecordedLecture[]>();

  if (error) return { configured: true, data: [], error: error.message };
  return { configured: true, data: data ?? [], error: null };
}
