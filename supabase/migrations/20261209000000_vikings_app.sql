-- Skol Ledger. New schema only.
-- Do not drop, alter, truncate, or delete anything in public.
-- Do not change the authenticator role or exposed schemas here.
-- After this runs, add vikings_app in the Supabase dashboard:
-- Project Settings → Data API → Exposed schemas.

create schema if not exists vikings_app;

create table if not exists vikings_app.documents (
  key text primary key,
  payload jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists vikings_app.games (
  id text primary key,
  season int not null,
  week int not null,
  home text not null,
  away text not null,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists vikings_app.odds_snapshots (
  id bigint generated always as identity primary key,
  captured_at timestamptz not null default now(),
  source text not null,
  market_key text not null,
  label text,
  subject text,
  price numeric,
  implied_prob numeric,
  line numeric,
  payload jsonb
);

create index if not exists odds_snapshots_market_idx
  on vikings_app.odds_snapshots (market_key, captured_at desc);

create table if not exists vikings_app.articles (
  id text primary key,
  source text,
  headline text not null,
  body text,
  url text,
  published_at timestamptz,
  payload jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists vikings_app.x_posts (
  post_id text primary key,
  handle text not null,
  name text,
  text text not null,
  created_at timestamptz,
  url text,
  likes int,
  reposts int,
  replies int,
  impressions int,
  payload jsonb,
  inserted_at timestamptz not null default now()
);

create table if not exists vikings_app.team_notes (
  abbr text primary key,
  body text not null default '',
  updated_at timestamptz not null default now()
);

create table if not exists vikings_app.sim_runs (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  n_sims int,
  seed int,
  focus text,
  summary jsonb not null
);

alter table vikings_app.documents enable row level security;
alter table vikings_app.games enable row level security;
alter table vikings_app.odds_snapshots enable row level security;
alter table vikings_app.articles enable row level security;
alter table vikings_app.x_posts enable row level security;
alter table vikings_app.team_notes enable row level security;
alter table vikings_app.sim_runs enable row level security;

drop policy if exists "public read" on vikings_app.documents;
drop policy if exists "public read" on vikings_app.games;
drop policy if exists "public read" on vikings_app.odds_snapshots;
drop policy if exists "public read" on vikings_app.articles;
drop policy if exists "public read" on vikings_app.x_posts;
drop policy if exists "public read" on vikings_app.team_notes;
drop policy if exists "public read" on vikings_app.sim_runs;

create policy "public read" on vikings_app.documents for select to anon, authenticated using (true);
create policy "public read" on vikings_app.games for select to anon, authenticated using (true);
create policy "public read" on vikings_app.odds_snapshots for select to anon, authenticated using (true);
create policy "public read" on vikings_app.articles for select to anon, authenticated using (true);
create policy "public read" on vikings_app.x_posts for select to anon, authenticated using (true);
create policy "public read" on vikings_app.team_notes for select to anon, authenticated using (true);
create policy "public read" on vikings_app.sim_runs for select to anon, authenticated using (true);

grant usage on schema vikings_app to anon, authenticated, service_role;
grant select on all tables in schema vikings_app to anon, authenticated;
grant all privileges on all tables in schema vikings_app to service_role;
grant usage, select on all sequences in schema vikings_app to service_role;

alter default privileges in schema vikings_app grant select on tables to anon, authenticated;
alter default privileges in schema vikings_app grant all privileges on tables to service_role;
alter default privileges in schema vikings_app grant usage, select on sequences to service_role;
