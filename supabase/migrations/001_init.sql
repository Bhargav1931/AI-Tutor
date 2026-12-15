-- =============================================================================
-- Bookspark AI Tutor — Relational Student Database + pgvector RAG + Storage
-- Applied directly to Supabase project: bookspark-ai-tutor (kqixcalsisffvbejyzcf)
-- =============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 1. Students (core student accounts & learning metrics)
create table if not exists public.students (
  id text primary key,
  name text not null,
  email text not null unique,
  password_hash text not null,
  standard smallint not null check (standard between 1 and 12) default 8,
  board text not null default 'CBSE / NCERT',
  preferred_mode text not null default 'explain',
  preferred_model text not null default 'auto',
  completed_chapter_ids text[] not null default '{}',
  quizzes_taken integer not null default 0,
  quiz_score_sum integer not null default 0,
  quiz_total_sum integer not null default 0,
  questions_asked integer not null default 0,
  streak_days integer not null default 1,
  last_active_date text not null default to_char(current_date, 'YYYY-MM-DD'),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists students_email_lower_idx on public.students (lower(email));
create index if not exists students_standard_idx on public.students (standard);
alter table public.students enable row level security;

-- 2. Curated Textbook Catalog (built-in Class 1-12 reference metadata)
create table if not exists public.curated_chapters (
  id text primary key,
  standard smallint not null check (standard between 1 and 12),
  subject_slug text not null,
  chapter_number integer not null default 1,
  title text not null,
  book_title text not null,
  summary text not null default '',
  page_range text not null default 'p. 1',
  estimated_minutes integer not null default 8,
  chunk_count integer not null default 1,
  tags text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists curated_chapters_scope_idx on public.curated_chapters (standard, subject_slug);
alter table public.curated_chapters enable row level security;

-- 3. Student-Uploaded & URL-Imported Textbook Chapters
create table if not exists public.student_chapters (
  id text primary key,
  uploaded_by text not null references public.students (id) on delete cascade,
  standard smallint not null check (standard between 1 and 12),
  subject_slug text not null,
  chapter_number integer not null default 1,
  title text not null,
  book_title text not null,
  summary text not null default '',
  estimated_minutes integer not null default 8,
  page_range text not null default 'p. 1',
  difficulty text not null default 'Core',
  tags text[] not null default '{}',
  sections jsonb not null default '[]'::jsonb,
  source text not null default 'uploaded',
  source_kind text not null default 'file' check (source_kind in ('file', 'url', 'paste', 'curated')),
  source_url text,
  file_name text,
  created_at timestamptz not null default now()
);
create index if not exists student_chapters_user_idx on public.student_chapters (uploaded_by);
create index if not exists student_chapters_scope_idx on public.student_chapters (standard, subject_slug);
alter table public.student_chapters enable row level security;

-- 4. Student AI Tutor Conversations (with full message history & citations)
create table if not exists public.student_conversations (
  id text primary key,
  user_id text not null references public.students (id) on delete cascade,
  title text not null,
  standard smallint not null check (standard between 1 and 12),
  subject_slug text not null default 'all',
  chapter_id text,
  chapter_title text,
  include_other_standards boolean not null default false,
  messages jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists student_conversations_user_idx on public.student_conversations (user_id, updated_at desc);
alter table public.student_conversations enable row level security;

-- 5. Student Saved Notes & Flashcards
create table if not exists public.student_notes (
  id text primary key,
  user_id text not null references public.students (id) on delete cascade,
  title text not null,
  subject_slug text not null default 'all',
  standard smallint not null check (standard between 1 and 12),
  chapter_id text,
  chapter_title text,
  mode text not null default 'explain',
  content text not null,
  key_takeaways text[] not null default '{}',
  flashcards jsonb,
  citations jsonb,
  created_at timestamptz not null default now()
);
create index if not exists student_notes_user_idx on public.student_notes (user_id, created_at desc);
alter table public.student_notes enable row level security;

-- 6. Vector-Indexed Textbook Chunks (optional pgvector semantic search upgrade)
create table if not exists public.textbook_chunks (
  id text primary key,
  chapter_id text not null,
  section_id text not null,
  standard smallint not null,
  subject_slug text not null,
  page integer not null default 1,
  chunk_index integer not null default 0,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  embedding vector(1536),
  fts tsvector generated always as (to_tsvector('english', content)) stored,
  uploaded_by text references public.students (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists textbook_chunks_fts_idx on public.textbook_chunks using gin (fts);
create index if not exists textbook_chunks_scope_idx on public.textbook_chunks (standard, subject_slug);
alter table public.textbook_chunks enable row level security;

create or replace function public.match_textbook_chunks (
  query_embedding vector(1536),
  query_text text,
  match_standard smallint default null,
  match_subject text default null,
  match_user_id text default null,
  match_count integer default 5
)
returns table (
  id text,
  chapter_id text,
  section_id text,
  standard smallint,
  subject_slug text,
  page integer,
  content text,
  metadata jsonb,
  similarity float
)
language sql stable
as $$
  select
    c.id, c.chapter_id, c.section_id, c.standard, c.subject_slug, c.page, c.content, c.metadata,
    (0.75 * (1 - (c.embedding <=> query_embedding)) +
     0.25 * ts_rank_cd(c.fts, websearch_to_tsquery('english', query_text))) as similarity
  from public.textbook_chunks c
  where (c.uploaded_by is null or c.uploaded_by = match_user_id)
    and (match_standard is null or c.standard = match_standard)
    and (match_subject is null or match_subject = 'all' or c.subject_slug = match_subject)
  order by similarity desc
  limit match_count;
$$;

-- 7. Private storage bucket for student-uploaded textbooks & multimodal prompt attachments
insert into storage.buckets (id, name, public)
values ('student-media', 'student-media', false)
on conflict (id) do nothing;
