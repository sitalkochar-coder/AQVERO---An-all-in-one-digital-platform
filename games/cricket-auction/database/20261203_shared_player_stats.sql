-- LEGACY OPTIONAL USER-SUBMISSION SCHEMA — not used by the current automatic-only player directory.
-- Do not run for the current AQVERO Cricket Auction setup; use database/cricket-auction-final.sql instead.
-- AQVERO Cricket Auction: shared player statistics foundation
-- Safe additive migration. Does not alter or replace existing auction tables/functions.
-- Run in the existing Supabase SQL Editor.

create table if not exists public.cricket_player_career_submissions (
  id uuid primary key default gen_random_uuid(),
  player_key text not null,
  player_name text not null check (char_length(trim(player_name)) between 1 and 100),
  country text not null check (char_length(trim(country)) between 1 and 60),
  format text not null check (format in ('T20I','ODI','Test','IPL','IPL 2026')),
  stats jsonb not null check (jsonb_typeof(stats) = 'object'),
  source_url text,
  submitted_by uuid not null default auth.uid(),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','verified','rejected')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (submitted_by = auth.uid() or auth.uid() is null)
);

create index if not exists cricket_player_career_submissions_lookup
  on public.cricket_player_career_submissions (player_key, format, created_at desc);

create table if not exists public.cricket_player_match_submissions (
  id uuid primary key default gen_random_uuid(),
  player_key text not null,
  player_name text not null check (char_length(trim(player_name)) between 1 and 100),
  country text not null check (char_length(trim(country)) between 1 and 60),
  format text not null check (format in ('T20I','ODI','Test','IPL','IPL 2026')),
  match_ref text not null,
  match_date date,
  innings_and_bowling jsonb not null check (jsonb_typeof(innings_and_bowling) = 'object'),
  fielding jsonb not null default '{}'::jsonb check (jsonb_typeof(fielding) = 'object'),
  source_url text,
  submitted_by uuid not null default auth.uid(),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','verified','rejected')),
  created_at timestamptz not null default now(),
  check (submitted_by = auth.uid() or auth.uid() is null),
  unique (player_key, format, match_ref, submitted_by)
);

create index if not exists cricket_player_match_submissions_lookup
  on public.cricket_player_match_submissions (player_key, format, match_date desc);

alter table public.cricket_player_career_submissions enable row level security;
alter table public.cricket_player_match_submissions enable row level security;

drop policy if exists "authenticated users read career submissions"
  on public.cricket_player_career_submissions;
create policy "authenticated users read career submissions"
  on public.cricket_player_career_submissions for select to authenticated
  using (true);

drop policy if exists "users submit own career stats"
  on public.cricket_player_career_submissions;
create policy "users submit own career stats"
  on public.cricket_player_career_submissions for insert to authenticated
  with check (submitted_by = auth.uid() and verification_status = 'unverified');

drop policy if exists "authenticated users read match submissions"
  on public.cricket_player_match_submissions;
create policy "authenticated users read match submissions"
  on public.cricket_player_match_submissions for select to authenticated
  using (true);

drop policy if exists "users submit own match stats"
  on public.cricket_player_match_submissions;
create policy "users submit own match stats"
  on public.cricket_player_match_submissions for insert to authenticated
  with check (submitted_by = auth.uid() and verification_status = 'unverified');

grant select, insert on public.cricket_player_career_submissions to authenticated;
grant select, insert on public.cricket_player_match_submissions to authenticated;

comment on table public.cricket_player_career_submissions is
  'User-submitted career aggregates by player and format. Submissions remain unverified until an authorized review process approves them.';
comment on table public.cricket_player_match_submissions is
  'User-submitted match-level scorecard data for milestones, hauls, economy, strike rate and fielding. Submissions remain unverified until reviewed.';
