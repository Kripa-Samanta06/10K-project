'use client';

import { usePathname, Link } from '@/i18n/navigation';
import type { ReactNode } from 'react';

export interface RoleNavItem {
  href: string;
  label: string;
}

interface RoleDashboardShellProps {
  badge: string;
  title: string;
  navItems: RoleNavItem[];
  switchLoginLabel: string;
  homeLabel: string;
  signOutSlot?: ReactNode;
  children: ReactNode;
}

export function RoleDashboardShell({
  badge,
  title,
  navItems,
  switchLoginLabel,
  homeLabel,
  signOutSlot,
  children
}: RoleDashboardShellProps) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen flex flex-col bg-paper">
      <header className="bg-bottle text-white border-b-2 border-ink">
        <div className="max-w-5xl mx-auto px-4 py-3 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] uppercase tracking-wider font-semibold text-marigold">
              {badge}
            </div>
            <div className="font-heading font-bold text-base sm:text-lg truncate">
              {title}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link href="/login" className="border border-white/60 px-2.5 py-1 text-xs font-semibold hover:bg-white/10">
              {switchLoginLabel}
            </Link>
            <Link href="/" className="border border-white/60 px-2.5 py-1 text-xs font-semibold hidden sm:inline-block hover:bg-white/10">
              {homeLabel}
            </Link>
            {signOutSlot}
          </div>
        </div>
      </header>

      <div className="border-b border-rule bg-paper-tint">
        <nav
          aria-label={`${badge} navigation`}
          className="max-w-5xl mx-auto px-4 py-2 flex gap-1.5 overflow-x-auto text-xs sm:text-sm font-semibold"
        >
          {navItems.map((item) => {
            const isActive =
              item.href === navItems[0]?.href
                ? pathname === item.href
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`px-3 py-1.5 border whitespace-nowrap ${
                  isActive
                    ? 'bg-bottle text-white border-bottle'
                    : 'bg-paper text-ink border-rule hover:border-bottle hover:text-bottle'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6 min-w-0">
        {children}
      </main>
    </div>
  );
}
