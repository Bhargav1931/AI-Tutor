'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Download, Loader2, RefreshCw, Shield, Users } from 'lucide-react';
import type { SafeUser, UserRole } from '@/types';
import { useUser } from '@/components/UserContext';
import { cn, formatRelativeTime } from '@/lib/utils';

const API_ROUTES = [
  { method: 'POST', path: '/api/dev/auth/login', guard: 'developer role' },
  { method: 'GET', path: '/api/dev/overview', guard: 'developer' },
  { method: 'GET', path: '/api/dev/vectors', guard: 'developer' },
  { method: 'POST', path: '/api/dev/vectors/sync', guard: 'developer' },
  { method: 'POST', path: '/api/dev/rag-inspect', guard: 'developer' },
  { method: 'GET', path: '/api/dev/users', guard: 'developer' },
  { method: 'PATCH', path: '/api/dev/users/[id]', guard: 'developer' },
  { method: 'GET/POST', path: '/api/models', guard: 'developer' },
  { method: 'POST', path: '/api/models/test', guard: 'developer' },
  { method: 'GET', path: '/api/health', guard: 'minimal public / full dev' },
  { method: 'POST', path: '/api/chat/message', guard: 'authenticated' },
  { method: 'POST', path: '/api/board/generate', guard: 'authenticated' },
  { method: 'POST', path: '/api/textbooks/upload', guard: 'authenticated' },
];

export function DevUsersClient() {
  const { user: me } = useUser();
  const [users, setUsers] = useState<SafeUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/dev/users', { cache: 'no-store', credentials: 'same-origin' });
      if (!res.ok) throw new Error('Could not load accounts.');
      const json = (await res.json()) as { users: SafeUser[] };
      setUsers(json.users);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error loading users.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function toggleRole(target: SafeUser) {
    const nextRole: UserRole = target.role === 'developer' ? 'student' : 'developer';
    setUpdatingId(target.id);
    setError(null);
    try {
      const res = await fetch(`/api/dev/users/${encodeURIComponent(target.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: nextRole }),
      });
      const json = (await res.json()) as { user?: SafeUser; error?: string };
      if (res.ok && json.user) {
        setUsers((prev) => prev.map((u) => (u.id === target.id ? json.user! : u)));
      } else {
        setError(json.error || 'Could not update role.');
      }
    } finally {
      setUpdatingId(null);
    }
  }

  function exportJson() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), users }, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bookspark-users-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-emerald-400">
            Access Control &amp; Reference
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            Users, Roles &amp; API Surface
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Manage <code className="font-mono">student</code> vs{' '}
            <code className="font-mono">developer</code> access. Password hashes are never returned.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={exportJson}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300"
          >
            <Download className="h-3.5 w-3.5" /> Export JSON
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white"
            aria-label="Reload"
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-300">
          {error}
        </div>
      )}

      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
          <Users className="h-4 w-4 text-emerald-400" /> Accounts ({users.length})
        </h2>
        {loading && users.length === 0 ? (
          <div className="flex justify-center py-8">
            <Loader2 className="h-5 w-5 animate-spin text-emerald-400" />
          </div>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Name</th>
                  <th className="py-2 pr-3">Email</th>
                  <th className="py-2 pr-3">Class</th>
                  <th className="py-2 pr-3">Role</th>
                  <th className="py-2 pr-3">Questions</th>
                  <th className="py-2 pr-3">Created</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {users.map((u) => {
                  const isSelf = u.id === me.id;
                  return (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3 font-medium text-white">
                        {u.name}
                        {u.isDemo && (
                          <span className="ml-1.5 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-400">
                            demo
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-300">{u.email}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-400">Cl.{u.standard}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={cn(
                            'rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold',
                            u.role === 'developer'
                              ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                              : 'bg-slate-800 text-slate-300'
                          )}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-300">{u.questionsAsked}</td>
                      <td className="py-2.5 pr-3 text-slate-400">
                        {formatRelativeTime(u.createdAt)}
                      </td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          disabled={isSelf || updatingId === u.id}
                          onClick={() => void toggleRole(u)}
                          className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-300 transition hover:border-emerald-500/40 hover:text-emerald-300 disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          {isSelf
                            ? 'Current'
                            : updatingId === u.id
                              ? 'Saving…'
                              : u.role === 'developer'
                                ? 'Demote'
                                : 'Promote'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/80 p-5">
        <h2 className="inline-flex items-center gap-2 text-sm font-semibold text-white">
          <Shield className="h-4 w-4 text-sky-400" /> API Surface &amp; Route Guards
        </h2>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {API_ROUTES.map((r) => (
            <div
              key={r.path}
              className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-[11px]"
            >
              <span className="truncate text-slate-200">
                <strong className="mr-2 text-emerald-400">{r.method}</strong>
                {r.path}
              </span>
              <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                {r.guard}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
