import { PaidLecturePlayer } from '@/components/PaidLecturePlayer';
import { EmptyNotice } from '@/components/StateNotice';
import { YouTubeFacade } from '@/components/YouTubeFacade';
import { getAuthContext } from '@/lib/auth';
import { getStudentForProfile } from '@/lib/portal-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function StudentLecturesPage() {
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let lectures: Array<{
    id: string;
    title: { en?: string };
    provider: 'youtube_unlisted' | 'bunny_stream';
    external_video_id: string;
    is_free: boolean;
  }> = [];

  if (supabase && auth.userId) {
    const student = await getStudentForProfile(auth.userId);
    const { data: free } = await supabase
      .from('recorded_lectures')
      .select('id, title, provider, external_video_id, is_free')
      .eq('is_published', true)
      .eq('is_free', true);
    lectures = (free ?? []) as typeof lectures;

    if (student) {
      const { data: enrolls } = await supabase
        .from('enrollments')
        .select('batch_id')
        .eq('student_id', student.id)
        .eq('status', 'active');
      const batchIds = (enrolls ?? []).map((e) => e.batch_id as string);
      if (batchIds.length > 0) {
        const { data: paid } = await supabase
          .from('recorded_lectures')
          .select('id, title, provider, external_video_id, is_free')
          .in('batch_id', batchIds)
          .eq('is_published', true)
          .eq('is_free', false);
        lectures = [...((paid ?? []) as typeof lectures), ...lectures];
      }
    }
  }

  return (
    <div className="space-y-5">
      <header className="border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">Recorded lectures</h1>
        <p className="text-sm text-ink-muted">
          Free sample lessons use unlisted YouTube (youtube-nocookie.com). Paid lessons use Bunny Stream with expiring signed URLs.
        </p>
      </header>
      {lectures.length === 0 ? (
        <EmptyNotice message="No recorded lectures published yet." />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {lectures.map((lec) =>
            lec.provider === 'youtube_unlisted' && lec.is_free ? (
              <YouTubeFacade key={lec.id} videoId={lec.external_video_id} title={lec.title.en || 'Lecture'} />
            ) : (
              <PaidLecturePlayer key={lec.id} lectureId={lec.id} title={lec.title.en || 'Paid lecture'} />
            )
          )}
        </div>
      )}
    </div>
  );
}
