import { getAuthContext } from './auth';
import { createSupabaseServerClient } from './supabase/server';
import type { AppRole, ProfileRecord } from './types';

export async function requireActiveRole(allowedRoles: AppRole[]): Promise<
  | { ok: true; userId: string; profile: ProfileRecord }
  | { ok: false; reason: 'unconfigured' | 'unauthenticated' | 'inactive' | 'forbidden' }
> {
  const ctx = await getAuthContext();
  if (!ctx.configured) return { ok: false, reason: 'unconfigured' };
  if (!ctx.userId) return { ok: false, reason: 'unauthenticated' };
  if (!ctx.profile || !ctx.profile.is_active) return { ok: false, reason: 'inactive' };
  if (!allowedRoles.includes(ctx.profile.role)) return { ok: false, reason: 'forbidden' };
  return { ok: true, userId: ctx.userId, profile: ctx.profile };
}

export interface LinkedStudent {
  id: string;
  admission_no: string;
  full_name: string;
  current_class: string;
}

export async function getParentLinkedStudents(profileId: string): Promise<LinkedStudent[]> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return [];

  const { data: parent } = await supabase
    .from('parents')
    .select('id')
    .eq('profile_id', profileId)
    .maybeSingle<{ id: string }>();

  if (!parent) return [];

  const { data: links } = await supabase
    .from('parent_student_links')
    .select('student:students(id, admission_no, full_name, current_class)')
    .eq('parent_id', parent.id);

  if (!links) return [];

  return links
    .map((l) => l.student as unknown as LinkedStudent | null)
    .filter((s): s is LinkedStudent => Boolean(s));
}

export async function getStudentForProfile(profileId: string): Promise<LinkedStudent | null> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return null;

  const { data } = await supabase
    .from('students')
    .select('id, admission_no, full_name, current_class')
    .eq('profile_id', profileId)
    .maybeSingle<LinkedStudent>();

  return data ?? null;
}

export async function assertParentOwnsStudent(
  profileId: string,
  studentId: string
): Promise<boolean> {
  const linked = await getParentLinkedStudents(profileId);
  return linked.some((s) => s.id === studentId);
}

export async function assertTeacherOwnsBatch(
  teacherProfileId: string,
  batchId: string
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return false;

  const { data } = await supabase
    .from('batch_teachers')
    .select('batch_id')
    .eq('teacher_profile_id', teacherProfileId)
    .eq('batch_id', batchId)
    .maybeSingle();

  return Boolean(data);
}

export async function assertStudentEnrolledInBatch(
  studentId: string,
  batchId: string
): Promise<boolean> {
  const supabase = await createSupabaseServerClient();
  if (!supabase) return false;

  const { data } = await supabase
    .from('enrollments')
    .select('id')
    .eq('student_id', studentId)
    .eq('batch_id', batchId)
    .eq('status', 'active')
    .maybeSingle();

  return Boolean(data);
}

export function canAccessStudentResource(params: {
  role: AppRole;
  userProfileId: string;
  targetStudentId: string;
  linkedStudentIds: string[];
  selfStudentId: string | null;
}): boolean {
  if (params.role === 'admin') return true;
  if (params.role === 'student') {
    return params.selfStudentId !== null && params.selfStudentId === params.targetStudentId;
  }
  if (params.role === 'parent') {
    return params.linkedStudentIds.includes(params.targetStudentId);
  }
  return false;
}
