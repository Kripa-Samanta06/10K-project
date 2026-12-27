import Link from 'next/link';

export default function AdminReportsPage() {
  return (
    <div className="space-y-6">
      <header className="border-b border-rule pb-4">
        <h1 className="font-heading font-bold text-2xl text-ink">Reports & CSV Exports</h1>
        <p className="text-sm text-ink-muted">
          Exports require an active admin session and return private non-cached CSV files.
        </p>
      </header>

      <div className="divide-y divide-rule border-t border-b border-rule max-w-xl">
        <div className="py-4 flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-ink">Fee dues & collections</div>
            <div className="text-xs text-ink-muted">All student instalments with due/paid INR amounts and statuses.</div>
          </div>
          <Link prefetch={false} href="/api/admin/reports/fees" className="border border-bottle text-bottle text-xs font-semibold px-3 py-2 shrink-0 hover:bg-bottle-tint">
            Export CSV
          </Link>
        </div>
        <div className="py-4 flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-ink">Attendance log</div>
            <div className="text-xs text-ink-muted">Recent marked attendance records (up to 1,000 rows).</div>
          </div>
          <Link prefetch={false} href="/api/admin/reports/attendance" className="border border-bottle text-bottle text-xs font-semibold px-3 py-2 shrink-0 hover:bg-bottle-tint">
            Export CSV
          </Link>
        </div>
        <div className="py-4 flex items-center justify-between gap-4">
          <div>
            <div className="font-semibold text-ink">Test attempts & scores</div>
            <div className="text-xs text-ink-muted">Server-scored online test results.</div>
          </div>
          <Link prefetch={false} href="/api/admin/reports/tests" className="border border-bottle text-bottle text-xs font-semibold px-3 py-2 shrink-0 hover:bg-bottle-tint">
            Export CSV
          </Link>
        </div>
      </div>
    </div>
  );
}
