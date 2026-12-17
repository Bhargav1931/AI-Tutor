import { Pool, type PoolClient, type PoolConfig } from 'pg';

export type DbErrorKind = 'auth' | 'timeout' | 'network' | 'other';

export interface DatabaseConfig {
  connectionString: string;
  envVar: string;
  host: string;
  provider: string;
  ssl: PoolConfig['ssl'];
}

export interface DatabaseStatus {
  configured: boolean;
  status: 'unconfigured' | 'unknown' | 'live' | 'offline';
  provider: string;
  host?: string;
  envVar?: string;
  autoMigrated: boolean;
  latencyMs?: number;
  lastError?: string;
  errorKind?: DbErrorKind;
  hint?: string;
  retryInSec: number;
}

const DB_ENV_CANDIDATES = [
  'DATABASE_URL',
  'POSTGRES_URL',
  'POSTGRES_PRISMA_URL',
  'POSTGRES_URL_NON_POOLING',
  'NEON_DATABASE_URL',
] as const;

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', 'db', 'postgres', 'bookspark-db']);

function detectProvider(host: string): string {
  const h = host.toLowerCase();
  if (h.includes('neon.tech')) return 'Neon Postgres';
  if (h.includes('supabase.co') || h.includes('supabase.com')) return 'Supabase Postgres';
  if (h.includes('rlwy.net') || h.includes('railway')) return 'Railway Postgres';
  if (h.includes('render.com') || h.startsWith('dpg-')) return 'Render Postgres';
  if (h.includes('aivencloud.com')) return 'Aiven Postgres';
  if (LOCAL_HOSTS.has(h)) return 'Local Postgres';
  return 'PostgreSQL';
}

export function getDbTimeoutMs(): number {
  const parsed = Number(process.env.DATABASE_TIMEOUT_MS || process.env.SUPABASE_TIMEOUT_MS);
  if (Number.isFinite(parsed) && parsed >= 1500 && parsed <= 30_000) return Math.round(parsed);
  return 8000;
}

export function getDatabaseConfig(): DatabaseConfig | null {
  for (const envVar of DB_ENV_CANDIDATES) {
    const raw = (process.env[envVar] || '')
      .trim()
      .replace(/^psql\s+/i, '')
      .trim()
      .replace(/^['"]|['"]$/g, '');
    if (!raw || !/^postgres(ql)?:\/\//i.test(raw)) continue;
    try {
      const parsed = new URL(raw);
      const host = parsed.hostname || 'postgres';
      const sslMode = (parsed.searchParams.get('sslmode') || '').toLowerCase();
      const isLocal = LOCAL_HOSTS.has(host.toLowerCase());
      const useSsl = sslMode === 'disable' ? false : !isLocal || sslMode === 'require' || sslMode === 'verify-full';

      // Strip sslmode & channel_binding params when configuring pg's explicit ssl object
      // so managed poolers (Neon, Supabase Supavisor, Render) never trip on strict CA
      // or SCRAM channel-binding mismatches on serverless runtimes.
      if (useSsl) {
        parsed.searchParams.delete('sslmode');
        parsed.searchParams.delete('channel_binding');
      }

      return {
        connectionString: parsed.toString(),
        envVar,
        host,
        provider: detectProvider(host),
        ssl: useSsl ? { rejectUnauthorized: false } : false,
      };
    } catch {
      continue;
    }
  }
  return null;
}

export function isDatabaseConfigured(): boolean {
  return getDatabaseConfig() !== null;
}

interface GlobalDbState {
  pool: Pool | null;
  poolKey: string;
  migratedKey: string;
  migratingPromise: Promise<void> | null;
  status: 'unknown' | 'live' | 'offline';
  latencyMs?: number;
  lastError?: string;
  errorKind?: DbErrorKind;
  consecutiveFailures: number;
  nextRetryAt: number;
}

const globalForDb = globalThis as unknown as { __booksparkDb?: GlobalDbState };

const state: GlobalDbState =
  globalForDb.__booksparkDb ??
  (globalForDb.__booksparkDb = {
    pool: null,
    poolKey: '',
    migratedKey: '',
    migratingPromise: null,
    status: 'unknown',
    consecutiveFailures: 0,
    nextRetryAt: 0,
  });

function classifyDbError(err: unknown): { reason: string; kind: DbErrorKind } {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as { code?: unknown }).code || '') : '';
  const msg =
    err instanceof Error ? err.message : typeof err === 'string' ? err : 'Database connection failed';

  if (code === '28P01' || code === '28000' || /password authentication failed|no pg_hba/i.test(msg)) {
    return { reason: 'Invalid database username or password.', kind: 'auth' };
  }
  if (code === '3D000' || /database .* does not exist/i.test(msg)) {
    return { reason: 'Database name in DATABASE_URL does not exist.', kind: 'auth' };
  }
  if (/timeout|timed out|ETIMEDOUT/i.test(msg) || code === 'ETIMEDOUT') {
    return { reason: 'Connection timed out.', kind: 'timeout' };
  }
  if (
    code === 'ECONNREFUSED' ||
    code === 'ECONNRESET' ||
    code === 'ENOTFOUND' ||
    code === 'EAI_AGAIN' ||
    code === 'EHOSTUNREACH' ||
    /ECONNREFUSED|ECONNRESET|ENOTFOUND|Connection terminated unexpectedly/i.test(msg)
  ) {
    return { reason: code || msg.slice(0, 120), kind: 'network' };
  }
  return { reason: msg.slice(0, 180), kind: 'other' };
}

function hintForError(kind: DbErrorKind | undefined, envVar?: string): string | undefined {
  if (!kind) return undefined;
  const v = envVar || 'DATABASE_URL';
  if (kind === 'auth') {
    return `Check the username, password, and database name inside ${v}, then restart or redeploy.`;
  }
  if (kind === 'timeout' || kind === 'network') {
    return `Could not reach the Postgres host configured in ${v}. Using built-in local storage automatically until it comes back online.`;
  }
  return `Verify ${v} points to a valid PostgreSQL 14+ database (Neon, Render, Railway, Supabase Postgres, or Docker).`;
}

function getPool(): Pool | null {
  const cfg = getDatabaseConfig();
  if (!cfg) return null;
  if (state.pool && state.poolKey === cfg.connectionString) {
    return state.pool;
  }
  if (state.pool) {
    void state.pool.end().catch(() => {});
  }
  const isVercel = Boolean(process.env.VERCEL);
  const pool = new Pool({
    connectionString: cfg.connectionString,
    ssl: cfg.ssl,
    max: isVercel ? 2 : 6,
    idleTimeoutMillis: 15_000,
    connectionTimeoutMillis: getDbTimeoutMs(),
    allowExitOnIdle: true,
  });
  pool.on('error', (err) => {
    const { reason, kind } = classifyDbError(err);
    markDbOffline(reason, kind);
  });
  state.pool = pool;
  state.poolKey = cfg.connectionString;
  state.migratedKey = '';
  state.migratingPromise = null;
  state.status = 'unknown';
  state.consecutiveFailures = 0;
  state.nextRetryAt = 0;
  return pool;
}

export function shouldAttemptDb(): boolean {
  if (!isDatabaseConfigured()) return false;
  if (state.status !== 'offline') return true;
  return Date.now() >= state.nextRetryAt;
}

export function markDbLive(latencyMs?: number): void {
  state.status = 'live';
  state.consecutiveFailures = 0;
  state.nextRetryAt = 0;
  state.lastError = undefined;
  state.errorKind = undefined;
  if (typeof latencyMs === 'number') state.latencyMs = latencyMs;
}

export function markDbOffline(reason: string, kind: DbErrorKind): void {
  state.status = 'offline';
  state.lastError = reason;
  state.errorKind = kind;
  state.consecutiveFailures = Math.min(state.consecutiveFailures + 1, 6);
  const backoffSec = Math.min(10 * 2 ** (state.consecutiveFailures - 1), 90);
  state.nextRetryAt = Date.now() + backoffSec * 1000;
}

export function resetDbBackoff(): void {
  state.consecutiveFailures = 0;
  state.nextRetryAt = 0;
  if (state.status === 'offline') state.status = 'unknown';
}

export function getDatabaseStatus(): DatabaseStatus {
  const cfg = getDatabaseConfig();
  if (!cfg) {
    const isVercel = Boolean(process.env.VERCEL);
    return {
      configured: false,
      status: 'unconfigured',
      provider: isVercel ? 'Built-in Demo Store' : 'Built-in Local Store',
      autoMigrated: false,
      retryInSec: 0,
      hint: isVercel
        ? 'Connect a free Neon Postgres database in Vercel → Storage (or set DATABASE_URL) to persist accounts permanently across deploys.'
        : 'Running zero-config with .data/aitutor.json. Add DATABASE_URL to .env.local anytime to switch to PostgreSQL.',
    };
  }
  const retryInSec =
    state.status === 'offline' ? Math.max(0, Math.ceil((state.nextRetryAt - Date.now()) / 1000)) : 0;
  return {
    configured: true,
    status: state.status,
    provider: cfg.provider,
    host: cfg.host,
    envVar: cfg.envVar,
    autoMigrated: state.migratedKey === cfg.connectionString,
    latencyMs: state.latencyMs,
    lastError: state.lastError,
    errorKind: state.errorKind,
    hint: state.status === 'offline' ? hintForError(state.errorKind, cfg.envVar) : undefined,
    retryInSec,
  };
}

/**
 * Pure standard PostgreSQL DDL — zero required extensions (no pgcrypto, no uuid-ossp,
 * no pgvector required) so it runs automatically on Neon, Render, Railway, Supabase
 * Postgres, and plain `postgres:17-alpine` Docker containers without manual SQL steps.
 */
const AUTO_SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS public.students (
    id text PRIMARY KEY,
    name text NOT NULL,
    email text NOT NULL UNIQUE,
    password_hash text NOT NULL,
    role text NOT NULL DEFAULT 'student',
    standard smallint NOT NULL DEFAULT 8 CHECK (standard BETWEEN 1 AND 12),
    board text NOT NULL DEFAULT 'CBSE / NCERT',
    preferred_mode text NOT NULL DEFAULT 'explain',
    preferred_model text NOT NULL DEFAULT 'auto',
    completed_chapter_ids text[] NOT NULL DEFAULT '{}',
    quizzes_taken integer NOT NULL DEFAULT 0,
    quiz_score_sum integer NOT NULL DEFAULT 0,
    quiz_total_sum integer NOT NULL DEFAULT 0,
    questions_asked integer NOT NULL DEFAULT 0,
    streak_days integer NOT NULL DEFAULT 1,
    last_active_date text NOT NULL DEFAULT to_char(current_date, 'YYYY-MM-DD'),
    is_demo boolean NOT NULL DEFAULT false,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE public.students ADD COLUMN IF NOT EXISTS role text NOT NULL DEFAULT 'student'`,
  `CREATE INDEX IF NOT EXISTS students_email_lower_idx ON public.students (lower(email))`,
  `CREATE INDEX IF NOT EXISTS students_role_idx ON public.students (role)`,

  `CREATE TABLE IF NOT EXISTS public.curated_chapters (
    id text PRIMARY KEY,
    standard smallint NOT NULL CHECK (standard BETWEEN 1 AND 12),
    subject_slug text NOT NULL,
    chapter_number integer NOT NULL DEFAULT 1,
    title text NOT NULL,
    book_title text NOT NULL,
    summary text NOT NULL DEFAULT '',
    page_range text NOT NULL DEFAULT 'p. 1',
    estimated_minutes integer NOT NULL DEFAULT 8,
    chunk_count integer NOT NULL DEFAULT 1,
    tags text[] NOT NULL DEFAULT '{}',
    created_at timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE TABLE IF NOT EXISTS public.student_chapters (
    id text PRIMARY KEY,
    uploaded_by text NOT NULL REFERENCES public.students (id) ON DELETE CASCADE,
    standard smallint NOT NULL CHECK (standard BETWEEN 1 AND 12),
    subject_slug text NOT NULL,
    chapter_number integer NOT NULL DEFAULT 1,
    title text NOT NULL,
    book_title text NOT NULL,
    summary text NOT NULL DEFAULT '',
    estimated_minutes integer NOT NULL DEFAULT 8,
    page_range text NOT NULL DEFAULT 'p. 1',
    difficulty text NOT NULL DEFAULT 'Core',
    tags text[] NOT NULL DEFAULT '{}',
    sections jsonb NOT NULL DEFAULT '[]'::jsonb,
    source text NOT NULL DEFAULT 'uploaded',
    source_kind text NOT NULL DEFAULT 'file',
    source_url text,
    file_name text,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS student_chapters_user_idx ON public.student_chapters (uploaded_by)`,

  `CREATE TABLE IF NOT EXISTS public.student_conversations (
    id text PRIMARY KEY,
    user_id text NOT NULL REFERENCES public.students (id) ON DELETE CASCADE,
    title text NOT NULL,
    standard smallint NOT NULL CHECK (standard BETWEEN 1 AND 12),
    subject_slug text NOT NULL DEFAULT 'all',
    chapter_id text,
    chapter_title text,
    include_other_standards boolean NOT NULL DEFAULT false,
    messages jsonb NOT NULL DEFAULT '[]'::jsonb,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS student_conversations_user_idx ON public.student_conversations (user_id, updated_at DESC)`,

  `CREATE TABLE IF NOT EXISTS public.student_notes (
    id text PRIMARY KEY,
    user_id text NOT NULL REFERENCES public.students (id) ON DELETE CASCADE,
    title text NOT NULL,
    subject_slug text NOT NULL DEFAULT 'all',
    standard smallint NOT NULL CHECK (standard BETWEEN 1 AND 12),
    chapter_id text,
    chapter_title text,
    mode text NOT NULL DEFAULT 'explain',
    content text NOT NULL,
    key_takeaways text[] NOT NULL DEFAULT '{}',
    flashcards jsonb,
    citations jsonb,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS student_notes_user_idx ON public.student_notes (user_id, created_at DESC)`,

  `CREATE TABLE IF NOT EXISTS public.ncert_books (
    code text PRIMARY KEY,
    standard smallint NOT NULL CHECK (standard BETWEEN 1 AND 12),
    subject_slug text NOT NULL,
    ncert_subject text NOT NULL,
    title text NOT NULL,
    medium text NOT NULL DEFAULT 'English',
    edition text NOT NULL DEFAULT 'Rationalised',
    stream text,
    part smallint,
    chapter_count integer NOT NULL DEFAULT 0,
    textbook_url text NOT NULL,
    zip_url text NOT NULL,
    status text NOT NULL DEFAULT 'catalog_only',
    indexed_chapters integer NOT NULL DEFAULT 0,
    indexed_chunks integer NOT NULL DEFAULT 0,
    embedding_model text,
    last_error text,
    ingested_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,

  `CREATE TABLE IF NOT EXISTS public.ncert_chapters (
    id text PRIMARY KEY,
    book_code text NOT NULL REFERENCES public.ncert_books (code) ON DELETE CASCADE,
    standard smallint NOT NULL CHECK (standard BETWEEN 1 AND 12),
    subject_slug text NOT NULL,
    chapter_number integer NOT NULL DEFAULT 1,
    title text NOT NULL,
    book_title text NOT NULL,
    summary text NOT NULL DEFAULT '',
    estimated_minutes integer NOT NULL DEFAULT 12,
    page_range text NOT NULL DEFAULT 'p. 1',
    difficulty text NOT NULL DEFAULT 'Core',
    tags text[] NOT NULL DEFAULT '{}',
    sections jsonb NOT NULL DEFAULT '[]'::jsonb,
    source_url text,
    file_name text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE public.ncert_chapters ADD COLUMN IF NOT EXISTS file_index integer`,
  `ALTER TABLE public.ncert_chapters ADD COLUMN IF NOT EXISTS unit text`,
  `ALTER TABLE public.ncert_chapters ADD COLUMN IF NOT EXISTS label_kind text NOT NULL DEFAULT 'Ch.'`,
  `ALTER TABLE public.ncert_chapters ADD COLUMN IF NOT EXISTS is_titled boolean NOT NULL DEFAULT false`,
  `ALTER TABLE public.ncert_chapters ADD COLUMN IF NOT EXISTS portal_url text`,
  `ALTER TABLE public.ncert_chapters ADD COLUMN IF NOT EXISTS curated_chapter_id text`,
  `ALTER TABLE public.ncert_chapters ADD COLUMN IF NOT EXISTS content_status text NOT NULL DEFAULT 'catalog_only'`,
  `ALTER TABLE public.ncert_chapters ADD COLUMN IF NOT EXISTS study_pack jsonb`,
  `ALTER TABLE public.ncert_chapters ADD COLUMN IF NOT EXISTS youtube_query text`,
  `ALTER TABLE public.ncert_chapters ADD COLUMN IF NOT EXISTS youtube_videos jsonb NOT NULL DEFAULT '[]'::jsonb`,
  `CREATE INDEX IF NOT EXISTS ncert_chapters_scope_idx ON public.ncert_chapters (standard, subject_slug, book_code, chapter_number)`,

  `CREATE TABLE IF NOT EXISTS public.textbook_chunks (
    id text PRIMARY KEY,
    chapter_id text NOT NULL,
    section_id text NOT NULL,
    standard smallint NOT NULL,
    subject_slug text NOT NULL,
    book_code text,
    page integer NOT NULL DEFAULT 1,
    chunk_index integer NOT NULL DEFAULT 0,
    content text NOT NULL,
    metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
    embedding_vec double precision[],
    embedding_model text NOT NULL DEFAULT 'local/hash-384',
    source text NOT NULL DEFAULT 'curated',
    token_count integer NOT NULL DEFAULT 0,
    uploaded_by text REFERENCES public.students (id) ON DELETE CASCADE,
    created_at timestamptz NOT NULL DEFAULT now()
  )`,
  `ALTER TABLE public.textbook_chunks ADD COLUMN IF NOT EXISTS book_code text`,
  `ALTER TABLE public.textbook_chunks ADD COLUMN IF NOT EXISTS embedding_vec double precision[]`,
  `ALTER TABLE public.textbook_chunks ADD COLUMN IF NOT EXISTS embedding_model text NOT NULL DEFAULT 'local/hash-384'`,
  `ALTER TABLE public.textbook_chunks ADD COLUMN IF NOT EXISTS source text NOT NULL DEFAULT 'curated'`,
  `ALTER TABLE public.textbook_chunks ADD COLUMN IF NOT EXISTS token_count integer NOT NULL DEFAULT 0`,
  `CREATE INDEX IF NOT EXISTS textbook_chunks_chapter_id_idx ON public.textbook_chunks (chapter_id)`,
  `CREATE INDEX IF NOT EXISTS textbook_chunks_scope_idx ON public.textbook_chunks (standard, subject_slug)`,

  `CREATE TABLE IF NOT EXISTS public.vector_ingestion_jobs (
    id text PRIMARY KEY,
    started_by text REFERENCES public.students (id) ON DELETE SET NULL,
    status text NOT NULL DEFAULT 'running',
    classes integer[] NOT NULL DEFAULT '{}',
    embedding_model text NOT NULL,
    vector_backend text NOT NULL DEFAULT 'postgres-hybrid',
    books_total integer NOT NULL DEFAULT 0,
    books_done integer NOT NULL DEFAULT 0,
    chapters_upserted integer NOT NULL DEFAULT 0,
    chunks_upserted integer NOT NULL DEFAULT 0,
    notes text,
    error text,
    started_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz
  )`,
];

async function runSchemaMigration(pool: Pool, key: string): Promise<void> {
  if (state.migratedKey === key) return;
  if (state.migratingPromise) return state.migratingPromise;

  state.migratingPromise = (async () => {
    const client: PoolClient = await pool.connect();
    try {
      for (const stmt of AUTO_SCHEMA_STATEMENTS) {
        await client.query(stmt);
      }
      state.migratedKey = key;
    } finally {
      client.release();
      state.migratingPromise = null;
    }
  })();

  return state.migratingPromise;
}

export async function withPg<T>(
  fn: (pool: Pool) => Promise<T>,
  options?: { force?: boolean; skipMigrate?: boolean }
): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  if (!isDatabaseConfigured()) return { ok: false, error: 'Database not configured' };
  if (options?.force) resetDbBackoff();
  if (!shouldAttemptDb()) {
    return { ok: false, error: state.lastError || 'Database offline (retry backoff active)' };
  }
  const pool = getPool();
  if (!pool) return { ok: false, error: 'Database pool unavailable' };

  const started = performance.now();
  try {
    if (!options?.skipMigrate) {
      await runSchemaMigration(pool, state.poolKey);
    }
    const data = await fn(pool);
    markDbLive(Math.round((performance.now() - started) * 10) / 10);
    return { ok: true, data };
  } catch (err) {
    // Re-throw application-level validation/uniqueness errors instead of tripping offline fallback
    if (err instanceof Error && err.message === 'EMAIL_EXISTS') throw err;
    const pgErr = err && typeof err === 'object' ? (err as { code?: unknown; constraint?: unknown; table?: unknown }) : {};
    const pgCode = String(pgErr.code || '');
    if (
      pgCode === '23505' &&
      (pgErr.table === 'students' || /students.*email/i.test(String(pgErr.constraint || '')))
    ) {
      throw new Error('EMAIL_EXISTS');
    }
    if (pgCode.startsWith('22') || pgCode.startsWith('23')) {
      throw err;
    }
    const { reason, kind } = classifyDbError(err);
    markDbOffline(reason, kind);
    return { ok: false, error: reason };
  }
}

export async function probeDatabase(force = true): Promise<DatabaseStatus> {
  if (!isDatabaseConfigured()) return getDatabaseStatus();
  if (force) resetDbBackoff();
  const started = performance.now();
  const res = await withPg(async (pool) => {
    await pool.query('SELECT 1 AS ok');
    return true;
  }, { force });
  if (res.ok) {
    markDbLive(Math.round((performance.now() - started) * 10) / 10);
  }
  return getDatabaseStatus();
}
