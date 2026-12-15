'use client';

import React, { createContext, useCallback, useContext, useState } from 'react';
import type { EngineStatus, SafeUser } from '@/types';
import { extractTokenFromHash, installAuthFetchPatch } from '@/lib/auth-client';

interface UserContextValue {
  user: SafeUser;
  engine: EngineStatus;
  cookieFallbackActive: boolean;
  setUser: React.Dispatch<React.SetStateAction<SafeUser>>;
  setEngine: React.Dispatch<React.SetStateAction<EngineStatus>>;
  refreshUser: () => Promise<void>;
}

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({
  initialUser,
  initialEngine,
  cookieFallbackActive = false,
  children,
}: {
  initialUser: SafeUser;
  initialEngine: EngineStatus;
  cookieFallbackActive?: boolean;
  children: React.ReactNode;
}) {
  if (typeof window !== 'undefined') {
    extractTokenFromHash();
    installAuthFetchPatch();
  }

  const [user, setUser] = useState<SafeUser>(initialUser);
  const [engine, setEngine] = useState<EngineStatus>(initialEngine);

  const refreshUser = useCallback(async () => {
    installAuthFetchPatch();
    const res = await fetch('/api/auth/me', { cache: 'no-store', credentials: 'same-origin' });
    if (res.ok) {
      const data = (await res.json()) as { user?: SafeUser; engine?: EngineStatus };
      if (data.user) setUser(data.user);
      if (data.engine) setEngine(data.engine);
    }
  }, []);

  return (
    <UserContext.Provider
      value={{ user, engine, cookieFallbackActive, setUser, setEngine, refreshUser }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser(): UserContextValue {
  const ctx = useContext(UserContext);
  if (!ctx) throw new Error('useUser must be used within UserProvider');
  return ctx;
}
