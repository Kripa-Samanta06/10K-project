import { NextResponse } from 'next/server';
import { getBunnyEmbedFromEnv } from '@/lib/bunny';
import {
  assertStudentEnrolledInBatch,
  assertTeacherOwnsBatch,
  getParentLinkedStudents,
  getStudentForProfile,
  requireActiveRole
} from '@/lib/portal-auth';
import { createSupabaseAdminClient } from '@/lib/supabase/admin';

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const admin = createSupabaseAdminClient();
  if (!admin) return NextResponse.json({ error: 'Database unconfigured' }, { status: 503 });

  const { data: lecture } = await admin
    .from('recorded_lectures')
    .select('id, batch_id, provider, external_video_id, is_free, is_published')
    .eq('id', id)
    .maybeSingle<{
      id: string;
      batch_id: string | null;
      provider: 'youtube_unlisted' | 'bunny_stream';
      external_video_id: string;
      is_free: boolean;
      is_published: boolean;
    }>();

  if (!lecture || !lecture.is_published) {
    return NextResponse.json({ error: 'Lecture not found' }, { status: 404 });
  }

  if (lecture.is_free && lecture.provider === 'youtube_unlisted') {
    return NextResponse.json({
      provider: 'youtube_unlisted',
      embedUrl: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(lecture.external_video_id)}?rel=0`
    });
  }

  // Paid lectures strictly require authenticated enrolled role
  const auth = await requireActiveRole(['admin', 'teacher', 'student', 'parent']);
  if (!auth.ok) {
    const status = auth.reason === 'unconfigured' ? 503 : auth.reason === 'unauthenticated' ? 401 : 403;
    return NextResponse.json({ error: `Access denied (${auth.reason})` }, { status });
  }

  if (lecture.batch_id) {
    if (auth.profile.role === 'teacher') {
      const ok = await assertTeacherOwnsBatch(auth.userId, lecture.batch_id);
      if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    } else if (auth.profile.role === 'student') {
      const student = await getStudentForProfile(auth.userId);
      if (!student) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      const enrolled = await assertStudentEnrolledInBatch(student.id, lecture.batch_id);
      if (!enrolled) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    } else if (auth.profile.role === 'parent') {
      const children = await getParentLinkedStudents(auth.userId);
      let ok = false;
      for (const c of children) {
        if (await assertStudentEnrolledInBatch(c.id, lecture.batch_id)) {
          ok = true;
          break;
        }
      }
      if (!ok) return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
  }

  const bunny = getBunnyEmbedFromEnv(lecture.external_video_id, 3600);
  if (!bunny.ok) {
    return NextResponse.json(
      { error: `Bunny Stream is not configured yet (missing ${bunny.missing.join(', ')}).` },
      { status: 503 }
    );
  }

  return NextResponse.json({
    provider: 'bunny_stream',
    embedUrl: bunny.embedUrl,
    expiresAt: bunny.expiresAt
  });
}
