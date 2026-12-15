-- =============================================================================
-- Bookspark AI Tutor — Supabase Schema (Auth + PostgreSQL + pgvector + Storage)

-- Fast JSONB state table used automatically by src/lib/store.ts when
-- NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY are configured on Vercel.
create table if not exists public.bookspark_state (
  id text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.bookspark_state enable row level security;
-- Apply via Supabase CLI or SQL Editor when deploying with Supabase.
-- =============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "vector";

-- 1. Student Profiles (linked to auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null,
  standard smallint not null check (standard between 1 and 12) default 8,
  board text not null default 'CBSE / NCERT',
  preferred_mode text not null default 'explain',
  completed_chapter_ids text[] not null default '{}',
  quizzes_taken integer not null default 0,
  quiz_score_sum integer not null default 0,
  quiz_total_sum integer not null default 0,
  questions_asked integer not null default 0,
  streak_days integer not null default 1,
  last_active_date date not null default current_date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Users can view own profile"
  on public.profiles for select using (auth.uid() = id);
create policy "Users can update own profile"
  on public.profiles for update using (auth.uid() = id);
create policy "Users can insert own profile"
  on public.profiles for insert with check (auth.uid() = id);

-- 2. Textbook Chapters (curated public rows have uploaded_by IS NULL)
create table if not exists public.textbook_chapters (
  id text primary key,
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
  source text not null default 'curated' check (source in ('curated', 'uploaded')),
  uploaded_by uuid references auth.users (id) on delete cascade,
  file_name text,
  created_at timestamptz not null default now()
);

alter table public.textbook_chapters enable row level security;

create policy "Read curated or own chapters"
  on public.textbook_chapters for select
  using (source = 'curated' or auth.uid() = uploaded_by);
create policy "Insert own chapters"
  on public.textbook_chapters for insert
  with check (source = 'uploaded' and auth.uid() = uploaded_by);
create policy "Delete own chapters"
  on public.textbook_chapters for delete
  using (source = 'uploaded' and auth.uid() = uploaded_by);

-- 3. Vector-Indexed Textbook Chunks (1536-dim compatible with OpenAI/Gemini embeddings)
create table if not exists public.textbook_chunks (
  id text primary key,
  chapter_id text not null references public.textbook_chapters (id) on delete cascade,
  section_id text not null,
  standard smallint not null,
  subject_slug text not null,
  page integer not null default 1,
  chunk_index integer not null default 0,
  content text not null,
  metadata jsonb not null default '{}'::jsonb,
  embedding vector(1536),
  fts tsvector generated always as (to_tsvector('english', content)) stored,
  uploaded_by uuid references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

create index if not exists textbook_chunks_embedding_idx
  on public.textbook_chunks using hnsw (embedding vector_cosine_ops);
create index if not exists textbook_chunks_fts_idx
  on public.textbook_chunks using gin (fts);
create index if not exists textbook_chunks_scope_idx
  on public.textbook_chunks (standard, subject_slug);

alter table public.textbook_chunks enable row level security;

create policy "Read curated or own chunks"
  on public.textbook_chunks for select
  using (uploaded_by is null or auth.uid() = uploaded_by);

-- Hybrid semantic + keyword RPC
create or replace function public.match_textbook_chunks (
  query_embedding vector(1536),
  query_text text,
  match_standard smallint default null,
  match_subject text default null,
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
  where (c.uploaded_by is null or c.uploaded_by = auth.uid())
    and (match_standard is null or c.standard = match_standard)
    and (match_subject is null or match_subject = 'all' or c.subject_slug = match_subject)
  order by similarity desc
  limit match_count;
$$;

-- 4. Conversations & Messages
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  standard smallint not null,
  subject_slug text not null default 'all',
  chapter_id text,
  chapter_title text,
  include_other_standards boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.conversations enable row level security;
create policy "Manage own conversations"
  on public.conversations for all using (auth.uid() = user_id);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null default '',
  attachments jsonb not null default '[]'::jsonb,
  answer jsonb,
  citations jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

alter table public.messages enable row level security;
create policy "Manage own messages"
  on public.messages for all using (auth.uid() = user_id);

-- 5. Saved Study Notes & Flashcards
create table if not exists public.saved_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  subject_slug text not null default 'all',
  standard smallint not null,
  chapter_id text,
  chapter_title text,
  mode text not null default 'explain',
  content text not null,
  key_takeaways text[] not null default '{}',
  flashcards jsonb,
  citations jsonb,
  created_at timestamptz not null default now()
);

alter table public.saved_notes enable row level security;
create policy "Manage own notes"
  on public.saved_notes for all using (auth.uid() = user_id);

-- 6. Storage bucket for student-uploaded textbooks and multimodal prompt attachments
insert into storage.buckets (id, name, public)
values ('student-media', 'student-media', false)
on conflict (id) do nothing;
