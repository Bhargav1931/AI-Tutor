import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { getCurrentUser, isDeveloper } from '@/lib/auth';
import { DevLoginClient } from '@/components/dev/DevLoginClient';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Developer Sign In — Bookspark Console',
  description: 'Role-gated developer portal for NCERT vector DB, RAG inspection, and AI keys.',
};

export default async function DevLoginPage() {
  const user = await getCurrentUser();
  if (isDeveloper(user)) {
    redirect('/dev');
  }
  return <DevLoginClient />;
}
