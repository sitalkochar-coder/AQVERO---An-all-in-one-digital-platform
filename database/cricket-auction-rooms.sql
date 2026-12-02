-- AQVERO Cricket Auction: optional Supabase Realtime room foundation
-- Run only after reviewing in the Supabase SQL Editor. Uses anon/authenticated access only through RLS.
create table if not exists public.cricket_auction_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique check (room_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  host_id uuid references auth.users(id) on delete set null,
  settings jsonb not null default '{}'::jsonb,
  status text not null default 'lobby' check (status in ('lobby','auction','finished')),
  created_at timestamptz not null default now()
);
create table if not exists public.cricket_auction_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.cricket_auction_rooms(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  team_name text not null check (char_length(team_name) between 1 and 30),
  joined_at timestamptz not null default now(),
  unique(room_id,user_id)
);
create table if not exists public.cricket_auction_events (
  id bigint generated always as identity primary key,
  room_id uuid not null references public.cricket_auction_rooms(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  event_type text not null check (event_type in ('bid','pass','sold','unsold','start','settings')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
alter table public.cricket_auction_rooms enable row level security;
alter table public.cricket_auction_members enable row level security;
alter table public.cricket_auction_events enable row level security;
-- Membership-scoped reads. Production write policies/RPCs should validate purse, turn order and auction state server-side.
create policy "members can read own rooms" on public.cricket_auction_rooms for select to authenticated
using (exists(select 1 from public.cricket_auction_members m where m.room_id=id and m.user_id=auth.uid()));
create policy "authenticated can create room" on public.cricket_auction_rooms for insert to authenticated with check (host_id=auth.uid());
create policy "members read room members" on public.cricket_auction_members for select to authenticated
using (exists(select 1 from public.cricket_auction_members m where m.room_id=room_id and m.user_id=auth.uid()));
create policy "users join as themselves" on public.cricket_auction_members for insert to authenticated with check (user_id=auth.uid());
create policy "room members read events" on public.cricket_auction_events for select to authenticated
using (exists(select 1 from public.cricket_auction_members m where m.room_id=room_id and m.user_id=auth.uid()));
alter publication supabase_realtime add table public.cricket_auction_rooms;
alter publication supabase_realtime add table public.cricket_auction_members;
alter publication supabase_realtime add table public.cricket_auction_events;
