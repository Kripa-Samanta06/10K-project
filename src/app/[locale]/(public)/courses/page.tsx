import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { DbUnconfiguredBanner, EmptyNotice } from '@/components/StateNotice';
import { Link } from '@/i18n/navigation';
import type { AppLocale } from '@/i18n/routing';
import { getPublishedCourses } from '@/lib/data';
import { pickLocalizedText } from '@/lib/i18n-text';
import { buildPublicMetadata } from '@/lib/seo';

export async function generateMetadata({
  params
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  return buildPublicMetadata({
    locale,
    path: '/courses',
    title: 'Courses & Syllabus',
    description: 'Browse classroom courses, target classes, subjects, medium, and linked batches.'
  });
}

export default async function CoursesPage({
  params
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale: raw } = await params;
  const locale = raw as AppLocale;
  const t = await getTranslations('courses');
  const tCommon = await getTranslations('common');
  const { configured, data: courses } = await getPublishedCourses();

  return (
    <div className="max-w-6xl mx-auto px-4 py-10 space-y-6">
      <header className="space-y-2 border-b border-rule pb-5">
        <h1 className="font-heading font-bold text-3xl text-ink">{t('title')}</h1>
        <p className="text-base text-ink-muted max-w-2xl">{t('subtitle')}</p>
      </header>

      {!configured && <DbUnconfiguredBanner />}

      {courses.length === 0 ? (
        <EmptyNotice message={t('empty')} />
      ) : (
        <div className="divide-y divide-rule border-b border-rule">
          {courses.map((course) => (
            <article
              key={course.id}
              className="py-6 grid grid-cols-1 md:grid-cols-12 gap-4 items-start"
            >
              <div className="md:col-span-5 space-y-1">
                <h2 className="font-heading font-bold text-2xl text-ink">
                  <Link href={`/courses/${course.slug}`} className="hover:text-bottle hover:underline">
                    {pickLocalizedText(course.title, locale)}
                  </Link>
                </h2>
                <div className="text-sm text-ink-muted">
                  {t('classes')}: <strong className="text-ink">{course.target_classes}</strong> ·{' '}
                  {t('examFocus')}: <strong className="text-ink">{course.exam_focus}</strong>
                </div>
              </div>
              <div className="md:col-span-5 space-y-2">
                <p className="text-base text-ink">{pickLocalizedText(course.summary, locale)}</p>
                <div className="text-sm text-ink-muted">
                  {course.subjects.length > 0 && (
                    <span>
                      {t('subjects')}: {course.subjects.join(', ')}
                    </span>
                  )}
                </div>
              </div>
              <div className="md:col-span-2 md:text-right">
                <Link
                  href={`/courses/${course.slug}`}
                  className="inline-block border border-bottle text-bottle font-semibold text-sm px-4 py-2 hover:bg-bottle-tint"
                >
                  {tCommon('viewDetails')}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
