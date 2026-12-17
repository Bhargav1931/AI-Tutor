import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Pool } from 'pg';
import { CURATED_CHAPTERS } from '@/data/textbooks';
import { NCERT_CATALOG } from '@/data/ncert-catalog';
import {
  getAllNcertChapters,
  getNcertChapterByCuratedId,
  getNcertChapterById,
  NCERT_TOTAL_CHAPTERS,
  ncertEntryToTextbookChapter,
} from '@/data/ncert-chapters';
import { getDatabaseConfig, withPg } from './db';
import { isVercelRuntime } from './env';
import { buildDefaultYouTubeQuery, getCuratedVideosForChapter } from './videos';
import type {
  AnswerMode,
  BoardType,
  ChapterStudyPack,
  Conversation,
  DatabaseSchema,
  ModelSelectionId,
  SavedNote,
  SubjectSlug,
  TextbookChapter,
  User,
  UserRole,
  YouTubeVideoItem,
} from '@/types';

const DATA_DIR = isVercelRuntime()
  ? '/tmp/bookspark-data'
  : path.join(process.cwd(), '.data');
const LOCAL_DB_PATH = path.join(DATA_DIR, 'aitutor.json');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

let writeQueue: Promise<unknown> = Promise.resolve();
let cachedLocalDb: DatabaseSchema | null = null;
let cachedLocalDbMtimeMs = 0;
let cachedNcertChapters: TextbookChapter[] = [];
let cachedNcertChaptersAt = 0;
let seededPoolKey = '';
let seedingPromise: Promise<void> | null = null;

function todayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function toIso(val: unknown, fallback = new Date().toISOString()): string {
  if (val instanceof Date) return val.toISOString();
  if (typeof val === 'string' && val) return val;
  return fallback;
}

function updateStreak(user: User): void {
  const today = todayDateString();
  if (user.lastActiveDate === today) return;
  const prev = new Date(`${user.lastActiveDate}T00:00:00Z`).getTime();
  const curr = new Date(`${today}T00:00:00Z`).getTime();
  const diffDays = Number.isFinite(prev) ? Math.round((curr - prev) / 86_400_000) : 0;
  user.streakDays = diffDays === 1 ? user.streakDays + 1 : 1;
  user.lastActiveDate = today;
}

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
  created_at: Date | string;
  updated_at: Date | string;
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
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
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
  source_kind: string;
  source_url: string | null;
  file_name: string | null;
  created_at: Date | string;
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
    createdAt: toIso(r.created_at),
  };
}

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
  created_at: Date | string;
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
    createdAt: toIso(r.created_at),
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
  created_at: Date | string;
  updated_at: Date | string;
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
    createdAt: toIso(r.created_at),
    updatedAt: toIso(r.updated_at),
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
  created_at: Date | string;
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
    createdAt: toIso(r.created_at),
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

async function upsertUserRow(pool: Pool, u: User, doNothingOnConflict = false): Promise<void> {
  const conflict = doNothingOnConflict
    ? 'ON CONFLICT (id) DO NOTHING'
    : `ON CONFLICT (id) DO UPDATE SET
        name = EXCLUDED.name,
        email = EXCLUDED.email,
        role = EXCLUDED.role,
        standard = EXCLUDED.standard,
        board = EXCLUDED.board,
        preferred_mode = EXCLUDED.preferred_mode,
        preferred_model = EXCLUDED.preferred_model,
        completed_chapter_ids = EXCLUDED.completed_chapter_ids,
        quizzes_taken = EXCLUDED.quizzes_taken,
        quiz_score_sum = EXCLUDED.quiz_score_sum,
        quiz_total_sum = EXCLUDED.quiz_total_sum,
        questions_asked = EXCLUDED.questions_asked,
        streak_days = EXCLUDED.streak_days,
        last_active_date = EXCLUDED.last_active_date,
        updated_at = EXCLUDED.updated_at`;
  await pool.query(
    `INSERT INTO public.students (
      id, name, email, password_hash, role, standard, board,
      preferred_mode, preferred_model, completed_chapter_ids,
      quizzes_taken, quiz_score_sum, quiz_total_sum, questions_asked,
      streak_days, last_active_date, is_demo, created_at, updated_at
    ) VALUES (
      $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19
    ) ${conflict}`,
    [
      u.id,
      u.name,
      u.email.toLowerCase(),
      u.passwordHash,
      u.role === 'developer' ? 'developer' : 'student',
      u.standard,
      u.board,
      u.preferredMode,
      u.preferredModel || 'auto',
      u.completedChapterIds,
      u.quizzesTaken,
      u.quizScoreSum,
      u.quizTotalSum,
      u.questionsAsked,
      u.streakDays,
      u.lastActiveDate,
      Boolean(u.isDemo),
      u.createdAt,
      u.updatedAt,
    ]
  );
}

async function ensurePgSeeded(pool: Pool, force = false): Promise<void> {
  const key = getDatabaseConfig()?.connectionString || '';
  if (!key) return;
  if (!force && seededPoolKey === key) return;
  if (seedingPromise) return seedingPromise;

  seedingPromise = (async () => {
    const [{ rows: sRows }, { rows: cRows }, { rows: bRows }, { rows: ncRows }] = await Promise.all([
      pool.query<{ count: string }>('SELECT count(*)::text AS count FROM public.students'),
      pool.query<{ count: string }>('SELECT count(*)::text AS count FROM public.curated_chapters'),
      pool.query<{ count: string; total_ch: string }>(
        'SELECT count(*)::text AS count, COALESCE(SUM(chapter_count), 0)::text AS total_ch FROM public.ncert_books'
      ),
      pool.query<{ count: string; missing_yt: string }>(
        'SELECT count(*)::text AS count, count(*) FILTER (WHERE youtube_query IS NULL)::text AS missing_yt FROM public.ncert_chapters'
      ),
    ]);

    const studentCount = Number(sRows[0]?.count || 0);
    if (studentCount === 0) {
      const seed = createSeedDatabase();
      for (const u of seed.users) {
        await upsertUserRow(pool, u, true).catch(() => {});
      }
      for (const n of seed.savedNotes) {
        await pool
          .query(
            `INSERT INTO public.student_notes (
              id, user_id, title, subject_slug, standard, chapter_id, chapter_title,
              mode, content, key_takeaways, flashcards, citations, created_at
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13)
            ON CONFLICT (id) DO NOTHING`,
            [
              n.id,
              n.userId,
              n.title,
              n.subjectSlug,
              n.standard,
              n.chapterId ?? null,
              n.chapterTitle ?? null,
              n.mode,
              n.content,
              n.keyTakeaways,
              n.flashcards ? JSON.stringify(n.flashcards) : null,
              n.citations ? JSON.stringify(n.citations) : null,
              n.createdAt,
            ]
          )
          .catch(() => {});
      }
    } else {
      // Ensure default developer account exists if no developer row is present yet
      const devCheck = await pool.query<{ count: string }>(
        `SELECT count(*)::text AS count FROM public.students WHERE role = 'developer'`
      );
      if (Number(devCheck.rows[0]?.count || 0) === 0) {
        await upsertUserRow(pool, createSeedDevUser(), true).catch(() => {});
      }
    }

    if (Number(cRows[0]?.count || 0) === 0 && CURATED_CHAPTERS.length > 0) {
      for (const ch of CURATED_CHAPTERS) {
        await pool.query(
          `INSERT INTO public.curated_chapters (
            id, standard, subject_slug, chapter_number, title, book_title,
            summary, page_range, estimated_minutes, chunk_count, tags
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
          ON CONFLICT (id) DO NOTHING`,
          [
            ch.id,
            ch.standard,
            ch.subjectSlug,
            ch.chapterNumber,
            ch.title,
            ch.bookTitle,
            ch.summary,
            ch.pageRange,
            ch.estimatedMinutes,
            ch.sections.length,
            ch.tags,
          ]
        );
      }
    }

    const bookCount = Number(bRows[0]?.count || 0);
    const bookChapterSum = Number(bRows[0]?.total_ch || 0);
    const ncertChapterCount = Number(ncRows[0]?.count || 0);
    const missingYtCount = Number(ncRows[0]?.missing_yt || 0);

    if (
      NCERT_CATALOG.length > 0 &&
      (force || bookCount !== NCERT_CATALOG.length || bookChapterSum !== NCERT_TOTAL_CHAPTERS)
    ) {
      const payload = JSON.stringify(
        NCERT_CATALOG.map((b) => ({
          code: b.code,
          standard: b.standard,
          subject_slug: b.subjectSlug,
          ncert_subject: b.ncertSubject,
          title: b.title,
          medium: b.medium,
          edition: b.edition,
          stream: b.stream ?? null,
          part: b.part ?? null,
          chapter_count: b.chapterCount,
          textbook_url: b.textbookUrl,
          zip_url: b.zipUrl,
        }))
      );
      await pool.query(
        `INSERT INTO public.ncert_books (
          code, standard, subject_slug, ncert_subject, title, medium, edition,
          stream, part, chapter_count, textbook_url, zip_url
        )
        SELECT
          (x->>'code'),
          (x->>'standard')::smallint,
          (x->>'subject_slug'),
          (x->>'ncert_subject'),
          (x->>'title'),
          (x->>'medium'),
          (x->>'edition'),
          NULLIF(x->>'stream', ''),
          CASE WHEN x->>'part' ~ '^[0-9]+$' THEN (x->>'part')::smallint ELSE NULL END,
          COALESCE((x->>'chapter_count')::integer, 0),
          (x->>'textbook_url'),
          (x->>'zip_url')
        FROM jsonb_array_elements($1::jsonb) AS x
        ON CONFLICT (code) DO UPDATE SET
          standard = EXCLUDED.standard,
          subject_slug = EXCLUDED.subject_slug,
          ncert_subject = EXCLUDED.ncert_subject,
          title = EXCLUDED.title,
          medium = EXCLUDED.medium,
          edition = EXCLUDED.edition,
          stream = EXCLUDED.stream,
          part = EXCLUDED.part,
          chapter_count = EXCLUDED.chapter_count,
          textbook_url = EXCLUDED.textbook_url,
          zip_url = EXCLUDED.zip_url,
          updated_at = now()`,
        [payload]
      );
    }

    if (
      NCERT_TOTAL_CHAPTERS > 0 &&
      (force ||
        ncertChapterCount !== NCERT_TOTAL_CHAPTERS ||
        bookChapterSum !== NCERT_TOTAL_CHAPTERS ||
        missingYtCount > 0)
    ) {
      const allEntries = getAllNcertChapters();
      const chPayload = JSON.stringify(
        allEntries.map((entry) => {
          const shell = ncertEntryToTextbookChapter(entry);
          const ytVideos = getCuratedVideosForChapter(entry, 3);
          return {
            id: entry.dbId,
            book_code: entry.bookCode,
            standard: entry.standard,
            subject_slug: entry.subjectSlug,
            chapter_number: entry.chapterNumber,
            file_index: entry.fileIndex,
            title: entry.title,
            book_title: entry.bookTitle,
            unit: entry.unit ?? null,
            label_kind: entry.labelKind,
            is_titled: entry.isTitled,
            summary: shell.summary,
            estimated_minutes: shell.estimatedMinutes,
            page_range: shell.pageRange,
            difficulty: shell.difficulty,
            tags: shell.tags,
            source_url: entry.pdfUrl,
            portal_url: entry.portalUrl,
            file_name: shell.fileName ?? null,
            curated_chapter_id: entry.curatedChapterId ?? null,
            youtube_query: buildDefaultYouTubeQuery(entry),
            youtube_videos: ytVideos,
          };
        })
      );
      // Upsert public TOC metadata + YouTube queries/curated videos for all 1,196 NCERT chapters
      // while strictly preserving already-ingested `sections`, cached `study_pack`, and pinned/cached videos.
      await pool.query(
        `INSERT INTO public.ncert_chapters (
          id, book_code, standard, subject_slug, chapter_number, file_index,
          title, book_title, unit, label_kind, is_titled, summary,
          estimated_minutes, page_range, difficulty, tags, sections,
          source_url, portal_url, file_name, curated_chapter_id, content_status,
          youtube_query, youtube_videos
        )
        SELECT
          (x->>'id'),
          (x->>'book_code'),
          (x->>'standard')::smallint,
          (x->>'subject_slug'),
          COALESCE((x->>'chapter_number')::integer, 1),
          CASE WHEN x->>'file_index' ~ '^[0-9]+$' THEN (x->>'file_index')::integer ELSE NULL END,
          (x->>'title'),
          (x->>'book_title'),
          NULLIF(x->>'unit', ''),
          COALESCE(NULLIF(x->>'label_kind', ''), 'Ch.'),
          COALESCE((x->>'is_titled')::boolean, false),
          COALESCE(x->>'summary', ''),
          COALESCE((x->>'estimated_minutes')::integer, 14),
          COALESCE(NULLIF(x->>'page_range', ''), 'Official PDF'),
          COALESCE(NULLIF(x->>'difficulty', ''), 'Core'),
          COALESCE(ARRAY(SELECT jsonb_array_elements_text(x->'tags')), '{}'::text[]),
          '[]'::jsonb,
          NULLIF(x->>'source_url', ''),
          NULLIF(x->>'portal_url', ''),
          NULLIF(x->>'file_name', ''),
          NULLIF(x->>'curated_chapter_id', ''),
          'catalog_only',
          NULLIF(x->>'youtube_query', ''),
          COALESCE(x->'youtube_videos', '[]'::jsonb)
        FROM jsonb_array_elements($1::jsonb) AS x
        ON CONFLICT (id) DO UPDATE SET
          book_code = EXCLUDED.book_code,
          standard = EXCLUDED.standard,
          subject_slug = EXCLUDED.subject_slug,
          chapter_number = EXCLUDED.chapter_number,
          file_index = EXCLUDED.file_index,
          title = CASE WHEN EXCLUDED.is_titled THEN EXCLUDED.title ELSE public.ncert_chapters.title END,
          book_title = EXCLUDED.book_title,
          unit = EXCLUDED.unit,
          label_kind = EXCLUDED.label_kind,
          is_titled = EXCLUDED.is_titled,
          summary = CASE
            WHEN jsonb_array_length(public.ncert_chapters.sections) > 0 THEN public.ncert_chapters.summary
            ELSE EXCLUDED.summary
          END,
          tags = CASE
            WHEN jsonb_array_length(public.ncert_chapters.sections) > 0 THEN public.ncert_chapters.tags
            ELSE EXCLUDED.tags
          END,
          source_url = EXCLUDED.source_url,
          portal_url = EXCLUDED.portal_url,
          file_name = EXCLUDED.file_name,
          curated_chapter_id = EXCLUDED.curated_chapter_id,
          content_status = CASE
            WHEN jsonb_array_length(public.ncert_chapters.sections) > 0 THEN 'indexed'
            ELSE 'catalog_only'
          END,
          youtube_query = COALESCE(public.ncert_chapters.youtube_query, EXCLUDED.youtube_query),
          youtube_videos = CASE
            WHEN jsonb_array_length(COALESCE(public.ncert_chapters.youtube_videos, '[]'::jsonb)) > 0
              THEN public.ncert_chapters.youtube_videos
            ELSE EXCLUDED.youtube_videos
          END,
          updated_at = now()`,
        [chPayload]
      );
      cachedNcertChaptersAt = 0;
    }

    seededPoolKey = key;
  })().finally(() => {
    seedingPromise = null;
  });

  return seedingPromise;
}

export async function ensureCatalogSeeded(): Promise<void> {
  await withPg(async (pool) => {
    await ensurePgSeeded(pool);
    return true;
  });
}

export async function runAutoSetupSeed(): Promise<{ ok: boolean; error?: string }> {
  const res = await withPg(
    async (pool) => {
      await ensurePgSeeded(pool, true);
      return true;
    },
    { force: true }
  );
  return res.ok ? { ok: true } : { ok: false, error: res.error };
}

async function ensureLocalDirs(): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.mkdir(UPLOADS_DIR, { recursive: true });
}

async function readLocalDb(): Promise<DatabaseSchema> {
  await ensureLocalDirs();
  try {
    const stat = await fs.stat(LOCAL_DB_PATH);
    if (cachedLocalDb && stat.mtimeMs === cachedLocalDbMtimeMs) {
      return cachedLocalDb;
    }
    const raw = await fs.readFile(LOCAL_DB_PATH, 'utf8');
    const parsed = JSON.parse(raw) as DatabaseSchema;
    if (!Array.isArray(parsed.users)) throw new Error('Invalid local DB');
    // Ensure demo developer exists in existing local files
    if (!parsed.users.some((u) => u.email.toLowerCase() === 'dev@bookspark.edu' || u.role === 'developer')) {
      parsed.users.push(createSeedDevUser());
    }
    cachedLocalDb = parsed;
    cachedLocalDbMtimeMs = stat.mtimeMs;
    return parsed;
  } catch {
    const seed = createSeedDatabase();
    await writeLocalDb(seed);
    return seed;
  }
}

async function writeLocalDb(db: DatabaseSchema): Promise<void> {
  await ensureLocalDirs();
  const tmp = `${LOCAL_DB_PATH}.${crypto.randomUUID()}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), 'utf8');
  await fs.rename(tmp, LOCAL_DB_PATH);
  try {
    const stat = await fs.stat(LOCAL_DB_PATH);
    cachedLocalDb = db;
    cachedLocalDbMtimeMs = stat.mtimeMs;
  } catch {
    cachedLocalDb = db;
  }
}

async function withDbRead<T>(fn: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const db = await readLocalDb();
  return fn(db);
}

async function withDbWrite<T>(fn: (db: DatabaseSchema) => T | Promise<T>): Promise<T> {
  const task = writeQueue.then(async () => {
    const db = await readLocalDb();
    const result = await fn(db);
    await writeLocalDb(db);
    return result;
  });
  writeQueue = task.catch(() => {});
  return task;
}

// ===================== USERS =====================

export async function findUserByEmail(email: string): Promise<User | null> {
  const normalized = email.trim().toLowerCase();
  const pgRes = await withPg(async (pool) => {
    await ensurePgSeeded(pool);
    const { rows } = await pool.query<StudentRow>(
      'SELECT * FROM public.students WHERE lower(email) = $1 LIMIT 1',
      [normalized]
    );
    return rows[0] ? rowToUser(rows[0]) : null;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbRead((db) => db.users.find((u) => u.email.toLowerCase() === normalized) ?? null);
}

export async function findUserById(id: string): Promise<User | null> {
  const pgRes = await withPg(async (pool) => {
    await ensurePgSeeded(pool);
    const { rows } = await pool.query<StudentRow>(
      'SELECT * FROM public.students WHERE id = $1 LIMIT 1',
      [id]
    );
    return rows[0] ? rowToUser(rows[0]) : null;
  });
  if (pgRes.ok) return pgRes.data;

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

  const pgRes = await withPg(async (pool) => {
    await ensurePgSeeded(pool);
    const exists = await pool.query('SELECT id FROM public.students WHERE lower(email) = $1 LIMIT 1', [
      normalized,
    ]);
    if (exists.rowCount && exists.rowCount > 0) throw new Error('EMAIL_EXISTS');
    await upsertUserRow(pool, user, false);
    return user;
  });
  if (pgRes.ok) return pgRes.data;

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
    role:
      isConfiguredDeveloperEmail(restoredEmail) || snapshot.id === 'demo-developer'
        ? 'developer'
        : 'student',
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

  const pgRes = await withPg(async (pool) => {
    const existing = await pool.query<StudentRow>('SELECT * FROM public.students WHERE id = $1', [
      snapshot.id,
    ]);
    if (existing.rows[0]) return rowToUser(existing.rows[0]);
    await upsertUserRow(pool, restored, true);
    const again = await pool.query<StudentRow>('SELECT * FROM public.students WHERE id = $1', [
      snapshot.id,
    ]);
    return again.rows[0] ? rowToUser(again.rows[0]) : restored;
  });
  if (pgRes.ok) return pgRes.data;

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
  const apply = (user: User): User => {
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
  };

  const pgRes = await withPg(async (pool) => {
    const { rows } = await pool.query<StudentRow>('SELECT * FROM public.students WHERE id = $1', [
      userId,
    ]);
    if (!rows[0]) return null;
    const user = apply(rowToUser(rows[0]));
    await pool.query(
      `UPDATE public.students
       SET name=$2, standard=$3, board=$4, preferred_mode=$5, preferred_model=$6,
           streak_days=$7, last_active_date=$8, updated_at=$9
       WHERE id=$1`,
      [
        user.id,
        user.name,
        user.standard,
        user.board,
        user.preferredMode,
        user.preferredModel || 'auto',
        user.streakDays,
        user.lastActiveDate,
        user.updatedAt,
      ]
    );
    return user;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    return user ? apply(user) : null;
  });
}

export async function toggleChapterCompleted(userId: string, chapterId: string): Promise<User | null> {
  const apply = (user: User): User => {
    const exists = user.completedChapterIds.includes(chapterId);
    user.completedChapterIds = exists
      ? user.completedChapterIds.filter((id) => id !== chapterId)
      : [...user.completedChapterIds, chapterId];
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
    return user;
  };

  const pgRes = await withPg(async (pool) => {
    const { rows } = await pool.query<StudentRow>('SELECT * FROM public.students WHERE id = $1', [
      userId,
    ]);
    if (!rows[0]) return null;
    const user = apply(rowToUser(rows[0]));
    await pool.query(
      `UPDATE public.students
       SET completed_chapter_ids=$2, streak_days=$3, last_active_date=$4, updated_at=$5
       WHERE id=$1`,
      [user.id, user.completedChapterIds, user.streakDays, user.lastActiveDate, user.updatedAt]
    );
    return user;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    return user ? apply(user) : null;
  });
}

export async function recordQuizResult(
  userId: string,
  score: number,
  total: number
): Promise<User | null> {
  const apply = (user: User): User => {
    user.quizzesTaken += 1;
    user.quizScoreSum += Math.max(0, Math.min(total, score));
    user.quizTotalSum += Math.max(1, total);
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
    return user;
  };

  const pgRes = await withPg(async (pool) => {
    const { rows } = await pool.query<StudentRow>('SELECT * FROM public.students WHERE id = $1', [
      userId,
    ]);
    if (!rows[0]) return null;
    const user = apply(rowToUser(rows[0]));
    await pool.query(
      `UPDATE public.students
       SET quizzes_taken=$2, quiz_score_sum=$3, quiz_total_sum=$4,
           streak_days=$5, last_active_date=$6, updated_at=$7
       WHERE id=$1`,
      [
        user.id,
        user.quizzesTaken,
        user.quizScoreSum,
        user.quizTotalSum,
        user.streakDays,
        user.lastActiveDate,
        user.updatedAt,
      ]
    );
    return user;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    return user ? apply(user) : null;
  });
}

export async function incrementQuestionsAsked(userId: string): Promise<void> {
  const pgRes = await withPg(async (pool) => {
    const { rows } = await pool.query<StudentRow>('SELECT * FROM public.students WHERE id = $1', [
      userId,
    ]);
    if (!rows[0]) return;
    const user = rowToUser(rows[0]);
    user.questionsAsked += 1;
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
    await pool.query(
      `UPDATE public.students
       SET questions_asked=$2, streak_days=$3, last_active_date=$4, updated_at=$5
       WHERE id=$1`,
      [user.id, user.questionsAsked, user.streakDays, user.lastActiveDate, user.updatedAt]
    );
  });
  if (pgRes.ok) return;

  await withDbWrite((db) => {
    const user = db.users.find((u) => u.id === userId);
    if (!user) return;
    user.questionsAsked += 1;
    user.updatedAt = new Date().toISOString();
    updateStreak(user);
  });
}

// ===================== CHAPTERS =====================

async function getIngestedNcertChapters(pool: Pool): Promise<TextbookChapter[]> {
  const now = Date.now();
  if (cachedNcertChaptersAt > 0 && now - cachedNcertChaptersAt < 60_000) {
    return cachedNcertChapters;
  }
  try {
    const { rows } = await pool.query<NcertChapterRow>(
      `SELECT * FROM public.ncert_chapters
       WHERE jsonb_array_length(sections) > 0
       ORDER BY standard ASC, book_code ASC, chapter_number ASC
       LIMIT 2000`
    );
    cachedNcertChapters = rows.map(rowToNcertChapter);
    cachedNcertChaptersAt = now;
  } catch {
    // Non-fatal
  }
  return cachedNcertChapters;
}

export function invalidateNcertChaptersCache(): void {
  cachedNcertChaptersAt = 0;
}

export async function getAllChaptersForUser(userId: string): Promise<TextbookChapter[]> {
  const pgRes = await withPg(async (pool) => {
    await ensurePgSeeded(pool);
    const [uploadedRes, ncert] = await Promise.all([
      pool.query<ChapterRow>(
        'SELECT * FROM public.student_chapters WHERE uploaded_by = $1 ORDER BY created_at DESC',
        [userId]
      ),
      getIngestedNcertChapters(pool),
    ]);
    return [...uploadedRes.rows.map(rowToChapter), ...ncert, ...CURATED_CHAPTERS];
  });
  if (pgRes.ok) return pgRes.data;

  return withDbRead((db) => {
    const mine = db.uploadedChapters.filter((c) => c.uploadedBy === userId);
    return [...mine, ...CURATED_CHAPTERS];
  });
}

export async function getChapterById(
  userId: string,
  chapterId: string
): Promise<TextbookChapter | null> {
  const curated = CURATED_CHAPTERS.find((c) => c.id === chapterId);
  if (curated) {
    const linked = getNcertChapterByCuratedId(curated.id);
    if (linked && !curated.sourceUrl) {
      return { ...curated, sourceUrl: linked.pdfUrl, bookCode: linked.bookCode };
    }
    return curated;
  }

  const all = userId ? await getAllChaptersForUser(userId) : [];
  const exact = all.find((c) => c.id === chapterId);
  if (exact) return exact;

  // Resolve official NCERT catalog chapter IDs (`ncert-jesc1-ch01` or `jesc1-01`).
  // Prefer an imported/ingested copy first, then any linked full curated guide.
  const entry = getNcertChapterById(chapterId);
  if (entry) {
    const imported = all.find(
      (c) => c.id === entry.dbId || (c.sourceUrl && c.sourceUrl === entry.pdfUrl)
    );
    if (imported) return imported;
    if (entry.curatedChapterId) {
      const linkedCurated = CURATED_CHAPTERS.find((c) => c.id === entry.curatedChapterId);
      if (linkedCurated) {
        return {
          ...linkedCurated,
          sourceUrl: linkedCurated.sourceUrl || entry.pdfUrl,
          bookCode: entry.bookCode,
        };
      }
    }
    return ncertEntryToTextbookChapter(entry);
  }
  return null;
}

export async function addUploadedChapter(chapter: TextbookChapter): Promise<TextbookChapter> {
  const pgRes = await withPg(async (pool) => {
    await pool.query(
      `INSERT INTO public.student_chapters (
        id, uploaded_by, standard, subject_slug, chapter_number, title, book_title,
        summary, estimated_minutes, page_range, difficulty, tags, sections,
        source, source_kind, source_url, file_name, created_at
      ) VALUES (
        $1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,'uploaded',$14,$15,$16,$17
      ) ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        sections = EXCLUDED.sections,
        summary = EXCLUDED.summary`,
      [
        chapter.id,
        chapter.uploadedBy,
        chapter.standard,
        chapter.subjectSlug,
        chapter.chapterNumber,
        chapter.title,
        chapter.bookTitle,
        chapter.summary,
        chapter.estimatedMinutes,
        chapter.pageRange,
        chapter.difficulty,
        chapter.tags,
        JSON.stringify(chapter.sections),
        chapter.sourceKind || 'file',
        chapter.sourceUrl ?? null,
        chapter.fileName ?? null,
        chapter.createdAt,
      ]
    );
    return chapter;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbWrite((db) => {
    db.uploadedChapters.unshift(chapter);
    return chapter;
  });
}

export async function deleteUploadedChapter(userId: string, chapterId: string): Promise<boolean> {
  const pgRes = await withPg(async (pool) => {
    const res = await pool.query(
      'DELETE FROM public.student_chapters WHERE id = $1 AND uploaded_by = $2',
      [chapterId, userId]
    );
    return (res.rowCount ?? 0) > 0;
  });
  if (pgRes.ok) return pgRes.data;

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
  const pgRes = await withPg(async (pool) => {
    const { rows } = await pool.query<ConvRow>(
      'SELECT * FROM public.student_conversations WHERE user_id = $1 ORDER BY updated_at DESC',
      [userId]
    );
    return rows.map(rowToConv);
  });
  if (pgRes.ok) return pgRes.data;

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
  const pgRes = await withPg(async (pool) => {
    const { rows } = await pool.query<ConvRow>(
      'SELECT * FROM public.student_conversations WHERE id = $1 AND user_id = $2 LIMIT 1',
      [conversationId, userId]
    );
    return rows[0] ? rowToConv(rows[0]) : null;
  });
  if (pgRes.ok) return pgRes.data;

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

  const pgRes = await withPg(async (pool) => {
    await pool.query(
      `INSERT INTO public.student_conversations (
        id, user_id, title, standard, subject_slug, chapter_id, chapter_title,
        include_other_standards, messages, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11)`,
      [
        conv.id,
        conv.userId,
        conv.title,
        conv.standard,
        conv.subjectSlug,
        conv.chapterId ?? null,
        conv.chapterTitle ?? null,
        conv.includeOtherStandards,
        JSON.stringify(conv.messages),
        conv.createdAt,
        conv.updatedAt,
      ]
    );
    return conv;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbWrite((db) => {
    db.conversations.unshift(conv);
    return conv;
  });
}

export async function saveConversation(conversation: Conversation): Promise<Conversation> {
  conversation.updatedAt = new Date().toISOString();
  const pgRes = await withPg(async (pool) => {
    await pool.query(
      `INSERT INTO public.student_conversations (
        id, user_id, title, standard, subject_slug, chapter_id, chapter_title,
        include_other_standards, messages, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,$11)
      ON CONFLICT (id) DO UPDATE SET
        title = EXCLUDED.title,
        standard = EXCLUDED.standard,
        subject_slug = EXCLUDED.subject_slug,
        chapter_id = EXCLUDED.chapter_id,
        chapter_title = EXCLUDED.chapter_title,
        include_other_standards = EXCLUDED.include_other_standards,
        messages = EXCLUDED.messages,
        updated_at = EXCLUDED.updated_at`,
      [
        conversation.id,
        conversation.userId,
        conversation.title,
        conversation.standard,
        conversation.subjectSlug,
        conversation.chapterId ?? null,
        conversation.chapterTitle ?? null,
        conversation.includeOtherStandards,
        JSON.stringify(conversation.messages),
        conversation.createdAt,
        conversation.updatedAt,
      ]
    );
    return conversation;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbWrite((db) => {
    const idx = db.conversations.findIndex((c) => c.id === conversation.id);
    if (idx >= 0) db.conversations[idx] = conversation;
    else db.conversations.unshift(conversation);
    return conversation;
  });
}

export async function deleteConversation(userId: string, conversationId: string): Promise<boolean> {
  const pgRes = await withPg(async (pool) => {
    const res = await pool.query(
      'DELETE FROM public.student_conversations WHERE id = $1 AND user_id = $2',
      [conversationId, userId]
    );
    return (res.rowCount ?? 0) > 0;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbWrite((db) => {
    const before = db.conversations.length;
    db.conversations = db.conversations.filter(
      (c) => !(c.id === conversationId && c.userId === userId)
    );
    return db.conversations.length < before;
  });
}

// ===================== NOTES =====================

export async function listSavedNotes(userId: string): Promise<SavedNote[]> {
  const pgRes = await withPg(async (pool) => {
    const { rows } = await pool.query<NoteRow>(
      'SELECT * FROM public.student_notes WHERE user_id = $1 ORDER BY created_at DESC',
      [userId]
    );
    return rows.map(rowToNote);
  });
  if (pgRes.ok) return pgRes.data;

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

  const pgRes = await withPg(async (pool) => {
    await pool.query(
      `INSERT INTO public.student_notes (
        id, user_id, title, subject_slug, standard, chapter_id, chapter_title,
        mode, content, key_takeaways, flashcards, citations, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13)`,
      [
        created.id,
        created.userId,
        created.title,
        created.subjectSlug,
        created.standard,
        created.chapterId ?? null,
        created.chapterTitle ?? null,
        created.mode,
        created.content,
        created.keyTakeaways,
        created.flashcards ? JSON.stringify(created.flashcards) : null,
        created.citations ? JSON.stringify(created.citations) : null,
        created.createdAt,
      ]
    );
    return created;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbWrite((db) => {
    db.savedNotes.unshift(created);
    return created;
  });
}

export async function deleteSavedNote(userId: string, noteId: string): Promise<boolean> {
  const pgRes = await withPg(async (pool) => {
    const res = await pool.query(
      'DELETE FROM public.student_notes WHERE id = $1 AND user_id = $2',
      [noteId, userId]
    );
    return (res.rowCount ?? 0) > 0;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbWrite((db) => {
    const before = db.savedNotes.length;
    db.savedNotes = db.savedNotes.filter((n) => !(n.id === noteId && n.userId === userId));
    return db.savedNotes.length < before;
  });
}

// ===================== ADMIN / DEV =====================

export async function getTotalStudentCount(): Promise<number> {
  const pgRes = await withPg(async (pool) => {
    await ensurePgSeeded(pool);
    const { rows } = await pool.query<{ count: string }>(
      'SELECT count(*)::text AS count FROM public.students'
    );
    return Number(rows[0]?.count || 0);
  });
  if (pgRes.ok) return pgRes.data;

  return withDbRead((db) => db.users.length);
}

export async function listAllUsersForDev(): Promise<Omit<User, 'passwordHash'>[]> {
  const pgRes = await withPg(async (pool) => {
    await ensurePgSeeded(pool);
    const { rows } = await pool.query<StudentRow>(
      'SELECT * FROM public.students ORDER BY created_at DESC'
    );
    return rows.map((r) => {
      const { passwordHash: _ignored, ...safe } = rowToUser(r);
      void _ignored;
      return safe;
    });
  });
  if (pgRes.ok) return pgRes.data;

  return withDbRead((db) =>
    [...db.users]
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .map((u) => {
        const { passwordHash: _ignored, ...safe } = u;
        void _ignored;
        return safe;
      })
  );
}

export async function updateUserRole(userId: string, role: UserRole): Promise<boolean> {
  const now = new Date().toISOString();
  const pgRes = await withPg(async (pool) => {
    const res = await pool.query(
      'UPDATE public.students SET role = $2, updated_at = $3 WHERE id = $1',
      [userId, role, now]
    );
    return (res.rowCount ?? 0) > 0;
  });
  if (pgRes.ok) return pgRes.data;

  return withDbWrite((db) => {
    const u = db.users.find((user) => user.id === userId);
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
  const pgRes = await withPg(async (pool) => {
    await ensurePgSeeded(pool);
    const { rows } = await pool.query<{
      students: string;
      developers: string;
      curated_chapters: string;
      ncert_books: string;
      ncert_chapters: string;
      student_chapters: string;
      conversations: string;
      notes: string;
      textbook_chunks: string;
    }>(`
      SELECT
        (SELECT count(*) FROM public.students)::text AS students,
        (SELECT count(*) FROM public.students WHERE role = 'developer')::text AS developers,
        (SELECT count(*) FROM public.curated_chapters)::text AS curated_chapters,
        (SELECT count(*) FROM public.ncert_books)::text AS ncert_books,
        (SELECT count(*) FROM public.ncert_chapters)::text AS ncert_chapters,
        (SELECT count(*) FROM public.student_chapters)::text AS student_chapters,
        (SELECT count(*) FROM public.student_conversations)::text AS conversations,
        (SELECT count(*) FROM public.student_notes)::text AS notes,
        (SELECT count(*) FROM public.textbook_chunks)::text AS textbook_chunks
    `);
    const r = rows[0];
    return {
      students: Number(r?.students || 0),
      developers: Number(r?.developers || 0),
      curatedChapters: Number(r?.curated_chapters || 0),
      ncertBooks: Number(r?.ncert_books || 0),
      ncertChapters: Number(r?.ncert_chapters || 0),
      studentChapters: Number(r?.student_chapters || 0),
      conversations: Number(r?.conversations || 0),
      notes: Number(r?.notes || 0),
      textbookChunks: Number(r?.textbook_chunks || 0),
    };
  });
  if (pgRes.ok) return pgRes.data;

  return withDbRead((db) => ({
    students: db.users.length,
    developers: db.users.filter((u) => u.role === 'developer' || isConfiguredDeveloperEmail(u.email)).length,
    curatedChapters: CURATED_CHAPTERS.length,
    ncertBooks: NCERT_CATALOG.length,
    ncertChapters: NCERT_TOTAL_CHAPTERS,
    studentChapters: db.uploadedChapters.length,
    conversations: db.conversations.length,
    notes: db.savedNotes.length,
    textbookChunks: 0,
  }));
}

// ============================================================================
// Chapter Study Packs & Saved/Pinned YouTube Videos (PG + .data local fallback)
// ============================================================================

interface ChapterExtrasFile {
  studyPacks: Record<string, ChapterStudyPack>;
  videos: Record<string, YouTubeVideoItem[]>;
}

const CHAPTER_EXTRAS_PATH = path.join(DATA_DIR, 'chapter-extras.json');
let extrasWriteQueue: Promise<unknown> = Promise.resolve();

function resolveCanonicalNcertId(chapterId: string): string | null {
  const direct = getNcertChapterById(chapterId);
  if (direct) return direct.dbId;
  const linked = getNcertChapterByCuratedId(chapterId);
  if (linked) return linked.dbId;
  return null;
}

async function readLocalExtras(): Promise<ChapterExtrasFile> {
  try {
    const raw = await fs.readFile(CHAPTER_EXTRAS_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<ChapterExtrasFile>;
    return {
      studyPacks: parsed.studyPacks && typeof parsed.studyPacks === 'object' ? parsed.studyPacks : {},
      videos: parsed.videos && typeof parsed.videos === 'object' ? parsed.videos : {},
    };
  } catch {
    return { studyPacks: {}, videos: {} };
  }
}

async function writeLocalExtras(
  mutator: (data: ChapterExtrasFile) => void
): Promise<ChapterExtrasFile> {
  const run = extrasWriteQueue.then(async () => {
    const data = await readLocalExtras();
    mutator(data);
    await fs.mkdir(DATA_DIR, { recursive: true });
    await fs.writeFile(CHAPTER_EXTRAS_PATH, JSON.stringify(data, null, 2), 'utf8');
    return data;
  });
  extrasWriteQueue = run.catch(() => {});
  return run;
}

export async function getChapterStudyPack(
  chapterId: string
): Promise<ChapterStudyPack | null> {
  const ncertId = resolveCanonicalNcertId(chapterId);
  if (ncertId) {
    const pgRes = await withPg(async (pool) => {
      await ensurePgSeeded(pool);
      const { rows } = await pool.query<{ study_pack: ChapterStudyPack | null }>(
        'SELECT study_pack FROM public.ncert_chapters WHERE id = $1',
        [ncertId]
      );
      return rows[0]?.study_pack ?? null;
    });
    if (pgRes.ok && pgRes.data) return pgRes.data;
  }
  const local = await readLocalExtras();
  return local.studyPacks[ncertId ?? chapterId] ?? local.studyPacks[chapterId] ?? null;
}

export async function saveChapterStudyPack(
  chapterId: string,
  pack: ChapterStudyPack
): Promise<void> {
  const ncertId = resolveCanonicalNcertId(chapterId);
  if (ncertId) {
    const pgRes = await withPg(async (pool) => {
      await ensurePgSeeded(pool);
      await pool.query(
        'UPDATE public.ncert_chapters SET study_pack = $2::jsonb, updated_at = now() WHERE id = $1',
        [ncertId, JSON.stringify(pack)]
      );
    });
    if (pgRes.ok) return;
  }
  await writeLocalExtras((data) => {
    data.studyPacks[ncertId ?? chapterId] = pack;
  });
}

export async function getSavedChapterVideos(
  chapterId: string
): Promise<YouTubeVideoItem[]> {
  const ncertId = resolveCanonicalNcertId(chapterId);
  if (ncertId) {
    const pgRes = await withPg(async (pool) => {
      await ensurePgSeeded(pool);
      const { rows } = await pool.query<{ youtube_videos: YouTubeVideoItem[] | null }>(
        'SELECT youtube_videos FROM public.ncert_chapters WHERE id = $1',
        [ncertId]
      );
      return Array.isArray(rows[0]?.youtube_videos) ? rows[0].youtube_videos : [];
    });
    if (pgRes.ok && pgRes.data.length > 0) return pgRes.data;
  }
  const local = await readLocalExtras();
  return local.videos[ncertId ?? chapterId] ?? local.videos[chapterId] ?? [];
}

export async function saveChapterVideos(
  chapterId: string,
  videos: YouTubeVideoItem[]
): Promise<void> {
  const trimmed = videos.slice(0, 6);
  const ncertId = resolveCanonicalNcertId(chapterId);
  if (ncertId) {
    const pgRes = await withPg(async (pool) => {
      await ensurePgSeeded(pool);
      await pool.query(
        'UPDATE public.ncert_chapters SET youtube_videos = $2::jsonb, updated_at = now() WHERE id = $1',
        [ncertId, JSON.stringify(trimmed)]
      );
    });
    if (pgRes.ok) return;
  }
  await writeLocalExtras((data) => {
    data.videos[ncertId ?? chapterId] = trimmed;
  });
}

export async function pinChapterVideo(
  chapterId: string,
  video: YouTubeVideoItem
): Promise<YouTubeVideoItem[]> {
  const existing = await getSavedChapterVideos(chapterId);
  const next: YouTubeVideoItem[] = [
    { ...video, pinned: true },
    ...existing.filter((v) => v.videoId !== video.videoId),
  ].slice(0, 6);
  await saveChapterVideos(chapterId, next);
  return next;
}

export async function removePinnedChapterVideo(
  chapterId: string,
  videoId: string
): Promise<YouTubeVideoItem[]> {
  const existing = await getSavedChapterVideos(chapterId);
  const next = existing.filter((v) => v.videoId !== videoId);
  await saveChapterVideos(chapterId, next);
  return next;
}

