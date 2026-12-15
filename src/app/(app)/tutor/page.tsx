import React, { Suspense } from 'react';
import { getCurrentUser } from '@/lib/auth';
import { getAllChaptersForUser, listConversations } from '@/lib/store';
import { TutorWorkspace } from '@/components/tutor/TutorWorkspace';

export default async function TutorPage() {
  const user = await getCurrentUser();
  if (!user) {
    return (
      <Suspense
        fallback={
          <div className="flex flex-1 items-center justify-center p-12 text-sm text-ink-muted">
            Opening AI Tutor workspace…
          </div>
        }
      >
        <TutorWorkspace initialConversations={[]} chapters={[]} needsHydration />
      </Suspense>
    );
  }

  const [conversations, chapters] = await Promise.all([
    listConversations(user.id),
    getAllChaptersForUser(user.id),
  ]);

  const summaries = conversations.map((c) => ({
    id: c.id,
    title: c.title,
    standard: c.standard,
    subjectSlug: c.subjectSlug,
    chapterId: c.chapterId,
    chapterTitle: c.chapterTitle,
    messageCount: c.messages.length,
    updatedAt: c.updatedAt,
  }));

  const lightChapters = chapters.map((c) => ({
    id: c.id,
    standard: c.standard,
    subjectSlug: c.subjectSlug,
    title: c.title,
    chapterNumber: c.chapterNumber,
    source: c.source,
  }));

  return (
    <Suspense
      fallback={
        <div className="flex flex-1 items-center justify-center p-12 text-sm text-ink-muted">
          Opening AI Tutor workspace…
        </div>
      }
    >
      <TutorWorkspace initialConversations={summaries} chapters={lightChapters} />
    </Suspense>
  );
}
