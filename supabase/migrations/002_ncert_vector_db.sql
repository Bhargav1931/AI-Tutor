-- =============================================================================
-- Bookspark AI Tutor — NCERT Class 1–12 Vector DB (pgvector) + Developer Roles
-- Migration 002: Upgrades textbook_chunks to 384-dim open-source embeddings
-- (Supabase/gte-small, all-MiniLM-L6-v2, BAAI/bge-small-en-v1.5, local/hash-384),
-- adds HNSW cosine index + hybrid RRF search, adds full NCERT Class 1–12 catalog
-- & ingested chapter tables, tracks ingestion jobs, and adds student/developer roles.
-- =============================================================================

-- 1. Role separation on students (default: end-user 'student'; admin/dev: 'developer')
alter table public.students
  add column if not exists role text not null default 'student'
  check (role in ('student', 'developer'));

create index if not exists students_role_idx on public.students (role);

-- 2. Official NCERT CBSE Class 1–12 textbook catalog (metadata only — PDFs are fetched
--    locally by the user/developer via scripts/ingest-ncert.py under NCERT's terms of use)
create table if not exists public.ncert_books (
  code text primary key,
  standard smallint not null check (standard between 1 and 12),
  subject_slug text not null,
  ncert_subject text not null,
  title text not null,
  medium text not null default 'English' check (medium in ('English', 'Hindi', 'Urdu', 'Sanskrit')),
  edition text not null default 'Rationalised' check (edition in ('NCF-SE', 'Rationalised')),
  stream text,
  part smallint,
  chapter_count integer not null default 0,
  textbook_url text not null,
  zip_url text not null,
  status text not null default 'catalog_only'
    check (status in ('catalog_only', 'queued', 'ingesting', 'indexed', 'error')),
  indexed_chapters integer not null default 0,
  indexed_chunks integer not null default 0,
  embedding_model text,
  last_error text,
  ingested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ncert_books_scope_idx on public.ncert_books (standard, subject_slug, medium);
create index if not exists ncert_books_status_idx on public.ncert_books (status);
alter table public.ncert_books enable row level security;

-- 3. Ingested NCERT chapters (populated by scripts/ingest-ncert.py from local/official PDFs)
create table if not exists public.ncert_chapters (
  id text primary key,
  book_code text not null references public.ncert_books (code) on delete cascade,
  standard smallint not null check (standard between 1 and 12),
  subject_slug text not null,
  chapter_number integer not null default 1,
  title text not null,
  book_title text not null,
  summary text not null default '',
  estimated_minutes integer not null default 12,
  page_range text not null default 'p. 1',
  difficulty text not null default 'Core',
  tags text[] not null default '{}',
  sections jsonb not null default '[]'::jsonb,
  source_url text,
  file_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists ncert_chapters_scope_idx on public.ncert_chapters (standard, subject_slug);
create index if not exists ncert_chapters_book_idx on public.ncert_chapters (book_code, chapter_number);
alter table public.ncert_chapters enable row level security;

-- 4. Upgrade textbook_chunks to 384-dim open-source embeddings + HNSW cosine index
drop function if exists public.match_textbook_chunks(vector, text, smallint, text, text, integer);

alter table public.textbook_chunks
  drop column if exists embedding;

alter table public.textbook_chunks
  add column embedding vector(384),
  add column if not exists book_code text,
  add column if not exists embedding_model text not null default 'local/hash-384',
  add column if not exists source text not null default 'curated'
    check (source in ('curated', 'ncert', 'uploaded')),
  add column if not exists token_count integer not null default 0;

create unique index if not exists textbook_chunks_chapter_idx_uidx
  on public.textbook_chunks (chapter_id, chunk_index);

create index if not exists textbook_chunks_chapter_id_idx
  on public.textbook_chunks (chapter_id);

create index if not exists textbook_chunks_model_scope_idx
  on public.textbook_chunks (embedding_model, standard, subject_slug);

create index if not exists textbook_chunks_book_code_idx
  on public.textbook_chunks (book_code);

create index if not exists textbook_chunks_embedding_hnsw_idx
  on public.textbook_chunks using hnsw (embedding vector_cosine_ops)
  with (m = 16, ef_construction = 64);

-- 5. Vector ingestion job audit log (for Developer Console)
create table if not exists public.vector_ingestion_jobs (
  id text primary key,
  started_by text references public.students (id) on delete set null,
  status text not null default 'running' check (status in ('running', 'completed', 'failed', 'cancelled')),
  classes integer[] not null default '{}',
  embedding_model text not null,
  vector_backend text not null default 'pgvector',
  books_total integer not null default 0,
  books_done integer not null default 0,
  chapters_upserted integer not null default 0,
  chunks_upserted integer not null default 0,
  notes text,
  error text,
  started_at timestamptz not null default now(),
  finished_at timestamptz
);
create index if not exists vector_ingestion_jobs_started_idx
  on public.vector_ingestion_jobs (started_at desc);
alter table public.vector_ingestion_jobs enable row level security;

-- 6. Hybrid RRF (pgvector cosine + Postgres FTS) search RPC
create or replace function public.match_textbook_chunks (
  query_embedding vector(384),
  query_text text,
  match_standard smallint default null,
  match_subject text default null,
  match_chapter_id text default null,
  match_user_id text default null,
  match_model text default null,
  match_count integer default 12
)
returns table (
  id text,
  chapter_id text,
  section_id text,
  book_code text,
  standard smallint,
  subject_slug text,
  page integer,
  content text,
  metadata jsonb,
  source text,
  embedding_model text,
  vector_score float,
  fts_score float,
  rrf_score float
)
language sql stable
as $$
  with scoped as (
    select c.*
    from public.textbook_chunks c
    where (c.uploaded_by is null or c.uploaded_by = match_user_id)
      and (match_standard is null or c.standard = match_standard)
      and (match_subject is null or match_subject = 'all' or c.subject_slug = match_subject)
      and (match_chapter_id is null or c.chapter_id = match_chapter_id)
  ),
  vec as (
    select
      s.id,
      (1 - (s.embedding <=> query_embedding))::float as v_score,
      row_number() over (order by s.embedding <=> query_embedding asc) as v_rank
    from scoped s
    where query_embedding is not null
      and s.embedding is not null
      and (match_model is null or s.embedding_model = match_model)
    order by s.embedding <=> query_embedding asc
    limit greatest(match_count * 4, 32)
  ),
  fts as (
    select
      s.id,
      ts_rank_cd(s.fts, websearch_to_tsquery('english', query_text))::float as f_score,
      row_number() over (
        order by ts_rank_cd(s.fts, websearch_to_tsquery('english', query_text)) desc
      ) as f_rank
    from scoped s
    where nullif(trim(query_text), '') is not null
      and s.fts @@ websearch_to_tsquery('english', query_text)
    order by f_score desc
    limit greatest(match_count * 4, 32)
  ),
  fused as (
    select
      coalesce(vec.id, fts.id) as id,
      coalesce(vec.v_score, 0.0)::float as vector_score,
      coalesce(fts.f_score, 0.0)::float as fts_score,
      (
        coalesce(0.55 / (60.0 + vec.v_rank), 0.0) +
        coalesce(0.45 / (60.0 + fts.f_rank), 0.0)
      )::float as rrf_score
    from vec
    full outer join fts on vec.id = fts.id
  )
  select
    s.id,
    s.chapter_id,
    s.section_id,
    s.book_code,
    s.standard,
    s.subject_slug,
    s.page,
    s.content,
    s.metadata,
    s.source,
    s.embedding_model,
    fused.vector_score,
    fused.fts_score,
    fused.rrf_score
  from fused
  join scoped s on s.id = fused.id
  order by fused.rrf_score desc, fused.fts_score desc, fused.vector_score desc
  limit greatest(1, least(match_count, 50));
$$;

-- 7. Fast summary stats RPC for Developer Console
create or replace function public.get_vector_db_stats()
returns jsonb
language sql stable
as $$
  with classes as (
    select generate_series(1, 12)::smallint as standard
  ),
  book_agg as (
    select
      standard,
      count(*)::int as catalog_books,
      count(*) filter (where status = 'indexed')::int as indexed_books
    from public.ncert_books
    group by standard
  ),
  chunk_agg as (
    select
      standard,
      count(*)::int as total_chunks,
      count(*) filter (where embedding is not null)::int as embedded_chunks,
      count(*) filter (where source = 'curated')::int as curated_chunks,
      count(*) filter (where source = 'ncert')::int as ncert_chunks,
      count(*) filter (where source = 'uploaded')::int as uploaded_chunks
    from public.textbook_chunks
    group by standard
  ),
  curated_agg as (
    select standard, count(*)::int as curated_chapters
    from public.curated_chapters
    group by standard
  ),
  ncert_ch_agg as (
    select standard, count(*)::int as ncert_chapters
    from public.ncert_chapters
    group by standard
  ),
  models as (
    select embedding_model as model, count(*)::int as chunks
    from public.textbook_chunks
    where embedding is not null
    group by embedding_model
    order by chunks desc
  )
  select jsonb_build_object(
    'totalChunks', coalesce((select sum(total_chunks) from chunk_agg), 0),
    'embeddedChunks', coalesce((select sum(embedded_chunks) from chunk_agg), 0),
    'curatedChunks', coalesce((select sum(curated_chunks) from chunk_agg), 0),
    'ncertChunks', coalesce((select sum(ncert_chunks) from chunk_agg), 0),
    'uploadedChunks', coalesce((select sum(uploaded_chunks) from chunk_agg), 0),
    'catalogBooks', coalesce((select sum(catalog_books) from book_agg), 0),
    'indexedBooks', coalesce((select sum(indexed_books) from book_agg), 0),
    'ncertChapters', coalesce((select sum(ncert_chapters) from ncert_ch_agg), 0),
    'curatedChapters', coalesce((select sum(curated_chapters) from curated_agg), 0),
    'tableBytes', pg_total_relation_size('public.textbook_chunks'),
    'models', coalesce((select jsonb_agg(jsonb_build_object('model', model, 'chunks', chunks)) from models), '[]'::jsonb),
    'byClass', (
      select jsonb_agg(
        jsonb_build_object(
          'standard', cl.standard,
          'catalogBooks', coalesce(b.catalog_books, 0),
          'indexedBooks', coalesce(b.indexed_books, 0),
          'curatedChapters', coalesce(cc.curated_chapters, 0),
          'ncertChapters', coalesce(nc.ncert_chapters, 0),
          'totalChunks', coalesce(ch.total_chunks, 0),
          'embeddedChunks', coalesce(ch.embedded_chunks, 0)
        )
        order by cl.standard
      )
      from classes cl
      left join book_agg b on b.standard = cl.standard
      left join chunk_agg ch on ch.standard = cl.standard
      left join curated_agg cc on cc.standard = cl.standard
      left join ncert_ch_agg nc on nc.standard = cl.standard
    )
  );
$$;
