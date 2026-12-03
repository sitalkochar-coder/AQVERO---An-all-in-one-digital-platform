-- AQVERO Cricket Auction: historical ICC Top 100 eligibility evidence
-- Run once in Supabase SQL Editor after the shared player-stats migration.
-- Evidence is accepted only after an authorized reviewer sets verification_status='verified'.
-- Nullable submitter IDs permit trusted imports from the Supabase SQL Editor.

alter table public.cricket_player_match_submissions alter column submitted_by drop not null;
alter table public.cricket_player_career_submissions alter column submitted_by drop not null;

create table if not exists public.cricket_icc_ranking_evidence (
  id uuid primary key default gen_random_uuid(),
  player_key text not null,
  player_name text not null check (char_length(trim(player_name)) between 1 and 100),
  country text not null check (char_length(trim(country)) between 1 and 60),
  ranking_format text not null check (ranking_format in ('Test','ODI','T20I')),
  ranking_role text not null check (ranking_role in ('Batting','Bowling','All-rounder')),
  rank integer not null check (rank between 1 and 100),
  ranked_on date not null,
  source_url text not null check (source_url ~ '^https?://'),
  source_title text,
  submitted_by uuid default auth.uid(),
  verification_status text not null default 'unverified'
    check (verification_status in ('unverified','verified','rejected')),
  reviewer_note text,
  created_at timestamptz not null default now(),
  verified_at timestamptz,
  check (submitted_by is null or submitted_by = auth.uid())
);
create index if not exists cricket_icc_ranking_evidence_player
  on public.cricket_icc_ranking_evidence (player_key, verification_status);
create index if not exists cricket_icc_ranking_evidence_lookup
  on public.cricket_icc_ranking_evidence (ranking_format, ranking_role, rank, ranked_on);

alter table public.cricket_icc_ranking_evidence enable row level security;
drop policy if exists "authenticated users read ICC ranking evidence" on public.cricket_icc_ranking_evidence;
create policy "authenticated users read ICC ranking evidence"
  on public.cricket_icc_ranking_evidence for select to authenticated
  using (verification_status = 'verified');
drop policy if exists "users submit own unverified ICC ranking evidence" on public.cricket_icc_ranking_evidence;
create policy "users submit own unverified ICC ranking evidence"
  on public.cricket_icc_ranking_evidence for insert to authenticated
  with check (submitted_by = auth.uid() and verification_status = 'unverified');
grant select, insert on public.cricket_icc_ranking_evidence to authenticated;
comment on table public.cricket_icc_ranking_evidence is
  'Historical ICC Top 100 appearances. Any Test/ODI/T20I batting, bowling or all-rounder ranking on any date qualifies once verified. Never treat current ranking as a requirement.';
