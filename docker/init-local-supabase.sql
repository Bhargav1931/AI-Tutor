-- Minimal Supabase-compatible bootstrap for local Docker `pgvector/pgvector:pg17`
-- so `supabase/migrations/001_init.sql` and `002_ncert_vector_db.sql` run cleanly
-- alongside PostgREST when using `docker compose --profile local-db up`.
-- For local single-machine development only — use Supabase Cloud in production.

create extension if not exists "pgcrypto";
create extension if not exists "uuid-ossp";
create extension if not exists "vector";

create schema if not exists storage;
create table if not exists storage.buckets (
  id text primary key,
  name text not null,
  public boolean not null default false
);

do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin bypassrls;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticator') then
    create role authenticator noinherit login password 'postgres';
  end if;
end $$;

grant service_role to authenticator;
grant all privileges on schema public to service_role;
grant all privileges on schema storage to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
alter default privileges in schema public grant all on routines to service_role;
