import React from 'react';
import type { Metadata } from 'next';
import { getCurrentUser, isDeveloper } from '@/lib/auth';
import { resolveApiKeys } from '@/lib/api-keys';
import { buildEngineStatus } from '@/lib/env';
import { UserProvider } from '@/components/UserContext';
import { DevShell } from '@/components/dev/DevShell';
import { DevAuthGate } from '@/components/dev/DevAuthGate';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Developer Console — Bookspark',
  description: 'NCERT vector database, hybrid RAG inspector, AI model keys, and system telemetry.',
};

export default async function DevConsoleLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, { keys, sources }] = await Promise.all([
    getCurrentUser(),
    resolveApiKeys(),
  ]);
  const engine = buildEngineStatus(keys, sources);

  if (!user) {
    return <DevAuthGate initialEngine={engine}>{children}</DevAuthGate>;
  }

  if (!isDeveloper(user)) {
    return (
      <DevAuthGate initialEngine={engine} initialStudent={user}>
        {children}
      </DevAuthGate>
    );
  }

  return (
    <UserProvider initialUser={user} initialEngine={engine}>
      <DevShell user={user}>{children}</DevShell>
    </UserProvider>
  );
}
