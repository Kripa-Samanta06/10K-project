import { AdminActionForm } from '@/components/AdminActionForm';
import { EmptyNotice } from '@/components/StateNotice';
import { createCourseAction } from '@/lib/admin-actions';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { Course } from '@/lib/types';

export default async function AdminCoursesPage() {
  const supabase = await createSupabaseServerClient();
  let courses: Course[] = [];
  if (supabase) {
    const { data } = await supabase
      .from('courses')
      .select('*')
      .order('sort_order', { ascending: true })
      .returns<Course[]>();
    courses = data ?? [];
  }

  return (
    <div className="space-y-8">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Courses</h1>
        <p className="text-sm text-ink-muted">
          Enter English (required) plus optional Hindi & Bengali translations.
        </p>
      </header>

      <section className="border border-rule bg-paper-tint p-5">
        <h2 className="font-heading font-bold text-lg text-ink mb-4">Add course</h2>
        <AdminActionForm action={createCourseAction} submitLabel="Create course">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input name="slug" required placeholder="slug-example (lowercase-hyphens)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="target_classes" required placeholder="Classes (e.g. Class 9–10)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="exam_focus" required placeholder="Board / Exam" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="subjects" placeholder="Subjects (comma separated)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="title_en" required placeholder="Title (English)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="title_hi" placeholder="Title (Hindi)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="title_bn" placeholder="Title (Bengali)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <input name="duration_en" placeholder="Duration (e.g. 12 months)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <textarea name="summary_en" required rows={2} placeholder="Summary (English)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <textarea name="summary_hi" rows={2} placeholder="Summary (Hindi)" className="border border-ink px-3 py-2 text-sm bg-paper" />
            <textarea name="summary_bn" rows={2} placeholder="Summary (Bengali)" className="border border-ink px-3 py-2 text-sm bg-paper" />
          </div>
          <label className="inline-flex items-center gap-2 text-sm">
            <input type="checkbox" name="is_published" className="accent-[#114b36]" />
            Publish immediately
          </label>
        </AdminActionForm>
      </section>

      {courses.length === 0 ? (
        <EmptyNotice message="No courses yet." />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b-2 border-ink text-xs uppercase text-ink-muted">
                <th className="py-2 pr-3">Course</th>
                <th className="py-2 px-3">Classes</th>
                <th className="py-2 px-3">Slug</th>
                <th className="py-2 pl-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {courses.map((c) => (
                <tr key={c.id} className="border-b border-rule">
                  <td className="py-2.5 pr-3 font-semibold">{c.title.en}</td>
                  <td className="py-2.5 px-3">{c.target_classes}</td>
                  <td className="py-2.5 px-3 font-mono text-xs">{c.slug}</td>
                  <td className="py-2.5 pl-3">{c.is_published ? 'Published' : 'Draft'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
