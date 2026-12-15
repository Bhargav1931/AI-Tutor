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
  UserRole,
} from '@/types';
import { CURATED_CHAPTERS } from '@/data/textbooks';
import {
  getSupabaseServiceRoleKey,
  getSupabaseTimeoutMs,
  getSupabaseUrl,
  isSupabaseServiceConfigured,
  isVercelRuntime,
} from './env';
import {
  classifySupabaseError,
  getSupabaseConnectivity,
  markSupabaseLive,
  markSupabaseOffline,
  resetSupabaseCircuit,
  shouldAttemptSupabase,
  type SupabaseErrorKind,
} from './supabase-status';
import { todayDateString } from './utils';

const DATA_DIR = isVercelRuntime()
  ? path.join('/tmp', 'bookspark-data')
  : path.join(process.cwd(), '.data');
const DB_PATH = path.join(DATA_DIR, 'aitutor.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

let writeQueue: Promise<unknown> = Promise.resolve();
let supabaseAdmin: SupabaseClient | null = null;
let supabaseAdminCacheKey = '';
let supabaseSeededCheckDone = false;
let cachedLocalDb: DatabaseSchema | null = null;
let cachedLocalDbMtimeMs = 0;
let cachedNcertChapters: TextbookChapter[] = [];
let cachedNcertChaptersAt = 0;

export function isConfiguredDeveloperEmail(email: string): boolean {
  const raw = process.env.DEVELOPER_EMAILS?.trim();
  if (!raw) return false;
  const target = email.trim().toLowerCase();
  return raw
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .includes(target);
}

function extractErrorReason(err: unknown): string {
  if (err && typeof err === 'object') {
    const cause = (err as { cause?: { code?: string; message?: string } }).cause;
    if (cause?.code) return cause.code;
    const msg = (err as { message?: string }).message;
    if (msg) return msg;
  }
  return 'Network error';
}

function getSupabaseAdmin(): SupabaseClient | null {
  if (!isSupabaseServiceConfigured() || !shouldAttemptSupabase()) return null;
  const url = getSupabaseUrl()!;
  const key = getSupabaseServiceRoleKey()!;
  const cacheKey = `${url}|${key}`;
  if (!supabaseAdmin || supabaseAdminCacheKey !== cacheKey) {
    const timedFetch: typeof fetch = async (input, init) => {
      if (!shouldAttemptSupabase()) {
        throw new DOMException('Supabase unreachable', 'AbortError');
      }
      const timeoutSignal = AbortSignal.timeout(getSupabaseTimeoutMs());
      const signal = init?.signal
        ? AbortSignal.any([init.signal, timeoutSignal])
        : timeoutSignal;
      try {
        return await fetch(input, { ...init, signal });
      } catch (err) {
        const reason = extractErrorReason(err);
        markSupabaseOffline(reason, classifySupabaseError(reason));
        // Throwing AbortError stops supabase-js internal retry backoff immediately
        throw new DOMException(reason, 'AbortError');
      }
    };
    supabaseAdmin = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { fetch: timedFetch },
    });
    supabaseAdminCacheKey = cacheKey;
  }
  return supabaseAdmin;
}

function isNetworkOrMissingTableError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string; details?: string };
  const msg = `${e.message ?? ''} ${e.details ?? ''}`.toLowerCase();
  if (e.code === '42P01' || e.code === 'PGRST205') return true; // table missing
  if (
    msg.includes('fetch failed') ||
    msg.includes('econnreset') ||
    msg.includes('econnrefused') ||
    msg.includes('enotfound') ||
    msg.includes('timeout') ||
    msg.includes('aborted') ||
    msg.includes('network')
  ) {
    return true;
  }
  return false;
}

async function trySupabase<T>(fn: (sb: SupabaseClient) => Promise<T>): Promise<{ ok: true; data: T } | { ok: false }> {
  const sb = getSupabaseAdmin();
  if (!sb) return { ok: false };
  try {
    const data = await fn(sb);
    markSupabaseLive();
    return { ok: true, data };
  } catch (err) {
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') {
      markSupabaseLive();
      throw err;
    }
    const reason = extractErrorReason(err);
    const kind = classifySupabaseError(reason);
    if (
      shouldAttemptSupabase() &&
      (isNetworkOrMissingTableError(err) || kind === 'network-blocked' || kind === 'timeout')
    ) {
      markSupabaseOffline(reason, kind);
    }
    return { ok: false };
  }
}

function assertSbOk<T>(res: { data: T; error: { code?: string; message?: string } | null }): T {
  if (res.error) {
    if (res.error.code === '23505') throw new Error('EMAIL_EXISTS');
    if (isNetworkOrMissingTableError(res.error)) {
      throw new Error(res.error.message || 'Supabase unreachable');
    }
    throw new Error(res.error.message || 'Supabase query failed');
  }
  return res.data;
}

// ===================== ROW MAPPERS =====================

type StudentRow = {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  role?: string | null;
  standard: number;
  board: string;
  preferred_mode: string;
  preferred_model: string | null;
  completed_chapter_ids: string[] | null;
  quizzes_taken: number | null;
  quiz_score_sum: number | null;
  quiz_total_sum: number | null;
  questions_asked: number | null;
  streak_days: number | null;
  last_active_date: string | null;
  is_demo: boolean | null;
  created_at: string;
  updated_at: string;
};

function rowToUser(r: StudentRow): User {
  const resolvedRole: UserRole =
    r.role === 'developer' || isConfiguredDeveloperEmail(r.email) ? 'developer' : 'student';
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    passwordHash: r.password_hash,
    role: resolvedRole,
    standard: Number(r.standard) || 8,
    board: (r.board as BoardType) || 'CBSE / NCERT',
    preferredMode: (r.preferred_mode as AnswerMode) || 'explain',
    preferredModel: (r.preferred_model as ModelSelectionId) || 'auto',
    completedChapterIds: Array.isArray(r.completed_chapter_ids) ? r.completed_chapter_ids : [],
    quizzesTaken: Number(r.quizzes_taken) || 0,
    quizScoreSum: Number(r.quiz_score_sum) || 0,
    quizTotalSum: Number(r.quiz_total_sum) || 0,
    questionsAsked: Number(r.questions_asked) || 0,
    streakDays: Number(r.streak_days) || 1,
    lastActiveDate: r.last_active_date || todayDateString(),
    isDemo: Boolean(r.is_demo),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function userToRow(u: User): StudentRow {
  return {
    id: u.id,
    name: u.name,
    email: u.email.toLowerCase(),
    password_hash: u.passwordHash,
    role: u.role === 'developer' ? 'developer' : 'student',
    standard: u.standard,
    board: u.board,
    preferred_mode: u.preferredMode,
    preferred_model: u.preferredModel || 'auto',
    completed_chapter_ids: u.completedChapterIds,
    quizzes_taken: u.quizzesTaken,
    quiz_score_sum: u.quizScoreSum,
    quiz_total_sum: u.quizTotalSum,
    questions_asked: u.questionsAsked,
    streak_days: u.streakDays,
    last_active_date: u.lastActiveDate,
    is_demo: Boolean(u.isDemo),
    created_at: u.createdAt,
    updated_at: u.updatedAt,
  };
}

type ChapterRow = {
  id: string;
  uploaded_by: string;
  standard: number;
  subject_slug: string;
  chapter_number: number;
  title: string;
  book_title: string;
  summary: string;
  estimated_minutes: number;
  page_range: string;
  difficulty: string;
  tags: string[] | null;
  sections: TextbookChapter['sections'];
  source: string;
  source_kind: string | null;
  source_url: string | null;
  file_name: string | null;
  created_at: string;
};

function rowToChapter(r: ChapterRow): TextbookChapter {
  return {
    id: r.id,
    uploadedBy: r.uploaded_by,
    standard: Number(r.standard),
    subjectSlug: r.subject_slug as SubjectSlug,
    chapterNumber: Number(r.chapter_number) || 1,
    title: r.title,
    bookTitle: r.book_title,
    summary: r.summary || '',
    estimatedMinutes: Number(r.estimated_minutes) || 8,
    pageRange: r.page_range || 'p. 1',
    difficulty: (r.difficulty as TextbookChapter['difficulty']) || 'Core',
    tags: Array.isArray(r.tags) ? r.tags : [],
    sections: Array.isArray(r.sections) ? r.sections : [],
    source: 'uploaded',
    sourceKind: (r.source_kind as TextbookChapter['sourceKind']) || 'file',
    sourceUrl: r.source_url || undefined,
    fileName: r.file_name || undefined,
    createdAt: r.created_at,
  };
}

type ConvRow = {
  id: string;
  user_id: string;
  title: string;
  standard: number;
  subject_slug: string;
  chapter_id: string | null;
  chapter_title: string | null;
  include_other_standards: boolean;
  messages: Conversation['messages'];
  created_at: string;
  updated_at: string;
};

function rowToConv(r: ConvRow): Conversation {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    standard: Number(r.standard),
    subjectSlug: (r.subject_slug as SubjectSlug | 'all') || 'all',
    chapterId: r.chapter_id || undefined,
    chapterTitle: r.chapter_title || undefined,
    includeOtherStandards: Boolean(r.include_other_standards),
    messages: Array.isArray(r.messages) ? r.messages : [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

type NoteRow = {
  id: string;
  user_id: string;
  title: string;
  subject_slug: string;
  standard: number;
  chapter_id: string | null;
  chapter_title: string | null;
  mode: string;
  content: string;
  key_takeaways: string[] | null;
  flashcards: SavedNote['flashcards'] | null;
  citations: SavedNote['citations'] | null;
  created_at: string;
};

function rowToNote(r: NoteRow): SavedNote {
  return {
    id: r.id,
    userId: r.user_id,
    title: r.title,
    subjectSlug: (r.subject_slug as SubjectSlug | 'all') || 'all',
    standard: Number(r.standard),
    chapterId: r.chapter_id || undefined,
    chapterTitle: r.chapter_title || undefined,
    mode: (r.mode as AnswerMode) || 'explain',
    content: r.content,
    keyTakeaways: Array.isArray(r.key_takeaways) ? r.key_takeaways : [],
    flashcards: r.flashcards || undefined,
    citations: r.citations || undefined,
    createdAt: r.created_at,
  };
}

// ===================== SEED & LOCAL JSON STORE =====================

function hashSeedPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function createSeedDevUser(now = new Date().toISOString()): User {
  const password = process.env.DEVELOPER_DEFAULT_PASSWORD?.trim() || 'dev12345';
  return {
    id: 'demo-developer',
    name: 'Bookspark Developer',
    email: 'dev@bookspark.edu',
    passwordHash: hashSeedPassword(password),
    role: 'developer',
    standard: 10,
    board: 'CBSE / NCERT',
    preferredMode: 'explain',
    preferredModel: 'auto',
    createdAt: now,
    updatedAt: now,
    completedChapterIds: [],
    quizzesTaken: 0,
    quizScoreSum: 0,
    quizTotalSum: 0,
    questionsAsked: 0,
    streakDays: 1,
    lastActiveDate: todayDateString(),
    isDemo: true,
  };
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
    preferredMode: 'explain',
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
    users: [kabir, aarav, ananya, createSeedDevUser(now)],
    uploadedChapters: [],
    conversations: [],
    savedNotes: [sampleNote],
  };
}

async function ensureSupabaseSeeded(sb: SupabaseClient): Promise<void> {
  if (supabaseSeededCheckDone) return;
  const { count, error } = await sb
    .from('students')
    .select('id', { count: 'exact', head: true });
  if (error) throw new Error(error.message);
  if ((count ?? 0) === 0) {
    const seed = createSeedDatabase();
    assertSbOk(
      await sb.from('students').upsert(seed.users.map(userToRow), { onConflict: 'id' })
    );
    for (const n of seed.savedNotes) {
      await sb.from('student_notes').upsert(
        {
          id: n.id,
          user_id: n.userId,
          title: n.title,
          subject_slug: n.subjectSlug,
          standard: n.standard,
          chapter_id: n.chapterId ?? null,
          chapter_title: n.chapterTitle ?? null,
          mode: n.mode,
          content: n.content,
          key_takeaways: n.keyTakeaways,
          flashcards: n.flashcards ?? null,
          citations: n.citations ?? null,
          created_at: n.createdAt,
        },
        { onConflict: 'id' }
      );
    }
  }
  supabaseSeededCheckDone = true;
}

async function ensureDirs(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

async function readLocalDbUnsafe(): Promise<DatabaseSchema> {
  await ensureDirs();
  try {
    const stat = await fs.stat(DB_PATH);
    if (cachedLocalDb && stat.mtimeMs === cachedLocalDbMtimeMs) {
      return cachedLocalDb;
    }
    const raw = await fs.readFile(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!parsed || !Array.isArray(parsed.users)) throw new Error('Invalid DB file');
    // Normalize roles and ensure default developer console account exists without touching student records
    let dirty = false;
    for (const u of parsed.users) {
      if (!u.role) {
        u.role = isConfiguredDeveloperEmail(u.email) ? 'developer' : 'student';
        dirty = true;
      } else if (isConfiguredDeveloperEmail(u.email) && u.role !== 'developer') {
        u.role = 'developer';
        dirty = true;
      }
    }
    if (!parsed.users.some((u) => u.email.toLowerCase() === 'dev@bookspark.edu')) {
      parsed.users.push(createSeedDevUser());
      dirty = true;
    }
    cachedLocalDb = parsed;
    cachedLocalDbMtimeMs = stat.mtimeMs;
    if (dirty) {
      await writeLocalDbUnsafe(parsed);
    }
    return parsed;
  } catch {
    const seed = createSeedDatabase();
    await writeLocalDbUnsafe(seed);
    return seed;
  }
}

async function writeLocalDbUnsafe(db: DatabaseSchema): Promise<void> {
  await ensureDirs();
  const tmpPath = `${DB_PATH}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  await fs.writeFile(tmpPath, JSON.stringify(db, null, 2), 'utf-8');
  await fs.rename(tmpPath, DB_PATH);
  cachedLocalDb = db;
  try {
    const stat = await fs.stat(DB_PATH);
    cachedLocalDbMtimeMs = stat.mtimeMs;
  } catch {
    cachedLocalDbMtimeMs = Date.now();
  }
}

async function withDbWrite<T>(mutator: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
  const task = writeQueue.then(async () => {
    const db = await readLocalDbUnsafe();
    const result = await mutator(db);
    await writeLocalDbUnsafe(db);
    return result;
  });
  writeQueue = task.catch(() => undefined);
  return task;
}

async function withDbRead<T>(reader: (db: DatabaseSchema) => Promise<T> | T): Promise<T> {
  await writeQueue.catch(() => undefined);
  const db = await readLocalDbUnsafe();
  return reader(db);
}

function updateStreak(user: User): void {
  const today = todayDateString();
  if (user.lastActiveDate === today) return;
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  user.streakDays = user.lastActiveDate === yesterday ? user.streakDays + 1 : 1;
  user.lastActiveDate = today;
}

// ===================== DIAGNOSTICS =====================

export async function probeSupabaseConnection(force = false): Promise<{
  configured: boolean;
  live: boolean;
  projectRef?: string;
  error?: string;
  errorKind?: SupabaseErrorKind;
  hint?: string;
  lastCheckedAt?: string;
  nextRetryAt?: string;
}> {
  const configured = isSupabaseServiceConfigured();
  if (!configured) return { configured: false, live: false };
  if (force) resetSupabaseCircuit();

  const existing = getSupabaseConnectivity();
  const buildHint = (kind?: SupabaseErrorKind, err?: string): string | undefined => {
    if (kind === 'auth') {
      return 'Supabase rejected SUPABASE_SERVICE_ROLE_KEY. Copy the fresh service_role key from Project Settings → API.';
    }
    if (kind === 'schema') {
      return 'Required tables are missing. Apply supabase/migrations/001_init.sql and 002_ncert_vector_db.sql in the SQL Editor.';
    }
    if (kind === 'maintenance') {
      return 'Supabase returned HTTP 502/503/504 (temporary maintenance or paused project waking up). Auto-retrying shortly.';
    }
    if (kind === 'timeout') {
      return 'Connection timed out. A paused Supabase free-tier project may need waking in the dashboard, or increase SUPABASE_TIMEOUT_MS.';
    }
    if (kind === 'network-blocked') {
      return `TCP/TLS to Supabase was reset (${err || 'network error'}). In sandboxed previews, outbound HTTPS to *.supabase.co is blocked by the sandbox firewall. Run via "docker compose up --build" locally or deploy to Vercel to connect live.`;
    }
    return undefined;
  };

  if (!force && !shouldAttemptSupabase()) {
    return {
      configured: true,
      live: false,
      projectRef: existing.projectRef,
      error: existing.lastError,
      errorKind: existing.errorKind,
      hint: buildHint(existing.errorKind, existing.lastError),
      lastCheckedAt: existing.lastCheckedAt,
      nextRetryAt: existing.nextRetryAt,
    };
  }
  if (!force && existing.status === 'live') {
    return {
      configured: true,
      live: true,
      projectRef: existing.projectRef,
      lastCheckedAt: existing.lastCheckedAt,
    };
  }

  try {
    const baseUrl = getSupabaseUrl()!;
    const key = getSupabaseServiceRoleKey()!;
    const res = await fetch(`${baseUrl}/rest/v1/students?select=id&limit=1`, {
      method: 'GET',
      headers: { apikey: key, Authorization: `Bearer ${key}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(Math.max(8000, getSupabaseTimeoutMs())),
      cache: 'no-store',
    });
    if (res.ok) {
      markSupabaseLive();
      const updated = getSupabaseConnectivity();
      return {
        configured: true,
        live: true,
        projectRef: updated.projectRef,
        lastCheckedAt: updated.lastCheckedAt,
      };
    }
    let detail = '';
    try {
      const bodyText = await res.text();
      if (bodyText) {
        const parsed = JSON.parse(bodyText) as { message?: string; error?: string; code?: string };
        detail = parsed.message || parsed.error || parsed.code || '';
      }
    } catch {
      // ignore non-JSON body
    }
    const kind = classifySupabaseError(detail, res.status);
    const suffix = detail ? ` — ${detail.slice(0, 120)}` : '';
    const reason =
      res.status === 401 || res.status === 403
        ? `Invalid API key (HTTP ${res.status})${suffix}`
        : res.status === 404
          ? `Missing students table (HTTP 404)${suffix}`
          : res.status === 503 || res.status === 502 || res.status === 504
            ? `Supabase temporarily unavailable (HTTP ${res.status})${suffix}`
            : `HTTP ${res.status}${suffix}`;
    markSupabaseOffline(reason, kind);
    const updated = getSupabaseConnectivity();
    return {
      configured: true,
      live: false,
      projectRef: updated.projectRef,
      error: reason,
      errorKind: kind,
      hint: buildHint(kind, reason),
      lastCheckedAt: updated.lastCheckedAt,
      nextRetryAt: updated.nextRetryAt,
    };
  } catch (err) {
    const reason = extractErrorReason(err);
    const kind = classifySupabaseError(reason);
    markSupabaseOffline(reason, kind);
    const updated = getSupabaseConnectivity();
    return {
      configured: true,
      live: false,
      projectRef: updated.projectRef,
      error: reason,
      errorKind: kind,
      hint: buildHint(kind, reason),
      lastCheckedAt: updated.lastCheckedAt,
      nextRetryAt: updated.nextRetryAt,
    };
  }
}

// ===================== USERS =====================

export async function findUserByEmail(email: string): Promise<User | null> {
  const normalized = email.trim().toLowerCase();
  const sbRes = await trySupabase(async (sb) => {
    await ensureSupabaseSeeded(sb);
    const data = assertSbOk(
      await sb.from('students').select('*').ilike('email', normalized).maybeSingle()
    ) as StudentRow | null;
    return data ? rowToUser(data) : null;
  });
  if (sbRes.ok) return sbRes.data;
  return withDbRead((db) => db.users.find((u) => u.email.toLowerCase() === normalized) ?? null);
}

export async function findUserById(id: string): Promise<User | null> {
  const sbRes = await trySupabase(async (sb) => {
    await ensureSupabaseSeeded(sb);
    const data = assertSbOk(
      await sb.from('students').select('*').eq('id', id).maybeSingle()
    ) as StudentRow | null;
    return data ? rowToUser(data) : null;
  });
  if (sbRes.ok) return sbRes.data;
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
  const normalized = input.email.trim().toLowerCase();
  const now = new Date().toISOString();
  const user: User = {
    id: `usr_${crypto.randomUUID()}`,
    name: input.name.trim(),
    email: normalized,
    passwordHash: input.passwordHash,
    role: isConfiguredDeveloperEmail(normalized) ? 'developer' : 'student',
    standard: Math.max(1, Math.min(12, Math.round(input.standard))),
    board: input.board,
    preferredMode: input.preferredMode,
    preferredModel: 'auto',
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

  const sbRes = await trySupabase(async (sb) => {
    await ensureSupabaseSeeded(sb);
    const existing = assertSbOk(
      await sb.from('students').select('id').ilike('email', normalized).maybeSingle()
    );
    if (existing) throw new Error('EMAIL_EXISTS');
    const inserted = assertSbOk(
      await sb.from('students').insert(userToRow(user)).select('*').single()
    ) as StudentRow;
    return rowToUser(inserted);
  });
  if (sbRes.ok) return sbRes.data;

  return withDbWrite((db) => {
    if (db.users.some((u) => u.email.toLowerCase() === normalized)) {
      throw new Error('EMAIL_EXISTS');
    }
    db.users.push(user);
    return user;
  });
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
  const now = new Date().toISOString();
  const restoredEmail = (snapshot.email || `${snapshot.id}@bookspark.edu`).toLowerCase();
  const restored: User = {
    id: snapshot.id,
    name: snapshot.name || 'Student',
    email: restoredEmail,
    passwordHash: hashSeedPassword(crypto.randomBytes(24).toString('hex')),
    role: isConfiguredDeveloperEmail(restoredEmail) || snapshot.id === 'demo-developer' ? 'developer' : 'student',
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

  const sbRes = await trySupabase(async (sb) => {
    const existing = assertSbOk(
      await sb.from('students').select('*').eq('id', snapshot.id).maybeSingle()
    ) as StudentRow | null;
    if (existing) return rowToUser(existing);
    const upserted = assertSbOk(
      await sb.from('students').upsert(userToRow(restored), { onConflict: 'id' }).select('*').single()
    ) as StudentRow;
    return rowToUser(upserted);
  });
  if (sbRes.ok) return sbRes.data;

  return withDbWrite((db) => {
    const existing = db.users.find((u) => u.id === snapshot.id);
    if (existing) return existing;
    db.users.push(restored);
    return restored;
  });
}

export async function updateUserProfile(
  userId: string,
  patch: Partial<Pick<User, 'name' | 'standard' | 'board' | 'preferredMode' | 'preferredModel'>>
): Promise<User | null> {
  const sbRes = await trySupabase(async (sb) => {
    const existing = assertSbOk(
      await sb.from('students').select('*').eq('id', userId).maybeSingle()
    ) as StudentRow | null;
    if (!existing) return null;
    const user = rowToUser(existing);
    if (typeof patch.name === 'string' && patch.name.trim()) user.name = patch.name.trim();
    if (typeof patch.standard === 'number') {
      user.standard = Math.max(1, Math.min(12, Math.round(patch.standard)));
    }
    if (patch.board) user.board = patch.board;
    if (patch.preferredMode) user.preferredMode = patch.preferredMode;
    if (patch.preferredModel) user.preferredModel = patch.preferredModel;
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
    const updated = assertSbOk(
      await sb
        .from('students')
        .update({
          name: user.name,
          standard: user.standard,
          board: user.board,
          preferred_mode: user.preferredMode,
          preferred_model: user.preferredModel || 'auto',
          streak_days: user.streakDays,
          last_active_date: user.lastActiveDate,
          updated_at: user.updatedAt,
        })
        .eq('id', userId)
        .select('*')
        .single()
    ) as StudentRow;
    return rowToUser(updated);
  });
  if (sbRes.ok) return sbRes.data;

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
  const sbRes = await trySupabase(async (sb) => {
    const existing = assertSbOk(
      await sb.from('students').select('*').eq('id', userId).maybeSingle()
    ) as StudentRow | null;
    if (!existing) return null;
    const user = rowToUser(existing);
    const exists = user.completedChapterIds.includes(chapterId);
    user.completedChapterIds = exists
      ? user.completedChapterIds.filter((id) => id !== chapterId)
      : [...user.completedChapterIds, chapterId];
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
    const updated = assertSbOk(
      await sb
        .from('students')
        .update({
          completed_chapter_ids: user.completedChapterIds,
          streak_days: user.streakDays,
          last_active_date: user.lastActiveDate,
          updated_at: user.updatedAt,
        })
        .eq('id', userId)
        .select('*')
        .single()
    ) as StudentRow;
    return rowToUser(updated);
  });
  if (sbRes.ok) return sbRes.data;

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
  const sbRes = await trySupabase(async (sb) => {
    const existing = assertSbOk(
      await sb.from('students').select('*').eq('id', userId).maybeSingle()
    ) as StudentRow | null;
    if (!existing) return null;
    const user = rowToUser(existing);
    user.quizzesTaken += 1;
    user.quizScoreSum += Math.max(0, Math.min(total, score));
    user.quizTotalSum += Math.max(1, total);
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
    const updated = assertSbOk(
      await sb
        .from('students')
        .update({
          quizzes_taken: user.quizzesTaken,
          quiz_score_sum: user.quizScoreSum,
          quiz_total_sum: user.quizTotalSum,
          streak_days: user.streakDays,
          last_active_date: user.lastActiveDate,
          updated_at: user.updatedAt,
        })
        .eq('id', userId)
        .select('*')
        .single()
    ) as StudentRow;
    return rowToUser(updated);
  });
  if (sbRes.ok) return sbRes.data;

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
  const sbRes = await trySupabase(async (sb) => {
    const existing = assertSbOk(
      await sb.from('students').select('*').eq('id', userId).maybeSingle()
    ) as StudentRow | null;
    if (!existing) return;
    const user = rowToUser(existing);
    user.questionsAsked += 1;
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
    assertSbOk(
      await sb
        .from('students')
        .update({
          questions_asked: user.questionsAsked,
          streak_days: user.streakDays,
          last_active_date: user.lastActiveDate,
          updated_at: user.updatedAt,
        })
        .eq('id', userId)
    );
  });
  if (sbRes.ok) return;

  await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return;
    user.questionsAsked += 1;
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
  });
}

// ===================== CHAPTERS =====================

type NcertChapterRow = {
  id: string;
  book_code: string;
  standard: number;
  subject_slug: string;
  chapter_number: number;
  title: string;
  book_title: string;
  summary: string;
  estimated_minutes: number;
  page_range: string;
  difficulty: string;
  tags: string[] | null;
  sections: TextbookChapter['sections'];
  source_url: string | null;
  file_name: string | null;
  created_at: string;
};

function rowToNcertChapter(r: NcertChapterRow): TextbookChapter {
  return {
    id: r.id,
    bookCode: r.book_code,
    standard: Number(r.standard),
    subjectSlug: r.subject_slug as SubjectSlug,
    chapterNumber: Number(r.chapter_number) || 1,
    title: r.title,
    bookTitle: r.book_title,
    summary: r.summary || '',
    estimatedMinutes: Number(r.estimated_minutes) || 12,
    pageRange: r.page_range || 'p. 1',
    difficulty: (r.difficulty as TextbookChapter['difficulty']) || 'Core',
    tags: Array.isArray(r.tags) ? r.tags : [],
    sections: Array.isArray(r.sections) ? r.sections : [],
    source: 'ncert',
    sourceKind: 'ncert',
    sourceUrl: r.source_url || undefined,
    fileName: r.file_name || undefined,
    createdAt: r.created_at,
  };
}

async function getIngestedNcertChapters(sb: SupabaseClient): Promise<TextbookChapter[]> {
  const now = Date.now();
  if (cachedNcertChaptersAt > 0 && now - cachedNcertChaptersAt < 60_000) {
    return cachedNcertChapters;
  }
  try {
    const res = await sb
      .from('ncert_chapters')
      .select('*')
      .order('standard', { ascending: true })
      .order('book_code', { ascending: true })
      .order('chapter_number', { ascending: true })
      .limit(2000);
    if (!res.error && Array.isArray(res.data)) {
      cachedNcertChapters = (res.data as NcertChapterRow[]).map(rowToNcertChapter);
      cachedNcertChaptersAt = now;
      return cachedNcertChapters;
    }
  } catch {
    // Non-fatal: table may be empty or not migrated yet
  }
  return cachedNcertChapters;
}

export function invalidateNcertChaptersCache(): void {
  cachedNcertChaptersAt = 0;
}

export async function getAllChaptersForUser(userId: string): Promise<TextbookChapter[]> {
  const sbRes = await trySupabase(async (sb) => {
    const [uploadedRes, ncert] = await Promise.all([
      sb
        .from('student_chapters')
        .select('*')
        .eq('uploaded_by', userId)
        .order('created_at', { ascending: false }),
      getIngestedNcertChapters(sb),
    ]);
    const rows = assertSbOk(uploadedRes) as ChapterRow[];
    return [...CURATED_CHAPTERS, ...ncert, ...rows.map(rowToChapter)];
  });
  if (sbRes.ok) return sbRes.data;

  return withDbRead((db) => {
    const mine = db.uploadedChapters.filter((c) => c.uploadedBy === userId);
    return [...CURATED_CHAPTERS, ...mine];
  });
}

export async function getChapterById(
  userId: string,
  chapterId: string
): Promise<TextbookChapter | null> {
  const curated = CURATED_CHAPTERS.find((c) => c.id === chapterId);
  if (curated) return curated;
  const all = await getAllChaptersForUser(userId);
  return all.find((c) => c.id === chapterId) ?? null;
}

export async function addUploadedChapter(chapter: TextbookChapter): Promise<TextbookChapter> {
  const sbRes = await trySupabase(async (sb) => {
    const inserted = assertSbOk(
      await sb
        .from('student_chapters')
        .insert({
          id: chapter.id,
          uploaded_by: chapter.uploadedBy,
          standard: chapter.standard,
          subject_slug: chapter.subjectSlug,
          chapter_number: chapter.chapterNumber,
          title: chapter.title,
          book_title: chapter.bookTitle,
          summary: chapter.summary,
          estimated_minutes: chapter.estimatedMinutes,
          page_range: chapter.pageRange,
          difficulty: chapter.difficulty,
          tags: chapter.tags,
          sections: chapter.sections,
          source: 'uploaded',
          source_kind: chapter.sourceKind || 'file',
          source_url: chapter.sourceUrl ?? null,
          file_name: chapter.fileName ?? null,
          created_at: chapter.createdAt,
        })
        .select('*')
        .single()
    ) as ChapterRow;
    return rowToChapter(inserted);
  });
  if (sbRes.ok) return sbRes.data;

  return withDbWrite((db) => {
    db.uploadedChapters.unshift(chapter);
    return chapter;
  });
}

export async function deleteUploadedChapter(userId: string, chapterId: string): Promise<boolean> {
  const sbRes = await trySupabase(async (sb) => {
    const deleted = assertSbOk(
      await sb
        .from('student_chapters')
        .delete()
        .eq('id', chapterId)
        .eq('uploaded_by', userId)
        .select('id')
    ) as Array<{ id: string }>;
    return deleted.length > 0;
  });
  if (sbRes.ok) return sbRes.data;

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
  const sbRes = await trySupabase(async (sb) => {
    const rows = assertSbOk(
      await sb
        .from('student_conversations')
        .select('*')
        .eq('user_id', userId)
        .order('updated_at', { ascending: false })
    ) as ConvRow[];
    return rows.map(rowToConv);
  });
  if (sbRes.ok) return sbRes.data;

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
  const sbRes = await trySupabase(async (sb) => {
    const row = assertSbOk(
      await sb
        .from('student_conversations')
        .select('*')
        .eq('id', conversationId)
        .eq('user_id', userId)
        .maybeSingle()
    ) as ConvRow | null;
    return row ? rowToConv(row) : null;
  });
  if (sbRes.ok) return sbRes.data;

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

  const sbRes = await trySupabase(async (sb) => {
    const inserted = assertSbOk(
      await sb
        .from('student_conversations')
        .insert({
          id: conv.id,
          user_id: conv.userId,
          title: conv.title,
          standard: conv.standard,
          subject_slug: conv.subjectSlug,
          chapter_id: conv.chapterId ?? null,
          chapter_title: conv.chapterTitle ?? null,
          include_other_standards: conv.includeOtherStandards,
          messages: conv.messages,
          created_at: conv.createdAt,
          updated_at: conv.updatedAt,
        })
        .select('*')
        .single()
    ) as ConvRow;
    return rowToConv(inserted);
  });
  if (sbRes.ok) return sbRes.data;

  return withDbWrite((db) => {
    db.conversations.unshift(conv);
    return conv;
  });
}

export async function saveConversation(conversation: Conversation): Promise<Conversation> {
  conversation.updatedAt = new Date().toISOString();
  const sbRes = await trySupabase(async (sb) => {
    const upserted = assertSbOk(
      await sb
        .from('student_conversations')
        .upsert(
          {
            id: conversation.id,
            user_id: conversation.userId,
            title: conversation.title,
            standard: conversation.standard,
            subject_slug: conversation.subjectSlug,
            chapter_id: conversation.chapterId ?? null,
            chapter_title: conversation.chapterTitle ?? null,
            include_other_standards: conversation.includeOtherStandards,
            messages: conversation.messages,
            created_at: conversation.createdAt,
            updated_at: conversation.updatedAt,
          },
          { onConflict: 'id' }
        )
        .select('*')
        .single()
    ) as ConvRow;
    return rowToConv(upserted);
  });
  if (sbRes.ok) return sbRes.data;

  return withDbWrite((db) => {
    const idx = db.conversations.findIndex(
      (c) => c.id === conversation.id && c.userId === conversation.userId
    );
    if (idx >= 0) db.conversations[idx] = conversation;
    else db.conversations.unshift(conversation);
    return conversation;
  });
}

export async function deleteConversation(userId: string, conversationId: string): Promise<boolean> {
  const sbRes = await trySupabase(async (sb) => {
    const deleted = assertSbOk(
      await sb
        .from('student_conversations')
        .delete()
        .eq('id', conversationId)
        .eq('user_id', userId)
        .select('id')
    ) as Array<{ id: string }>;
    return deleted.length > 0;
  });
  if (sbRes.ok) return sbRes.data;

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
  const sbRes = await trySupabase(async (sb) => {
    const rows = assertSbOk(
      await sb
        .from('student_notes')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
    ) as NoteRow[];
    return rows.map(rowToNote);
  });
  if (sbRes.ok) return sbRes.data;

  return withDbRead((db) =>
    db.savedNotes
      .filter((n) => n.userId === userId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
  );
}

export async function createSavedNote(
  note: Omit<SavedNote, 'id' | 'createdAt'>
): Promise<SavedNote> {
  const created: SavedNote = {
    ...note,
    id: `note_${crypto.randomUUID()}`,
    createdAt: new Date().toISOString(),
  };

  const sbRes = await trySupabase(async (sb) => {
    const inserted = assertSbOk(
      await sb
        .from('student_notes')
        .insert({
          id: created.id,
          user_id: created.userId,
          title: created.title,
          subject_slug: created.subjectSlug,
          standard: created.standard,
          chapter_id: created.chapterId ?? null,
          chapter_title: created.chapterTitle ?? null,
          mode: created.mode,
          content: created.content,
          key_takeaways: created.keyTakeaways,
          flashcards: created.flashcards ?? null,
          citations: created.citations ?? null,
          created_at: created.createdAt,
        })
        .select('*')
        .single()
    ) as NoteRow;
    return rowToNote(inserted);
  });
  if (sbRes.ok) return sbRes.data;

  return withDbWrite((db) => {
    db.savedNotes.unshift(created);
    return created;
  });
}

export async function deleteSavedNote(userId: string, noteId: string): Promise<boolean> {
  const sbRes = await trySupabase(async (sb) => {
    const deleted = assertSbOk(
      await sb
        .from('student_notes')
        .delete()
        .eq('id', noteId)
        .eq('user_id', userId)
        .select('id')
    ) as Array<{ id: string }>;
    return deleted.length > 0;
  });
  if (sbRes.ok) return sbRes.data;

  return withDbWrite((db) => {
    const before = db.savedNotes.length;
    db.savedNotes = db.savedNotes.filter((n) => !(n.id === noteId && n.userId === userId));
    return db.savedNotes.length < before;
  });
}

// ===================== AGGREGATE COUNTS =====================

export async function getTotalStudentCount(): Promise<number> {
  const sbRes = await trySupabase(async (sb) => {
    const { count, error } = await sb
      .from('students')
      .select('id', { count: 'exact', head: true });
    if (error) throw new Error(error.message);
    return count ?? 0;
  });
  if (sbRes.ok) return sbRes.data;
  return withDbRead((db) => db.users.length);
}

// ===================== DEVELOPER ADMIN HELPERS =====================

export async function listAllUsersForDev(): Promise<Omit<User, 'passwordHash'>[]> {
  const sbRes = await trySupabase(async (sb) => {
    const rows = assertSbOk(
      await sb.from('students').select('*').order('created_at', { ascending: false })
    ) as StudentRow[];
    return rows.map((r) => {
      const u = rowToUser(r);
      const { passwordHash: _pw, ...safe } = u;
      void _pw;
      return safe;
    });
  });
  if (sbRes.ok) return sbRes.data;
  return withDbRead((db) =>
    db.users.map((u) => {
      const { passwordHash: _pw, ...safe } = u;
      void _pw;
      return safe;
    })
  );
}

export async function updateUserRole(userId: string, role: UserRole): Promise<boolean> {
  const now = new Date().toISOString();
  const sbRes = await trySupabase(async (sb) => {
    const updated = assertSbOk(
      await sb
        .from('students')
        .update({ role, updated_at: now })
        .eq('id', userId)
        .select('id')
    ) as Array<{ id: string }>;
    return updated.length > 0;
  });
  if (sbRes.ok) return sbRes.data;
  return withDbWrite((db) => {
    const u = db.users.find((x) => x.id === userId);
    if (!u) return false;
    u.role = role;
    u.updatedAt = now;
    return true;
  });
}

export async function getDevDbCounts(): Promise<{
  students: number;
  developers: number;
  curatedChapters: number;
  ncertBooks: number;
  ncertChapters: number;
  studentChapters: number;
  conversations: number;
  notes: number;
  textbookChunks: number;
}> {
  const sbRes = await trySupabase(async (sb) => {
    const countOf = async (table: string, filter?: [string, string]) => {
      let q = sb.from(table).select('*', { count: 'exact', head: true });
      if (filter) q = q.eq(filter[0], filter[1]);
      const { count, error } = await q;
      if (error) throw error;
      return count ?? 0;
    };
    const [
      students,
      developers,
      curatedChapters,
      ncertBooks,
      ncertChapters,
      studentChapters,
      conversations,
      notes,
      textbookChunks,
    ] = await Promise.all([
      countOf('students'),
      countOf('students', ['role', 'developer']),
      countOf('curated_chapters'),
      countOf('ncert_books'),
      countOf('ncert_chapters'),
      countOf('student_chapters'),
      countOf('student_conversations'),
      countOf('student_notes'),
      countOf('textbook_chunks'),
    ]);
    return {
      students,
      developers,
      curatedChapters,
      ncertBooks,
      ncertChapters,
      studentChapters,
      conversations,
      notes,
      textbookChunks,
    };
  });
  if (sbRes.ok) return sbRes.data;

  return withDbRead((db) => ({
    students: db.users.length,
    developers: db.users.filter((u) => u.role === 'developer').length,
    curatedChapters: CURATED_CHAPTERS.length,
    ncertBooks: 0,
    ncertChapters: 0,
    studentChapters: db.uploadedChapters.length,
    conversations: db.conversations.length,
    notes: db.savedNotes.length,
    textbookChunks: 0,
  }));
}
