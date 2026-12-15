import { getCurrentUser } from '@/lib/auth';
import { listSavedNotes } from '@/lib/store';
import { NotesClient } from '@/components/NotesClient';

export default async function NotesPage() {
  const user = await getCurrentUser();
  if (!user) return <NotesClient initialNotes={[]} needsHydration />;
  const notes = await listSavedNotes(user.id);
  return <NotesClient initialNotes={notes} />;
}
