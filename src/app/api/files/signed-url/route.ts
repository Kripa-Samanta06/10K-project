import { NextResponse } from 'next/server';
import {
  assertParentOwnsStudent,
  assertStudentEnrolledInBatch,
  assertTeacherOwnsBatch,
  getParentLinkedStudents,
  getStudentForProfile,
  requireActiveRole
} from '@/lib/portal-auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

// Short-lived signed URLs for private study materials (TTL 180s)
export async function GET(request: Request) {
  const auth = await requireActiveRole(['admin', 'teacher', 'student', 'parent']);
  if (!auth.ok) {
    const status = auth.reason === 'unconfigured' ? 503 : auth.reason === 'unauthenticated' ? 401 : 403;
    return NextResponse.json({ error: `Access denied (${auth.reason})` }, { status });
  }

  const { searchParams } = new URL(request.url);
  const materialId = searchParams.get('materialId');
  if (!materialId) {
    return NextResponse.json({ error: 'Missing materialId' }, { status: 400 });
  }

  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Database unconfigured' }, { status: 503 });

  const { data: mat } = await admin
    .from('study_materials')
    .select('id, batch_id, storage_bucket, storage_path, is_published')
    .eq('id', materialId)
    .maybeSingle<{
      id: string;
      batch_id: string;
      storage_bucket: string;
      storage_path: string;
      is_published: boolean;
    }>();

  if (!mat) return NextResponse.json({ error: 'Material not found' }, { status: 404 });

  if (auth.profile.role === 'teacher') {
    const ok = await assertTeacherOwnsBatch(auth.userId, mat.batch_id);
    if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  } else if (auth.profile.role === 'student') {
    const student = await getStudentForProfile(auth.userId);
    if (!student || !mat.is_published) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    const enrolled = await assertStudentEnrolledInBatch(student.id, mat.batch_id);
    if (!enrolled) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  } else if (auth.profile.role === 'parent') {
    const children = await getParentLinkedStudents(auth.userId);
    if (!mat.is_published) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    let allowed = false;
    for (const child of children) {
      if ((await assertParentOwnsStudent(auth.userId, child.id)) && (await assertStudentEnrolledInBatch(child.id, mat.batch_id))) {
        allowed = true;
        break;
      }
    }
    if (!allowed) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  const { data: signed, error } = await admin.storage
    .from(mat.storage_bucket)
    .createSignedUrl(mat.storage_path, 180);

  if (error || !signed?.signedUrl) {
    return NextResponse.json({ error: error?.message || 'Could not generate signed URL' }, { status: 500 });
  }

  return NextResponse.json({ url: signed.signedUrl, expires_in: 180 });
}
