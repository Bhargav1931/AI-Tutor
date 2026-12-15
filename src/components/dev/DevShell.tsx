'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  ArrowUpRight,
  Cpu,
  Database,
  LogOut,
  Menu,
  SearchCode,
  Terminal,
  Users,
  X,
} from 'lucide-react';
import type { SafeUser } from '@/types';
import { clearFallbackToken } from '@/lib/auth-client';
import { cn, getInitials } from '@/lib/utils';

const DEV_NAV = [
  { href: '/dev', label: 'Overview & Health', icon: Activity },
  { href: '/dev/vectors', label: 'NCERT Vector DB', icon: Database },
  { href: '/dev/playground', label: 'RAG Inspector', icon: SearchCode },
  { href: '/dev/models', label: 'Models & Keys', icon: Cpu },
  { href: '/dev/users', label: 'Users & API', icon: Users },
];

export function DevShell({
  user,
  children,
}: {
  user: SafeUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  async function handleLogout() {
    setSigningOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST', credentials: 'same-origin' });
    } finally {
      clearFallbackToken();
      window.location.assign('/dev/login');
    }
  }

  const sidebar = (
    <div className="flex h-full flex-col justify-between bg-slate-950 px-3.5 py-4 text-slate-200">
      <div>
        <div className="flex items-center justify-between px-1.5">
          <Link
            href="/dev"
            onClick={() => setMobileOpen(false)}
            className="flex items-center gap-2.5"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/15 text-emerald-400">
              <Terminal className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-sm font-semibold tracking-tight text-white">
                Bookspark
              </span>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-emerald-400">
                Developer Console
              </span>
            </span>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close menu"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/80 px-3 py-2">
          <p className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          <p className="mt-0.5 text-xs font-medium text-slate-200">
            Internal · Role-Gated (<span className="font-mono text-emerald-400">developer</span>)
          </p>
        </div>

        <nav className="mt-5 space-y-1" aria-label="Developer navigation">
          {DEV_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/dev'
                ? pathname === '/dev'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition',
                  active
                    ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-500/30'
                    : 'text-slate-400 hover:bg-slate-900 hover:text-slate-100'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-slate-800 pt-4">
        <Link
          href="/dashboard"
          className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
        >
          <span>Student Portal</span>
          <ArrowUpRight className="h-3.5 w-3.5 text-slate-400" />
        </Link>

        <div className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/60 px-2.5 py-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-800 font-mono text-xs font-bold text-emerald-400">
            {getInitials(user.name)}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-semibold text-white">{user.name}</span>
            <span className="block truncate font-mono text-[10px] text-slate-400">
              {user.email}
            </span>
          </span>
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-800 hover:text-red-400 disabled:opacity-50"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-950 text-slate-100">
      <aside className="sticky top-0 hidden h-screen w-[256px] shrink-0 border-r border-slate-800 lg:block">
        {sidebar}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[268px] border-r border-slate-800 shadow-2xl">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col bg-[#0B1120]">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-800 bg-slate-950/90 px-4 backdrop-blur lg:hidden">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-slate-300 hover:bg-slate-800"
            aria-label="Open menu"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-emerald-400">
            <Terminal className="h-4 w-4" /> Bookspark Dev
          </span>
          <Link
            href="/dashboard"
            className="rounded-lg border border-slate-800 px-2 py-1 text-[11px] font-medium text-slate-300"
          >
            Student
          </Link>
        </header>

        <main className="min-w-0 flex-1 px-4 py-6 sm:px-8 lg:px-10 lg:py-8">{children}</main>
      </div>
    </div>
  );
}
