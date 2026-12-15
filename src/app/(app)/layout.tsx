import React from 'react';
import { getCurrentUser } from '@/lib/auth';
import { probeSupabaseConnection } from '@/lib/store';
import { resolveApiKeys } from '@/lib/api-keys';
import { buildEngineStatus } from '@/lib/env';
import { UserProvider } from '@/components/UserContext';
import { AppShell } from '@/components/AppShell';
import { ClientAuthGate } from '@/components/ClientAuthGate';

export const dynamic = 'force-dynamic';

export default async function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [user, { keys, sources }] = await Promise.all([
    getCurrentUser(),
    resolveApiKeys(),
    probeSupabaseConnection(),
  ]);
  const engine = buildEngineStatus(keys, sources);

  if (!user) {
    return <ClientAuthGate initialEngine={engine}>{children}</ClientAuthGate>;
  }

  return (
    <UserProvider initialUser={user} initialEngine={engine}>
      <AppShell>{children}</AppShell>
    </UserProvider>
  );
}
