import React, { Suspense } from 'react';
import { Loader2 } from 'lucide-react';
import { BoardClient } from '@/components/board/BoardClient';

export const dynamic = 'force-dynamic';

export default function BoardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[60vh] items-center justify-center text-sm text-ink-muted">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-forest" /> Opening AI Concept Board…
        </div>
      }
    >
      <BoardClient />
    </Suspense>
  );
}
