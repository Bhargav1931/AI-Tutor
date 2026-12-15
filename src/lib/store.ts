import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type {
  AnswerMode,
  BoardType,
  Conversation,
  DatabaseSchema,
  ModelSelectionId,
  SavedNote,
  SubjectSlug,
  TextbookChapter,
  User,
} from '@/types';
import { CURATED_CHAPTERS } from '@/data/textbooks';
import { isSupabaseServiceConfigured, isVercelRuntime } from './env';
import { todayDateString } from './utils';

const DATA_DIR = isVercelRuntime()
  ? path.join('/tmp', 'bookspark-data')
  : path.join(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'aitutor.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

let writeQueue: Promise<unknown> = Promise.resolve();
let supabaseAdmin: SupabaseClient | null | undefined;
let supabaseTableUnavailable = false;

function getSupabaseAdmin(): SupabaseClient | null {
  if (supabaseTableUnavailable || !isSupabaseServiceConfigured()) return null;
  if (supabaseAdmin === undefined) {
    supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!.trim(),
      process.env.SUPABASE_SERVICE_ROLE_KEY!.trim(),
      { auth: { persistSession: false, autoRefreshToken: false } }
    );
  }
  return supabaseAdmin;
}

function hashSeedPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function createSeedDatabase(): DatabaseSchema {
  const now = new Date().toISOString();
  const today = todayDateString();

  const kabir: User = {
    id: 'demo-kabir',
    name: 'Kabir Sharma',
    email: 'kabir@bookspark.edu',
    passwordHash: hashSeedPassword('study123'),
    standard: 4,
    board: 'CBSE / NCERT',
    preferredMode: 'story',
    preferredModel: 'auto',
    createdAt: now,
    updatedAt: now,
    completedChapterIds: ['c4-sci-1'],
    quizzesTaken: 2,
    quizScoreSum: 6,
    quizTotalSum: 7,
    questionsAsked: 5,
    streakDays: 3,
    lastActiveDate: today,
    isDemo: true,
  };

  const aarav: User = {
    id: 'demo-aarav',
    name: 'Aarav Verma',
    email: 'aarav@bookspark.edu',
    passwordHash: hashSeedPassword('study123'),
    standard: 8,
    board: 'CBSE / NCERT',
    preferredMode: 'explain',
    preferredModel: 'auto',
    createdAt: now,
    updatedAt: now,
    completedChapterIds: ['c8-sci-1', 'c8-math-1'],
    quizzesTaken: 3,
    quizScoreSum: 10,
    quizTotalSum: 12,
    questionsAsked: 9,
    streakDays: 5,
    lastActiveDate: today,
    isDemo: true,
  };

  const ananya: User = {
    id: 'demo-ananya',
    name: 'Ananya Reddy',
    email: 'ananya@bookspark.edu',
    passwordHash: hashSeedPassword('study123'),
    standard: 10,
    board: 'CBSE / NCERT',
    preferredMode: 'steps',
    preferredModel: 'auto',
    createdAt: now,
    updatedAt: now,
    completedChapterIds: ['c10-sci-1', 'c10-math-1'],
    quizzesTaken: 4,
    quizScoreSum: 14,
    quizTotalSum: 16,
    questionsAsked: 14,
    streakDays: 7,
    lastActiveDate: today,
    isDemo: true,
  };

  const sampleNote: SavedNote = {
    id: 'note-seed-1',
    userId: 'demo-aarav',
    title: 'Plant Cell vs Animal Cell — Quick Revision',
    subjectSlug: 'science',
    standard: 8,
    chapterId: 'c8-sci-1',
    chapterTitle: 'Cell — Structure and Functions',
    mode: 'explain',
    content:
      'Both plant and animal cells share a cell membrane, cytoplasm, nucleus, and mitochondria. Plant cells add three distinctive structures: a rigid outer cell wall (cellulose), green chloroplasts for photosynthesis, and one large central vacuole.',
    keyTakeaways: [
      'Cell membrane is the selective gatekeeper; plant cells ALSO have a rigid outer cell wall.',
      'Mitochondria act as the powerhouse of the cell, releasing usable energy from food.',
      'Chloroplasts carry chlorophyll and exist only in plant cells.',
    ],
    flashcards: [
      {
        id: 'fc-seed-1',
        front: 'Which three structures distinguish a plant cell from an animal cell?',
        back: 'A rigid cellulose cell wall, green chloroplasts, and one large central vacuole.',
        hint: 'Think support, sunlight, and water storage.',
      },
      {
        id: 'fc-seed-2',
        front: 'Why are mitochondria called the powerhouse of the cell?',
        back: 'They convert energy stored in food into usable cellular energy (ATP).',
        hint: 'City power plant analogy.',
      },
    ],
    createdAt: now,
  };

  return {
    version: 1,
    users: [kabir, aarav, ananya],
    uploadedChapters: [],
    conversations: [],
    savedNotes: [sampleNote],
  };
}

async function ensureDirs(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

async function readDbUnsafe(): Promise<DatabaseSchema> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { data, error } = await sb
        .from('bookspark_state')
        .select('payload')
        .eq('id', 'default')
        .maybeSingle();
      if (error) {
        if (error.code === '42P01' || error.message?.includes('does not exist')) {
          supabaseTableUnavailable = true;
        }
      } else if (data?.payload && Array.isArray((data.payload as DatabaseSchema).users)) {
        return data.payload as DatabaseSchema;
      } else {
        const seed = createSeedDatabase();
        await sb
          .from('bookspark_state')
          .upsert({ id: 'default', payload: seed, updated_at: new Date().toISOString() });
        return seed;
      }
    } catch {
      // fall through to local/tmp JSON store
    }
  }

  await ensureDirs();
  try {
    const raw = await fs.readFile(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed || !Array.isArray(parsed.users)) {
      throw new Error('Invalid DB file');
    }
    return parsed;
  } catch {
    const seed = createSeedDatabase();
    await writeDbUnsafe(seed);
    return seed;
  }
}

async function writeDbUnsafe(db: DatabaseSchema): Promise<void> {
  const sb = getSupabaseAdmin();
  if (sb) {
    try {
      const { error } = await sb
        .from('bookspark_state')
        .upsert({ id: 'default', payload: db, updated_at: new Date().toISOString() });
      if (!error) return;
      if (error.code === '42P01' || error.message?.includes('does not exist')) {
        supabaseTableUnavailable = true;
      }
    } catch {
      // fall back to local/tmp
    }
  }

  await ensureDirs();
  const tmpPath = `${DB_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  await fs.rename(tmpPath, DB_PATH);
}

async function withDbWrite<T>(mutator: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
  const task = writeQueue.then(async () => {
    const db = await readDbUnsafe();
    const result = await mutator(db);
    await writeDbUnsafe(db);
    return result;
  });
  writeQueue = task.catch(() => undefined);
  return task;
}

async function withDbRead<T>(reader: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
  await writeQueue.catch(() => undefined);
  const db = await readDbUnsafe();
  return reader(db);
}

// ===================== USERS =====================

export async function findUserByEmail(email: string): Promise<User | null> {
  const normalized = email.trim().toLowerCase();
  return withDbRead((db) => db.users.find((u) => u.email.toLowerCase() === normalized) ?? null);
}

export async function findUserById(id: string): Promise<User | null> {
  return withDbRead((db) => db.users.find((u) => u.id === id) ?? null);
}

export async function createUser(input: {
  name: string;
  email: string;
  passwordHash: string;
  standard: number;
  board: BoardType;
  preferredMode: AnswerMode;
}): Promise<User> {
  return withDbWrite((db) => {
    const normalized = input.email.trim().toLowerCase();
    if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error('EMAIL_EXISTS');
    }
    const now = new Date().toISOString();
    const user: User = {
      id: `usr_${crypto.randomUUID()}`,
      name: input.name.trim(),
      email: normalized,
      passwordHash: input.passwordHash,
      standard: Math.max(1, Math.min(12, Math.round(input.standard))),
      board: input.board,
      preferredMode: input.preferredMode,
      createdAt: now,
      updatedAt: now,
      completedChapterIds: [],
      quizzesTaken: 0,
      quizScoreSum: 0,
      quizTotalSum: 0,
      questionsAsked: 0,
      streakDays: 1,
      lastActiveDate: todayDateString(),
    };
    db.users.push(user);
    return user;
  });
}

function updateStreak(user: User): void {
  const today = todayDateString();
  if (user.lastActiveDate === today) return;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  user.streakDays = user.lastActiveDate === yesterday ? user.streakDays + 1 : 1;
  user.lastActiveDate = today;
}

export async function ensureUserFromSnapshot(snapshot: {
  id: string;
  name: string;
  email: string;
  standard: number;
  board: BoardType;
  preferredMode: AnswerMode;
  preferredModel?: ModelSelectionId;
  isDemo?: boolean;
}): Promise<User> {
  return withDbWrite((db) => {
    const existing = db.users.find((u) => u.id === snapshot.id);
    if (existing) return existing;
    const now = new Date().toISOString();
    const restored: User = {
      id: snapshot.id,
      name: snapshot.name || 'Student',
      email: snapshot.email || `${snapshot.id}@bookspark.edu`,
      passwordHash: hashSeedPassword(crypto.randomBytes(24).toString('hex')),
      standard: Math.max(1, Math.min(12, Math.round(snapshot.standard || 8))),
      board: snapshot.board || 'CBSE / NCERT',
      preferredMode: snapshot.preferredMode || 'explain',
      preferredModel: snapshot.preferredModel || 'auto',
      createdAt: now,
      updatedAt: now,
      completedChapterIds: [],
      quizzesTaken: 0,
      quizScoreSum: 0,
      quizTotalSum: 0,
      questionsAsked: 0,
      streakDays: 1,
      lastActiveDate: todayDateString(),
      isDemo: snapshot.isDemo,
    };
    db.users.push(restored);
    return restored;
  });
}

export async function updateUserProfile(
  userId: string,
  patch: Partial<Pick<User, 'name' | 'standard' | 'board' | 'preferredMode' | 'preferredModel'>>
): Promise<User | null> {
  return withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    if (typeof patch.name === 'string' && patch.name.trim()) user.name = patch.name.trim();
    if (typeof patch.standard === 'number') {
      user.standard = Math.max(1, Math.min(12, Math.round(patch.standard)));
    }
    if (patch.board) user.board = patch.board;
    if (patch.preferredMode) user.preferredMode = patch.preferredMode;
    if (patch.preferredModel) user.preferredModel = patch.preferredModel;
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
    return user;
  });
}

export async function toggleChapterCompleted(userId: string, chapterId: string): Promise<User | null> {
  return withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    const exists = user.completedChapterIds.includes(chapterId);
    user.completedChapterIds = exists
      ? user.completedChapterIds.filter((id) => id !== chapterId)
      : [...user.completedChapterIds, chapterId];
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
    return user;
  });
}

export async function recordQuizResult(
  userId: string,
  score: number,
  total: number
): Promise<User | null> {
  return withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return null;
    user.quizzesTaken += 1;
    user.quizScoreSum += Math.max(0, Math.min(total, score));
    user.quizTotalSum += Math.max(1, total);
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
    return user;
  });
}

export async function incrementQuestionsAsked(userId: string): Promise<void> {
  await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return;
    user.questionsAsked += 1;
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
  });
}

// ===================== CHAPTERS =====================

export async function getAllChaptersForUser(userId: string): Promise<TextbookChapter[]> {
  return withDbRead((db) => {
    const mine = db.uploadedChapters.filter((c) => c.uploadedBy === userId);
    return [...CURATED_CHAPTERS, ...mine];
  });
}

export async function getChapterById(
  userId: string,
  chapterId: string
): Promise<TextbookChapter | null> {
  const all = await getAllChaptersForUser(userId);
  return all.find((c) => c.id === chapterId) ?? null;
}

export async function addUploadedChapter(chapter: TextbookChapter): Promise<TextbookChapter> {
  return withDbWrite((db) => {
    db.uploadedChapters.unshift(chapter);
    return chapter;
  });
}

export async function deleteUploadedChapter(userId: string, chapterId: string): Promise<boolean> {
  return withDbWrite((db) => {
    const before = db.uploadedChapters.length;
    db.uploadedChapters = db.uploadedChapters.filter(
      (c) => !(c.id === chapterId && c.uploadedBy === userId)
    );
    return db.uploadedChapters.length < before;
  });
}

// ===================== CONVERSATIONS =====================

export async function listConversations(userId: string): Promise<Conversation[]> {
  return withDbRead((db) =>
    db.conversations
      .filter((c) => c.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  );
}

export async function getConversation(
  userId: string,
  conversationId: string
): Promise<Conversation | null> {
  return withDbRead(
    (db) => db.conversations.find((c) => c.id === conversationId && c.userId === userId) ?? null
  );
}

export async function createConversation(input: {
  userId: string;
  title: string;
  standard: number;
  subjectSlug: SubjectSlug | 'all';
  chapterId?: string;
  chapterTitle?: string;
  includeOtherStandards: boolean;
}): Promise<Conversation> {
  return withDbWrite((db) => {
    const now = new Date().toISOString();
    const conv: Conversation = {
      id: `conv_${crypto.randomUUID()}`,
      userId: input.userId,
      title: input.title.trim() || 'New study chat',
      standard: input.standard,
      subjectSlug: input.subjectSlug,
      chapterId: input.chapterId,
      chapterTitle: input.chapterTitle,
      includeOtherStandards: input.includeOtherStandards,
      messages: [],
      createdAt: now,
      updatedAt: now,
    };
    db.conversations.unshift(conv);
    return conv;
  });
}

export async function saveConversation(conversation: Conversation): Promise<Conversation> {
  return withDbWrite((db) => {
    const idx = db.conversations.findIndex(
      (c) => c.id === conversation.id && c.userId === conversation.userId
    );
    conversation.updatedAt = new Date().toISOString();
    if (idx >= 0) {
      db.conversations[idx] = conversation;
    } else {
      db.conversations.unshift(conversation);
    }
    return conversation;
  });
}

export async function deleteConversation(userId: string, conversationId: string): Promise<boolean> {
  return withDbWrite((db) => {
    const before = db.conversations.length;
    db.conversations = db.conversations.filter(
      (c) => !(c.id === conversationId && c.userId === userId)
    );
    return db.conversations.length < before;
  });
}

// ===================== SAVED NOTES =====================

export async function listSavedNotes(userId: string): Promise<SavedNote[]> {
  return withDbRead((db) =>
    db.savedNotes
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  );
}

export async function createSavedNote(
  note: Omit<SavedNote, 'id' | 'createdAt'>
): Promise<SavedNote> {
  return withDbWrite((db) => {
    const created: SavedNote = {
      ...note,
      id: `note_${crypto.randomUUID()}`,
      createdAt: new Date().toISOString(),
    };
    db.savedNotes.unshift(created);
    return created;
  });
}

export async function deleteSavedNote(userId: string, noteId: string): Promise<boolean> {
  return withDbWrite((db) => {
    const before = db.savedNotes.length;
    db.savedNotes = db.savedNotes.filter((n) => !(n.id === noteId && n.userId === userId));
    return db.savedNotes.length < before;
  });
}
