import { EmptyNotice } from '@/components/StateNotice';
import { createSupabaseServerClient } from '@/lib/supabase/server';
import type { PublicResult, PublicTestimonial } from '@/lib/types';

export default async function AdminResultsPage() {
  const supabase = await createSupabaseServerClient();
  let results: PublicResult[] = [];
  let testimonials: PublicTestimonial[] = [];

  if (supabase) {
    const [rRes, tRes] = await Promise.all([
      supabase.from('public_results_v').select('*').returns<PublicResult[]>(),
      supabase.from('public_testimonials_v').select('*').returns<PublicTestimonial[]>()
    ]);
    results = rRes.data ?? [];
    testimonials = tRes.data ?? [];
  }

  return (
    <div className="space-y-6">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Results & Testimonials</h1>
        <p className="text-sm text-ink-muted">
          The database enforces non-null foreign keys to active <code>consent_records</code> before any student name, photo, or quote can be published. Withdrawing consent hides the record immediately via <code>public_results_v</code> and <code>public_testimonials_v</code>.
        </p>
      </header>

      <div className="border-l-4 border-bottle bg-bottle-tint p-4 text-sm text-ink">
        Creating new student result rows requires selecting a student and their active verifiable parental consent record (managed in Consents & DPDP). Student/parent records are provisioned in Phase 2 Admin Users or directly via verified SQL/Admin imports.
      </div>

      <section className="space-y-3">
        <h2 className="font-heading font-bold text-lg">Currently visible public results</h2>
        {results.length === 0 ? (
          <EmptyNotice message="No consented results currently visible on the public website." />
        ) : (
          <ul className="divide-y divide-rule border-t border-b border-rule">
            {results.map((r) => (
              <li key={r.id} className="py-2.5 text-sm">
                <strong>{r.display_name}</strong> — {r.exam_name} ({r.exam_year}): {r.score_label}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="font-heading font-bold text-lg">Currently visible testimonials</h2>
        {testimonials.length === 0 ? (
          <EmptyNotice message="No consented testimonials currently visible on the public website." />
        ) : (
          <ul className="divide-y divide-rule border-t border-b border-rule">
            {testimonials.map((t) => (
              <li key={t.id} className="py-2.5 text-sm">
                “{t.quote.en}” — {t.author_label}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
