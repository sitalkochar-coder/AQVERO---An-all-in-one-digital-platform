-- LEGACY FRAGMENT — this feed table is already included in database/cricket-auction-final.sql.
-- Do not run separately when using the consolidated final migration.
-- AQVERO automatic scorecard statistics feed
-- Safe additive migration. The scheduled GitHub workflow writes this table using
-- the Supabase service-role key; authenticated players can read synced aggregates.
create table if not exists public.cricket_player_stats_feed (
  player_key text not null,
  player_name text not null,
  country text not null,
  format text not null check (format in ('T20I','ODI','Test','IPL','IPL 2026')),
  stats jsonb not null check (jsonb_typeof(stats) = 'object'),
  matches integer not null default 0,
  source_name text not null default 'Cricsheet',
  source_url text not null,
  synced_at timestamptz not null default now(),
  primary key (player_key, format)
);
alter table public.cricket_player_stats_feed enable row level security;
drop policy if exists "authenticated users read automatic player stats" on public.cricket_player_stats_feed;
create policy "authenticated users read automatic player stats"
  on public.cricket_player_stats_feed for select to authenticated using (true);
grant select on public.cricket_player_stats_feed to authenticated;
comment on table public.cricket_player_stats_feed is
  'Automatically refreshed career aggregates from Cricsheet ball-by-ball scorecards. Coverage depends on available scorecards; not a complete official world-record database.';
