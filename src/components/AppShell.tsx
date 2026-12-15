'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Bookmark,
  BookOpen,
  Cpu,
  Database,
  ExternalLink,
  FolderUp,
  Home,
  LogOut,
  Menu,
  MessageSquareText,
  Presentation,
  Settings2,
  X,
} from 'lucide-react';
import { Logo } from './Logo';
import { useUser } from './UserContext';
import { clearFallbackToken } from '@/lib/auth-client';
import { formatStandard, getTierForStandard } from '@/lib/standards';
import { cn, getInitials } from '@/lib/utils';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Home', icon: Home },
  { href: '/subjects', label: 'Subjects', icon: BookOpen },
  { href: '/tutor', label: 'AI Tutor', icon: MessageSquareText },
  { href: '/board', label: 'AI Board', icon: Presentation },
  { href: '/library', label: 'Textbooks', icon: FolderUp },
  { href: '/notes', label: 'Saved Notes', icon: Bookmark },
  { href: '/records', label: 'My Records', icon: Database },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { user, engine, cookieFallbackActive } = useUser();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [enginePopover, setEnginePopover] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const tier = getTierForStandard(user.standard);
  const isFullBleed = pathname.startsWith('/tutor') || pathname.startsWith('/board');

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } finally {
      clearFallbackToken();
      window.location.assign('/login');
    }
  }

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-paper-linen px-3.5 py-4">
      <div>
        <div className="flex items-center justify-between px-1.5">
          <Link href="/dashboard" onClick={() => setMobileOpen(false)}>
            <Logo />
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-paper-muted hover:text-ink lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Standard Badge */}
        <Link
          href="/profile"
          onClick={() => setMobileOpen(false)}
          className="mt-4 flex items-center justify-between rounded-xl border border-paper-border bg-white/80 px-3 py-2 text-left transition hover:border-forest-border hover:bg-white"
        >
          <div className="min-w-0">
            <p className="text-xs font-semibold text-forest">
              {formatStandard(user.standard)} · {tier.name}
            </p>
            <p className="truncate text-[11px] text-ink-muted">{user.board}</p>
          </div>
          <span className="ml-2 shrink-0 rounded-md bg-ochre-tint px-1.5 py-0.5 text-[10px] font-semibold text-ochre">
            Switch
          </span>
        </Link>

        {/* Nav */}
        <nav className="mt-5 space-y-1" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              pathname === item.href ||
              (item.href !== '/dashboard' && pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  active
                    ? 'bg-forest text-white shadow-soft'
                    : 'text-ink-secondary hover:bg-paper-muted hover:text-ink'
                )}
              >
                <Icon className={cn('h-[18px] w-[18px] shrink-0', active ? 'text-white' : 'text-ink-muted')} />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer */}
      <div className="space-y-2.5 pt-4">
        <div className="relative">
          <button
            type="button"
            onClick={() => setEnginePopover((v) => !v)}
            className="flex w-full items-center gap-2 rounded-xl border border-paper-border bg-white/70 px-3 py-2 text-left text-xs transition hover:bg-white"
          >
            <span
              className={cn(
                'h-2 w-2 shrink-0 rounded-full',
                engine.multimodalCloud ? 'bg-emerald-600' : 'bg-ochre'
              )}
            />
            <span className="min-w-0 flex-1 truncate font-medium text-ink-secondary">
              {engine.aiLabel}
            </span>
            <Cpu className="h-3.5 w-3.5 shrink-0 text-ink-muted" />
          </button>
          {enginePopover && (
            <div className="absolute bottom-full left-0 right-0 z-30 mb-2 rounded-xl border border-paper-strong bg-white p-3.5 text-xs shadow-card">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-ink">{engine.aiLabel}</span>
                <button
                  type="button"
                  onClick={() => setEnginePopover(false)}
                  className="text-ink-muted hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
              <p className="mt-1.5 leading-relaxed text-ink-secondary">{engine.aiDescription}</p>
              <p className="mt-2 border-t border-paper-border pt-2 text-[11px] text-ink-muted">
                Database:{' '}
                <Link
                  href="/records"
                  onClick={() => {
                    setEnginePopover(false);
                    setMobileOpen(false);
                  }}
                  className="font-medium text-ink underline-offset-2 hover:text-forest hover:underline"
                >
                  {engine.storageLabel}
                </Link>
              </p>
              <Link
                href="/profile#models"
                onClick={() => {
                  setEnginePopover(false);
                  setMobileOpen(false);
                }}
                className="mt-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-forest-tint px-2.5 py-1.5 text-[11px] font-semibold text-forest transition hover:bg-forest hover:text-white"
              >
                <Settings2 className="h-3.5 w-3.5" /> Configure AI Models & Keys
              </Link>
              {cookieFallbackActive && (
                <a
                  href="/dashboard"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 flex items-center justify-center gap-1 text-[10px] font-medium text-ink-muted hover:text-forest"
                >
                  Embedded preview mode · Open in new tab <ExternalLink className="h-2.5 w-2.5" />
                </a>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-paper-border bg-white px-2.5 py-2">
          <Link
            href="/profile"
            onClick={() => setMobileOpen(false)}
            className="flex min-w-0 flex-1 items-center gap-2.5"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-forest-tint text-xs font-bold text-forest">
              {getInitials(user.name)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-xs font-semibold text-ink">{user.name}</span>
              <span className="block truncate text-[11px] text-ink-muted">{user.email}</span>
            </span>
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-1.5 text-ink-muted transition hover:bg-paper-linen hover:text-red-700 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-paper text-ink">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[248px] shrink-0 border-r border-paper-border lg:block">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-ink/30 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[268px] border-r border-paper-border shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-paper-border bg-paper/95 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-ink hover:bg-paper-linen"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <Link href="/dashboard">
            <Logo compact />
          </Link>
          <Link
            href="/profile"
            className="rounded-lg bg-forest-tint px-2.5 py-1 text-xs font-semibold text-forest"
          >
            {formatStandard(user.standard)}
          </Link>
        </header>

        <main className={cn('min-w-0 flex-1', isFullBleed ? 'flex flex-col' : 'px-4 py-6 sm:px-8 lg:px-10 lg:py-8')}>
          {children}
        </main>
      </div>
    </div>
  );
}
