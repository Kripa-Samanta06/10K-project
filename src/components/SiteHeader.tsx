'use client';

import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Link, usePathname } from '@/i18n/navigation';
import { LanguageSwitcher } from './LanguageSwitcher';

interface SiteHeaderProps {
  centreName: string;
  cityState: string;
  openingHours: string;
}

export function SiteHeader({ centreName, cityState, openingHours }: SiteHeaderProps) {
  const tNav = useTranslations('nav');
  const tBrand = useTranslations('brand');
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);

  const navItems = [
    { href: '/courses', label: tNav('courses') },
    { href: '/batches', label: tNav('batches') },
    { href: '/fees', label: tNav('fees') },
    { href: '/faculty', label: tNav('faculty') },
    { href: '/results', label: tNav('results') },
    { href: '/notices', label: tNav('notices') },
    { href: '/contact', label: tNav('contact') }
  ] as const;

  return (
    <header className="w-full border-b border-rule bg-paper">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:bg-bottle focus:text-white focus:px-4 focus:py-2 focus:font-semibold"
      >
        {tNav('skipToContent')}
      </a>

      {/* Top flat utility bar */}
      <div className="bg-bottle text-white">
        <div className="max-w-6xl mx-auto px-4 py-2 flex items-center justify-between gap-3 text-xs">
          <div className="truncate min-w-0">
            <span>{cityState}</span>
            <span className="mx-2 opacity-60" aria-hidden="true">·</span>
            <span className="hidden sm:inline">{openingHours}</span>
          </div>
          <LanguageSwitcher inverted />
        </div>
      </div>

      {/* Main header */}
      <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-4">
        <Link href="/" className="min-w-0 group" onClick={() => setMenuOpen(false)}>
          <div className="font-heading font-bold text-lg sm:text-xl leading-tight text-ink truncate group-hover:text-bottle">
            {centreName}
          </div>
          <div className="text-xs text-ink-muted mt-0.5">{tBrand('prospectus')}</div>
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden lg:flex items-center gap-5" aria-label="Main navigation">
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`text-[15px] font-medium whitespace-nowrap ${
                  active
                    ? 'text-bottle font-semibold underline decoration-2 underline-offset-8'
                    : 'text-ink hover:text-bottle'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <Link
            href="/enquire"
            className="bg-bottle text-white text-[15px] font-semibold px-4 py-2 hover:bg-bottle-dark whitespace-nowrap"
          >
            {tNav('enquire')}
          </Link>
        </nav>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          aria-expanded={menuOpen}
          aria-controls="mobile-nav-drawer"
          aria-label={menuOpen ? tNav('close') : tNav('menu')}
          className="lg:hidden border border-ink px-3 py-1.5 inline-flex items-center gap-1.5 text-sm font-semibold text-ink shrink-0 cursor-pointer"
        >
          {menuOpen ? <X size={16} aria-hidden="true" /> : <Menu size={16} aria-hidden="true" />}
          <span>{menuOpen ? tNav('close') : tNav('menu')}</span>
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {menuOpen && (
        <nav
          id="mobile-nav-drawer"
          aria-label="Mobile navigation"
          className="lg:hidden border-t border-rule bg-paper-tint px-4 py-4 space-y-1"
        >
          {navItems.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMenuOpen(false)}
                className={`block py-2.5 px-2 text-base border-b border-rule ${
                  active ? 'font-bold text-bottle' : 'font-medium text-ink'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
          <div className="pt-3 grid grid-cols-1 sm:grid-cols-2 gap-2">
            <Link
              href="/enquire"
              onClick={() => setMenuOpen(false)}
              className="bg-bottle text-white text-center font-semibold py-3 px-4"
            >
              {tNav('enquire')}
            </Link>
            <Link
              href="/login"
              onClick={() => setMenuOpen(false)}
              className="border border-ink text-ink text-center font-semibold py-3 px-4 bg-paper"
            >
              {tNav('portalLogin')}
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
