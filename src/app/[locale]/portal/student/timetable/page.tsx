import { EmptyNotice } from '@/components/StateNotice';
import type { AppLocale } from '@/i18n/routing';
import { getAuthContext } from '@/lib/auth';
import { formatTime12h, weekdayLabel } from '@/lib/format';
import { pickLocalizedText } from '@/lib/i18n-text';
import { getStudentForProfile } from '@/lib/portal-auth';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export default async function StudentTimetablePage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const auth = await getAuthContext();
  const supabase = await createSupabaseServerClient();

  let schedules: Array<{
    id: string;
    weekday: number;
    start_time: string;
    end_time: string;
    subject: { en?: string; hi?: string; bn?: string };
  }> = [];

  if (supabase && auth.userId) {
    const student = await getStudentForProfile(auth.userId);
    if (student) {
      const { data: enrolls } = await supabase
        .from('enrollments')
        .select('batch_id')
        .eq('student_id', student.id)
        .eq('status', 'active');
      const batchIds = (enrolls ?? []).map((e) => e.batch_id as string);
      if (batchIds.length > 0) {
        const { data } = await supabase
          .from('batch_schedules')
          .select('id, weekday, start_time, end_time, subject')
          .in('batch_id', batchIds)
          .order('weekday', { ascending: true })
          .order('start_time', { ascending: true });
        schedules = (data ?? []) as typeof schedules;
      }
    }
  }

  return (
    <div className="space-y-5">
      <header className="border-b border-rule pb-3">
        <h1 className="font-heading font-bold text-2xl text-ink">Weekly timetable</h1>
        <p className="text-sm text-ink-muted">Your enrolled batch timings for the week.</p>
      </header>
      {schedules.length === 0 ? (
        <EmptyNotice message="No weekly class slots assigned yet." />
      ) : (
        <table className="w-full text-left border-collapse text-sm tabular-nums">
          <thead>
            <tr className="border-b-2 border-ink text-xs uppercase text-ink-muted">
              <th className="py-2 pr-3">Day</th>
              <th className="py-2 px-3">Time</th>
              <th className="py-2 pl-3">Subject</th>
            </tr>
          </thead>
          <tbody>
            {schedules.map((s) => (
              <tr key={s.id} className="border-b border-rule">
                <td className="py-2.5 pr-3 font-semibold">{weekdayLabel(s.weekday, locale)}</td>
                <td className="py-2.5 px-3 whitespace-nowrap">
                  {formatTime12h(s.start_time)}–{formatTime12h(s.end_time)}
                </td>
                <td className="py-2.5 pl-3">{pickLocalizedText(s.subject, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}
