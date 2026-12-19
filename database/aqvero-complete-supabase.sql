-- AQVERO COMPLETE SUPABASE DATABASE BOOTSTRAP
-- Generated: 2026-12-19
--
-- PURPOSE
-- One ordered SQL script for the current AQVERO Supabase database features:
-- Cricket Auction multiplayer + current bidding/eligibility/statistics,
-- Price Tracker cloud watchlists, six-month personal-data retention,
-- and the community course catalogue.
--
-- TARGET: Supabase PostgreSQL ONLY.
-- This is NOT portable unchanged to Neon, vanilla PostgreSQL, Cloudflare D1,
-- Firebase or MySQL: it depends on Supabase Auth (auth.users/auth.uid()),
-- Supabase roles (anon/authenticated), and Supabase Realtime publication.
--
-- IMPORTANT
-- 1. Back up the target database before running this script.
-- 2. Enable Anonymous Sign-ins in Supabase Auth if Cricket Auction guests
--    are expected to use anonymous auth.
-- 3. Run in the Supabase SQL Editor as project owner.
-- 4. This installs schema and policies; it does NOT copy existing user data,
--    configure API secrets, create scheduled GitHub workers, or activate
--    external retailer price feeds.
-- 5. pg_cron retention jobs are intentionally left commented in the source
--    migration; enable the extension and schedule them separately only after
--    reviewing the retention policy.
-- 6. Realtime table publication requires Supabase's supabase_realtime
--    publication. The Cricket Auction base setup adds its tables if absent.
--
-- ORDER: base Cricket Auction schema -> shared player submissions -> ICC
-- evidence -> latest bid/pass logic -> post-2010 eligibility override ->
-- watchlists -> retention -> course submissions.
--
-- Existing standalone migration files remain the source-of-truth history.
-- This bootstrap is a convenience for a fresh/fully reconciled Supabase
-- project. Do not run the separate Cricket Auction migrations again after
-- this complete file unless applying a newer migration.


-- ============================================================================
-- SOURCE 1: database/cricket-auction-setup-safe.sql
-- ============================================================================

-- AQVERO Cricket Auction — consolidated safe Supabase setup
-- Includes room/lobby, shared bidding state, player picks, chat/editing, and current bid/pass/lot logic.
-- Intentionally does NOT enforce the post-2010 individual eligibility gate: the full directory remains selectable.
-- No scheduled deletion, pg_cron job, or personal auction-history storage is created.
-- Requires Supabase Auth; enable Anonymous Sign-ins in Authentication > Providers before testing.

-- AQVERO CRICKET AUCTION — COMPLETE SUPABASE SETUP
-- Single-file setup: rooms, shared auction engine, automatic stats feed, lobby editing/chat, premium bidding.
-- Run this entire file once in Supabase SQL Editor. It is designed to be re-runnable for safe policy/function updates.
-- Automatic Cricsheet coverage is incomplete by player/era/competition; missing records are not fabricated.


-- ============================================================================
-- SECTION 1: database/cricket-auction-rooms.sql
-- ============================================================================

-- AQVERO Cricket Auction rooms: secure lobby + Realtime foundation
-- Requires Supabase Auth. Enable Anonymous Sign-ins in Authentication -> Providers.
-- Room creation/joining happen through RPCs so clients cannot forge membership.
create table if not exists public.cricket_auction_rooms (
  id uuid primary key default gen_random_uuid(),
  room_code text not null unique check (room_code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  host_id uuid not null references auth.users(id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  status text not null default 'lobby' check (status in ('lobby','auction','finished')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.cricket_auction_members (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.cricket_auction_rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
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

create or replace function public.aqvero_cricket_is_member(p_room_id uuid)
returns boolean
language sql stable security definer
set search_path = public
as $$
  select exists (
    select 1 from public.cricket_auction_members m
    where m.room_id = p_room_id and m.user_id = auth.uid()
  );
$$;

drop policy if exists "cricket members read rooms" on public.cricket_auction_rooms;
create policy "cricket members read rooms" on public.cricket_auction_rooms
for select to authenticated using (public.aqvero_cricket_is_member(id));

drop policy if exists "cricket members read members" on public.cricket_auction_members;
create policy "cricket members read members" on public.cricket_auction_members
for select to authenticated using (public.aqvero_cricket_is_member(room_id));

drop policy if exists "cricket members read events" on public.cricket_auction_events;
create policy "cricket members read events" on public.cricket_auction_events
for select to authenticated using (public.aqvero_cricket_is_member(room_id));

create or replace function public.aqvero_cricket_create_room(
  p_room_code text,
  p_team_name text,
  p_settings jsonb default '{}'::jsonb
)
returns table(room_id uuid, room_code text)
language plpgsql security definer
set search_path = public
as $$
declare v_room_id uuid;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  if p_room_code !~ '^[A-HJ-NP-Z2-9]{6}$' then raise exception 'Invalid room code'; end if;
  if char_length(trim(p_team_name)) not between 1 and 30 then raise exception 'Team name must be 1-30 characters'; end if;
  insert into public.cricket_auction_rooms(room_code,host_id,settings)
  values (p_room_code,auth.uid(),coalesce(p_settings,'{}'::jsonb))
  returning id into v_room_id;
  insert into public.cricket_auction_members(room_id,user_id,team_name)
  values (v_room_id,auth.uid(),trim(p_team_name));
  return query select v_room_id,p_room_code;
end;
$$;

create or replace function public.aqvero_cricket_join_room(
  p_room_code text,
  p_team_name text
)
returns table(room_id uuid, room_code text, room_status text)
language plpgsql security definer
set search_path = public
as $$
declare v_room public.cricket_auction_rooms%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  if char_length(trim(p_team_name)) not between 1 and 30 then raise exception 'Team name must be 1-30 characters'; end if;
  select * into v_room from public.cricket_auction_rooms r
  where r.room_code = upper(trim(p_room_code)) for update;
  if not found then raise exception 'Room not found. Check the code.'; end if;
  if v_room.status <> 'lobby' then raise exception 'This auction has already started'; end if;
  insert into public.cricket_auction_members(room_id,user_id,team_name)
  values (v_room.id,auth.uid(),trim(p_team_name))
  on conflict on constraint cricket_auction_members_room_id_user_id_key do update set team_name=excluded.team_name;
  return query select v_room.id,v_room.room_code,v_room.status;
end;
$$;

create or replace function public.aqvero_cricket_start_room(p_room_id uuid)
returns void
language plpgsql security definer
set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  update public.cricket_auction_rooms
  set status='auction', updated_at=now()
  where id=p_room_id and host_id=auth.uid() and status='lobby';
  if not found then raise exception 'Only the room host can start this lobby'; end if;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),'start','{}'::jsonb);
end;
$$;

revoke all on function public.aqvero_cricket_is_member(uuid) from public, anon;
revoke all on function public.aqvero_cricket_create_room(text,text,jsonb) from public, anon;
revoke all on function public.aqvero_cricket_join_room(text,text) from public, anon;
revoke all on function public.aqvero_cricket_start_room(uuid) from public, anon;
grant execute on function public.aqvero_cricket_is_member(uuid) to authenticated;
grant execute on function public.aqvero_cricket_create_room(text,text,jsonb) to authenticated;
grant execute on function public.aqvero_cricket_join_room(text,text) to authenticated;
grant execute on function public.aqvero_cricket_start_room(uuid) to authenticated;

-- Add tables to Realtime publication safely (re-running this script is supported).
do $$
begin
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='cricket_auction_rooms') then
    alter publication supabase_realtime add table public.cricket_auction_rooms;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='cricket_auction_members') then
    alter publication supabase_realtime add table public.cricket_auction_members;
  end if;
  if not exists (select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='cricket_auction_events') then
    alter publication supabase_realtime add table public.cricket_auction_events;
  end if;
end $$;


-- ============================================================================
-- SECTION 2: database/cricket-auction-final.sql
-- ============================================================================

-- AQVERO Cricket Auction — shared multiplayer engine
-- The room/lobby schema is included in Section 1 above.
-- This script does not store completed personal history: each device keeps its last 10 in IndexedDB.
-- It adds the shared auction engine, live purse/squad state, pass support and one unsold-player return round.

do $$
begin
  if to_regclass('public.cricket_auction_rooms') is null
     or to_regclass('public.cricket_auction_members') is null
     or to_regclass('public.cricket_auction_events') is null then
    raise exception 'Run database/cricket-auction-rooms.sql first.';
  end if;
end $$;

drop policy if exists "public cricket lobbies discoverable" on public.cricket_auction_rooms;
create policy "public cricket lobbies discoverable" on public.cricket_auction_rooms
for select to authenticated using (status='lobby' and settings->>'visibility'='public');

create or replace function public.aqvero_cricket_join_room(p_room_code text,p_team_name text)
returns table(room_id uuid,room_code text,room_status text)
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare v_room public.cricket_auction_rooms%rowtype; member_count integer; team_limit integer;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  if char_length(trim(p_team_name)) not between 1 and 30 then raise exception 'Team name must be 1-30 characters'; end if;
  select * into v_room from public.cricket_auction_rooms r
  where r.room_code=upper(trim(p_room_code)) for update;
  if not found then raise exception 'Room not found. Check the code.'; end if;
  if v_room.status<>'lobby' then raise exception 'This auction has already started'; end if;
  if not exists(select 1 from public.cricket_auction_members m where m.room_id=v_room.id and m.user_id=auth.uid()) then
    select count(*) into member_count from public.cricket_auction_members m where m.room_id=v_room.id;
    team_limit:=coalesce(nullif(v_room.settings->>'team_count','')::integer,10);
    if team_limit not between 2 and 10 then raise exception 'Room team limit must be between 2 and 10'; end if;
    if member_count>=team_limit then raise exception 'This room is full'; end if;
  end if;
  insert into public.cricket_auction_members(room_id,user_id,team_name)
  values(v_room.id,auth.uid(),trim(p_team_name))
  on conflict on constraint cricket_auction_members_room_id_user_id_key do update set team_name=excluded.team_name;
  return query select v_room.id,v_room.room_code,v_room.status;
end $$;

revoke all on function public.aqvero_cricket_join_room(text,text) from public,anon;
grant execute on function public.aqvero_cricket_join_room(text,text) to authenticated;

create table if not exists public.cricket_auction_player_picks (
  room_id uuid not null references public.cricket_auction_rooms(id) on delete cascade,
  player_id integer not null,
  player_data jsonb not null,
  picked_by_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key(room_id,player_id)
);
alter table public.cricket_auction_player_picks enable row level security;
drop policy if exists "cricket members read player picks" on public.cricket_auction_player_picks;
create policy "cricket members read player picks" on public.cricket_auction_player_picks
for select to authenticated using (public.aqvero_cricket_is_member(room_id));
revoke all on table public.cricket_auction_player_picks from anon,public;
grant select on table public.cricket_auction_player_picks to authenticated;

create or replace function public.aqvero_cricket_pick_player(p_room_id uuid,p_player_id integer,p_player_data jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp as $$
declare r public.cricket_auction_rooms%rowtype; lim integer; n integer; inserted_count integer;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select * into r from public.cricket_auction_rooms where id=p_room_id for update;
  if not found or r.status<>'lobby' then raise exception 'Player selection is closed'; end if;
  if not public.aqvero_cricket_is_member(p_room_id) then raise exception 'You are not in this room'; end if;
  if p_player_id is null or p_player_data->>'name' is null or coalesce(nullif(p_player_data->>'id','')::integer,0)<>p_player_id then raise exception 'Invalid player'; end if;
  if coalesce(nullif(p_player_data->>'base_price','')::numeric,0) <>
     (case p_player_data->>'category'
       when 'GOAT' then 100000000 when 'Marquee' then 50000000 when 'Pro' then 20000000 when 'Platinum' then 20000000 when 'Gold' then 10000000
       when 'Silver' then 5000000 when 'Emerging' then 2000000 else -1 end) then
    raise exception 'Player category or fixed base price is invalid';
  end if;
  lim:=coalesce(nullif(r.settings->>'player_limit','')::integer,100);
  select count(*) into n from public.cricket_auction_player_picks where room_id=p_room_id;
  if n>=lim and not exists(select 1 from public.cricket_auction_player_picks where room_id=p_room_id and player_id=p_player_id) then
    raise exception 'The shared player pool has reached its limit';
  end if;
  insert into public.cricket_auction_player_picks(room_id,player_id,player_data,picked_by_user_id)
  values(p_room_id,p_player_id,p_player_data,auth.uid()) on conflict(room_id,player_id) do nothing;
  get diagnostics inserted_count=row_count;
  return jsonb_build_object('added',inserted_count=1,'already_selected',inserted_count=0);
end $$;

create or replace function public.aqvero_cricket_unpick_player(p_room_id uuid,p_player_id integer)
returns boolean language plpgsql security definer set search_path=public,pg_temp as $$
declare deleted_count integer; room_status text;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select status into room_status from public.cricket_auction_rooms where id=p_room_id for update;
  if room_status is distinct from 'lobby' then raise exception 'Player selection is closed'; end if;
  if not public.aqvero_cricket_is_member(p_room_id) then raise exception 'You are not in this room'; end if;
  delete from public.cricket_auction_player_picks
  where room_id=p_room_id and player_id=p_player_id and picked_by_user_id=auth.uid();
  get diagnostics deleted_count=row_count;
  return deleted_count=1;
end $$;

create table if not exists public.cricket_auction_state (
  room_id uuid primary key references public.cricket_auction_rooms(id) on delete cascade,
  state jsonb not null default '{}'::jsonb,
  version bigint not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.cricket_auction_state enable row level security;
drop policy if exists "cricket members read shared state" on public.cricket_auction_state;
create policy "cricket members read shared state" on public.cricket_auction_state
for select to authenticated using (public.aqvero_cricket_is_member(room_id));

revoke all on table public.cricket_auction_state from anon, public;
grant select on table public.cricket_auction_state to authenticated;

create or replace function public.aqvero_cricket_start_shared_auction(p_room_id uuid,p_lots jsonb)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  r public.cricket_auction_rooms%rowtype;
  m_count integer;
  team_rows jsonb;
  cfg jsonb;
  initial_state jsonb;
  purse_value numeric;
  squad_limit integer;
  seconds_value integer;
  selection_mode text;
  player_limit integer;
  team_limit integer;
  picked_count integer;
  lots_value jsonb;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select * into r from public.cricket_auction_rooms where id=p_room_id for update;
  if not found or r.host_id<>auth.uid() then raise exception 'Only the host can start this auction'; end if;
  if r.status<>'lobby' then raise exception 'Auction has already started'; end if;
  lots_value:=p_lots;
  cfg:=coalesce(r.settings,'{}'::jsonb);
  purse_value:=coalesce(nullif(cfg->>'purse','')::numeric,1000000000);
  squad_limit:=coalesce(nullif(cfg->>'squad_size','')::integer,15);
  seconds_value:=coalesce(nullif(cfg->>'bid_seconds','')::integer,10);
  selection_mode:=coalesce(cfg->>'selection_mode','random');
  player_limit:=coalesce(nullif(cfg->>'player_limit','')::integer,100);
  team_limit:=coalesce(nullif(cfg->>'team_count','')::integer,10);
  if purse_value<20000000 or squad_limit not between 11 and 25 or seconds_value not in (5,10,15,20) or player_limit not between 1 and 1000 or team_limit not between 2 and 10 or selection_mode not in ('random','group') then
    raise exception 'Room settings are invalid';
  end if;

  if selection_mode='group' then
    select count(*) into picked_count from public.cricket_auction_player_picks where room_id=p_room_id;
    if picked_count<1 or picked_count>player_limit then raise exception 'Add at least one player to the lobby pool (maximum %; currently %)',player_limit,picked_count; end if;
    select jsonb_agg(player_data order by random()) into lots_value from public.cricket_auction_player_picks where room_id=p_room_id;
  end if;
  if lots_value is null or jsonb_typeof(lots_value)<>'array' then raise exception 'Player pool must be a JSON array'; end if;
  if jsonb_array_length(lots_value)<1 or jsonb_array_length(lots_value)>player_limit then raise exception 'Player pool must contain between 1 and % players',player_limit; end if;
  if exists(
    select 1 from jsonb_array_elements(lots_value) as p(value)
    where coalesce(p.value->>'name','')=''
       or coalesce(nullif(p.value->>'id','')::integer,0)<=0
       or coalesce(nullif(p.value->>'base_price','')::numeric,0) <>
          (case p.value->>'category'
            when 'GOAT' then 100000000 when 'Marquee' then 50000000 when 'Pro' then 20000000 when 'Platinum' then 20000000 when 'Gold' then 10000000
            when 'Silver' then 5000000 when 'Emerging' then 2000000 else -1 end)
  ) then raise exception 'Player pool contains invalid player data or base prices'; end if;
  if (select count(*) from jsonb_array_elements(lots_value)) <>
     (select count(distinct value->>'id') from jsonb_array_elements(lots_value) as x(value)) then
    raise exception 'A player cannot appear more than once in the auction pool';
  end if;

  select count(*) into m_count from public.cricket_auction_members where room_id=p_room_id;
  if m_count<1 then raise exception 'At least one team must be in the lobby before starting'; end if;
  if m_count>team_limit then raise exception 'Room has more teams than configured'; end if;
  if m_count>10 then raise exception 'A room can have at most 10 teams'; end if;

  select jsonb_agg(
    jsonb_build_object(
      'user_id',m.user_id,'name',m.team_name,
      'emoji',(array['🦁','🐯','🐼','🦊','🐸','🐵','🐧','🐨','🐺','🦄'])[((m.team_no-1)%10)+1],
      'remaining',purse_value,'squad','[]'::jsonb,'fines',0,'spent',0
    ) order by m.team_no
  ) into team_rows
  from (select cm.*,row_number() over(order by cm.joined_at,cm.user_id) as team_no from public.cricket_auction_members cm where cm.room_id=p_room_id) m;

  initial_state:=jsonb_build_object(
    'status','auction','host_id',auth.uid(),'round',1,'lots',lots_value,'index',0,
    'current_bid',0,'leader_user_id',null,'bid_count',0,'passed_user_ids','[]'::jsonb,
    'unsold_lots','[]'::jsonb,
    'starts_at',(now()+interval '5 seconds')::text,
    'deadline_at',(now()+interval '5 seconds'+make_interval(secs=>seconds_value))::text,
    'teams',team_rows,'bid_history','[]'::jsonb,
    'settings',jsonb_build_object(
      'purse',purse_value,'squad_size',squad_limit,'bid_seconds',seconds_value,
      'fine_enabled',coalesce((cfg->>'fine_enabled')::boolean,true),
      'format',coalesce(cfg->>'format','T20I'),
      'player_limit',player_limit,'selection_mode',selection_mode,
      'increments',jsonb_build_array(2500000,5000000,10000000),
      'minimum_reserve_per_slot',2000000
    )
  );

  insert into public.cricket_auction_state(room_id,state)
  values(p_room_id,initial_state)
  on conflict(room_id) do update
    set state=excluded.state,version=public.cricket_auction_state.version+1,updated_at=now();

  update public.cricket_auction_rooms set status='auction',updated_at=now() where id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),'start',jsonb_build_object('lots',jsonb_array_length(lots_value),'format',cfg->>'format'));
  return initial_state;
end;
$$;

create or replace function public.aqvero_cricket_shared_bid(p_room_id uuid,p_increment numeric)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  s jsonb; teams jsonb; t jsonb; idx integer; bid_count integer;
  bid_value numeric; base_value numeric; fine_value numeric:=0;
  reserve_slots integer; team_index integer:=-1; i integer;
  deadline_value timestamptz; seconds_value integer; lot jsonb;
  history_value jsonb; passed jsonb;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null then raise exception 'Auction has not started'; end if;
  if s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;

  teams:=s->'teams';
  for i in 0..jsonb_array_length(teams)-1 loop
    if teams->i->>'user_id'=auth.uid()::text then team_index:=i; exit; end if;
  end loop;
  if team_index<0 then raise exception 'You are not a participant in this auction'; end if;
  passed:=coalesce(s->'passed_user_ids','[]'::jsonb);

  t:=teams->team_index;
  if s->>'leader_user_id'=auth.uid()::text then raise exception 'You are currently leading. You can bid again after another team outbids you'; end if;
  idx:=(s->>'index')::integer;
  lot:=s->'lots'->idx;
  if lot is null then raise exception 'No active player'; end if;
  if jsonb_array_length(coalesce(t->'squad','[]'::jsonb)) >= (s->'settings'->>'squad_size')::integer then
    raise exception 'Your squad is full';
  end if;

  if nullif(s->>'deadline_at','') is not null and now()>=(s->>'deadline_at')::timestamptz then raise exception 'Bidding time has expired'; end if;
  bid_count:=coalesce((s->>'bid_count')::integer,0);
  base_value:=coalesce(nullif(lot->>'base_price','')::numeric,2000000);
  if bid_count=0 then
    if p_increment<>0 then raise exception 'The opening bid must be the fixed base price'; end if;
    bid_value:=base_value;
  else
    if (lot->>'category'='GOAT' and p_increment not in (20000000,50000000,100000000))
       or (lot->>'category'='Marquee' and p_increment not in (10000000,20000000,50000000))
       or (lot->>'category'='Pro' and p_increment not in (5000000,10000000,20000000))
       or (lot->>'category' not in ('GOAT','Marquee','Pro') and p_increment not in (2500000,5000000,10000000)) then
      raise exception 'Choose a valid increment for this player category';
    end if;
    bid_value:=(s->>'current_bid')::numeric+p_increment;
    deadline_value:=nullif(s->>'deadline_at','')::timestamptz;
    if coalesce((s->'settings'->>'fine_enabled')::boolean,true)
       and deadline_value is not null and now()>=deadline_value-interval '3 seconds' then
      fine_value:=p_increment*0.20;
    end if;
  end if;

  reserve_slots:=greatest(0, (s->'settings'->>'squad_size')::integer - jsonb_array_length(coalesce(t->'squad','[]'::jsonb)) - 1);
  if (t->>'remaining')::numeric < bid_value+fine_value+(reserve_slots*2000000) then
    raise exception 'Bid blocked: keep ₹20L for every remaining squad slot, plus any late-bid fine';
  end if;

  t:=jsonb_set(t,'{remaining}',to_jsonb((t->>'remaining')::numeric-fine_value),true);
  t:=jsonb_set(t,'{fines}',to_jsonb(coalesce((t->>'fines')::numeric,0)+fine_value),true);
  teams:=jsonb_set(teams,array[team_index::text],t,true);
  seconds_value:=(s->'settings'->>'bid_seconds')::integer;
  s:=jsonb_set(s,'{teams}',teams,true);
  s:=jsonb_set(s,'{current_bid}',to_jsonb(bid_value),true);
  s:=jsonb_set(s,'{leader_user_id}',to_jsonb(auth.uid()::text),true);
  s:=jsonb_set(s,'{bid_count}',to_jsonb(bid_count+1),true);
  s:=jsonb_set(s,'{passed_user_ids}','[]'::jsonb,true);
  s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds_value))::text),true);
  history_value:=coalesce(s->'bid_history','[]'::jsonb)||jsonb_build_array(
    jsonb_build_object('user_id',auth.uid(),'team',t->>'name','emoji',coalesce(t->>'emoji','🏏'),'amount',bid_value,'fine',fine_value,'at',now())
  );
  s:=jsonb_set(s,'{bid_history}',history_value,true);

  update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),'bid',jsonb_build_object('amount',bid_value,'fine',fine_value));
  return s;
end;
$$;

create or replace function public.aqvero_cricket_shared_pass(p_room_id uuid)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  s jsonb; teams jsonb; i integer; is_member boolean:=false; passed jsonb;
  eligible_count integer:=0; passed_count integer:=0; leader text;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null or s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;
  teams:=s->'teams'; leader:=s->>'leader_user_id';
  for i in 0..jsonb_array_length(teams)-1 loop
    if teams->i->>'user_id'=auth.uid()::text then is_member:=true; end if;
    if teams->i->>'user_id' is distinct from leader then eligible_count:=eligible_count+1; end if;
  end loop;
  if not is_member then raise exception 'You are not a participant in this auction'; end if;
  if leader=auth.uid()::text then raise exception 'The highest bidder cannot pass'; end if;
  passed:=coalesce(s->'passed_user_ids','[]'::jsonb);
  if not (passed @> jsonb_build_array(auth.uid()::text)) then
    passed:=passed||jsonb_build_array(auth.uid()::text);
    s:=jsonb_set(s,'{passed_user_ids}',passed,true);
    insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
    values(p_room_id,auth.uid(),'pass',jsonb_build_object('lot_index',(s->>'index')::integer));
  end if;
  select count(*) into passed_count from jsonb_array_elements_text(passed) as x(uid)
    where exists(select 1 from jsonb_array_elements(teams) as t(team) where t.team->>'user_id'=x.uid)
      and x.uid is distinct from leader;
  if eligible_count>0 and passed_count>=eligible_count then
    s:=jsonb_set(s,'{deadline_at}',to_jsonb(now()::text),true);
  end if;
  update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
  return s;
end;
$$;

create or replace function public.aqvero_cricket_close_lot(p_room_id uuid)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  s jsonb; teams jsonb; idx integer; leader text; i integer; t jsonb; lot jsonb;
  next_idx integer; closing_bid numeric; unsold jsonb; round_no integer;
  seconds_value integer; event_name text; winning_team text;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null or s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;
  if not exists(select 1 from jsonb_array_elements(coalesce(s->'teams','[]'::jsonb)) as x(team) where x.team->>'user_id'=auth.uid()::text) then
    raise exception 'Only auction participants can advance the lot';
  end if;
  if nullif(s->>'deadline_at','') is not null and now()<(s->>'deadline_at')::timestamptz then
    raise exception 'Bidding timer has not expired';
  end if;

  idx:=(s->>'index')::integer;
  lot:=s->'lots'->idx;
  leader:=s->>'leader_user_id';
  closing_bid:=coalesce((s->>'current_bid')::numeric,0);
  teams:=s->'teams';
  unsold:=coalesce(s->'unsold_lots','[]'::jsonb);
  round_no:=coalesce((s->>'round')::integer,1);

  winning_team:=null;
  if leader is not null and leader<>'null' then
    for i in 0..jsonb_array_length(teams)-1 loop
      t:=teams->i;
      if t->>'user_id'=leader then
        if (t->>'remaining')::numeric<closing_bid then raise exception 'Winning team no longer has enough purse'; end if;
        winning_team:=t->>'name';
        t:=jsonb_set(t,'{remaining}',to_jsonb((t->>'remaining')::numeric-closing_bid),true);
        t:=jsonb_set(t,'{spent}',to_jsonb(coalesce((t->>'spent')::numeric,0)+closing_bid),true);
        t:=jsonb_set(t,'{squad}',coalesce(t->'squad','[]'::jsonb)||jsonb_build_array(jsonb_build_object('player',lot,'price',closing_bid)),true);
        teams:=jsonb_set(teams,array[i::text],t,true);
        exit;
      end if;
    end loop;
    event_name:='sold';
  else
    if round_no=1 then unsold:=unsold||jsonb_build_array(lot); end if;
    event_name:='unsold';
  end if;

  s:=jsonb_set(s,'{last_lot_result}',jsonb_build_object('player',lot->>'name','base_price',coalesce((lot->>'base_price')::numeric,0),'final_bid',case when event_name='sold' then closing_bid else 0 end,'status',event_name,'sold_to',winning_team,'round',round_no),true);
  next_idx:=idx+1;
  s:=jsonb_set(s,'{teams}',teams,true);
  s:=jsonb_set(s,'{unsold_lots}',unsold,true);
  s:=jsonb_set(s,'{current_bid}','0'::jsonb,true);
  s:=jsonb_set(s,'{leader_user_id}','null'::jsonb,true);
  s:=jsonb_set(s,'{bid_count}','0'::jsonb,true);
  s:=jsonb_set(s,'{passed_user_ids}','[]'::jsonb,true);
  seconds_value:=(s->'settings'->>'bid_seconds')::integer;

  if next_idx>=jsonb_array_length(s->'lots') then
    if round_no=1 and jsonb_array_length(unsold)>0 then
      s:=jsonb_set(s,'{round}','2'::jsonb,true);
      s:=jsonb_set(s,'{lots}',unsold,true);
      s:=jsonb_set(s,'{unsold_lots}','[]'::jsonb,true);
      s:=jsonb_set(s,'{index}','0'::jsonb,true);
      s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds_value))::text),true);
    else
      s:=jsonb_set(s,'{index}',to_jsonb(next_idx),true);
      s:=jsonb_set(s,'{status}','"finished"'::jsonb,true);
      s:=jsonb_set(s,'{deadline_at}','null'::jsonb,true);
      update public.cricket_auction_rooms set status='finished',updated_at=now() where id=p_room_id;
    end if;
  else
    s:=jsonb_set(s,'{index}',to_jsonb(next_idx),true);
    s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds_value))::text),true);
  end if;

  update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),event_name,jsonb_build_object('player',lot->>'name','price',closing_bid,'round',round_no));
  if s->>'status'='finished' then
    insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
    values(p_room_id,auth.uid(),'settings',jsonb_build_object('completed',true,'rounds',round_no));
  end if;
  return s;
end;
$$;

create or replace function public.aqvero_cricket_end_shared_auction(p_room_id uuid)
returns jsonb
language plpgsql
security definer
set search_path=public,pg_temp
as $$
declare s jsonb;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null or s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;
  if not exists(select 1 from public.cricket_auction_rooms where id=p_room_id and host_id=auth.uid()) then
    raise exception 'Only the host can close the auction';
  end if;
  s:=jsonb_set(s,'{status}','"finished"'::jsonb,true);
  s:=jsonb_set(s,'{deadline_at}','null'::jsonb,true);
  s:=jsonb_set(s,'{ended_early}','true'::jsonb,true);
  update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
  update public.cricket_auction_rooms set status='finished',updated_at=now() where id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),'settings',jsonb_build_object('completed',true,'ended_early',true,'rounds',coalesce((s->>'round')::integer,1)));
  return s;
end;
$$;

revoke all on function public.aqvero_cricket_pick_player(uuid,integer,jsonb) from public,anon;
revoke all on function public.aqvero_cricket_unpick_player(uuid,integer) from public,anon;
grant execute on function public.aqvero_cricket_pick_player(uuid,integer,jsonb) to authenticated;
grant execute on function public.aqvero_cricket_unpick_player(uuid,integer) to authenticated;
revoke all on function public.aqvero_cricket_start_shared_auction(uuid,jsonb) from public,anon;
revoke all on function public.aqvero_cricket_shared_bid(uuid,numeric) from public,anon;
revoke all on function public.aqvero_cricket_shared_pass(uuid) from public,anon;
revoke all on function public.aqvero_cricket_close_lot(uuid) from public,anon;
revoke all on function public.aqvero_cricket_end_shared_auction(uuid) from public,anon;
grant execute on function public.aqvero_cricket_start_shared_auction(uuid,jsonb) to authenticated;
grant execute on function public.aqvero_cricket_shared_bid(uuid,numeric) to authenticated;
grant execute on function public.aqvero_cricket_shared_pass(uuid) to authenticated;
grant execute on function public.aqvero_cricket_close_lot(uuid) to authenticated;
grant execute on function public.aqvero_cricket_end_shared_auction(uuid) to authenticated;

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='cricket_auction_player_picks') then
    alter publication supabase_realtime add table public.cricket_auction_player_picks;
  end if;
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='cricket_auction_state') then
    alter publication supabase_realtime add table public.cricket_auction_state;
  end if;
end $$;

-- Personal auction history is intentionally NOT written to Supabase.
-- Each participant's browser stores their own latest 10 completed auctions in IndexedDB.


-- ============================================================================
-- SECTION 3: games/cricket-auction/database/20261203_automatic_player_stats_feed.sql
-- ============================================================================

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


-- ============================================================================
-- SECTION 4: games/cricket-auction/database/20261204_lobby_chat_and_editing.sql
-- ============================================================================

-- AQVERO Cricket Auction: lobby editing and room chat
-- Apply once in Supabase SQL Editor after the multiplayer room schema.

alter table public.cricket_auction_events
  drop constraint if exists cricket_auction_events_event_type_check;
alter table public.cricket_auction_events
  add constraint cricket_auction_events_event_type_check
  check (event_type in ('bid','pass','sold','unsold','start','settings','chat'));

drop policy if exists "cricket members send chat" on public.cricket_auction_events;
create policy "cricket members send chat" on public.cricket_auction_events
for insert to authenticated
with check (
  public.aqvero_cricket_is_member(room_id)
  and actor_id = auth.uid()
  and event_type = 'chat'
);
grant insert on public.cricket_auction_events to authenticated;

drop policy if exists "members edit own lobby name" on public.cricket_auction_members;
create policy "members edit own lobby name" on public.cricket_auction_members
for update to authenticated
using (user_id = auth.uid() and public.aqvero_cricket_is_member(room_id))
with check (user_id = auth.uid() and public.aqvero_cricket_is_member(room_id));
grant update (team_name) on public.cricket_auction_members to authenticated;

drop policy if exists "hosts edit lobby settings" on public.cricket_auction_rooms;
create policy "hosts edit lobby settings" on public.cricket_auction_rooms
for update to authenticated
using (host_id = auth.uid() and status = 'lobby')
with check (host_id = auth.uid() and status = 'lobby');
grant update (settings) on public.cricket_auction_rooms to authenticated;


-- ============================================================================
-- SECTION 5: games/cricket-auction/database/20261205_premium_auction_bidding.sql
-- ============================================================================

-- AQVERO Cricket Auction: reversible pass, all-pass auto-close and compact lot outcome
-- Run this migration once in the Supabase SQL Editor.
begin;
create or replace function public.aqvero_cricket_shared_bid(p_room_id uuid,p_increment numeric)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  s jsonb; teams jsonb; t jsonb; idx integer; bid_count integer;
  bid_value numeric; base_value numeric; fine_value numeric:=0;
  reserve_slots integer; team_index integer:=-1; i integer;
  deadline_value timestamptz; seconds_value integer; lot jsonb;
  history_value jsonb; passed jsonb;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null then raise exception 'Auction has not started'; end if;
  if s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;

  teams:=s->'teams';
  for i in 0..jsonb_array_length(teams)-1 loop
    if teams->i->>'user_id'=auth.uid()::text then team_index:=i; exit; end if;
  end loop;
  if team_index<0 then raise exception 'You are not a participant in this auction'; end if;
  passed:=coalesce(s->'passed_user_ids','[]'::jsonb);

  t:=teams->team_index;
  if s->>'leader_user_id'=auth.uid()::text then raise exception 'You are currently leading. You can bid again after another team outbids you'; end if;
  idx:=(s->>'index')::integer;
  lot:=s->'lots'->idx;
  if lot is null then raise exception 'No active player'; end if;
  if jsonb_array_length(coalesce(t->'squad','[]'::jsonb)) >= (s->'settings'->>'squad_size')::integer then
    raise exception 'Your squad is full';
  end if;

  if nullif(s->>'deadline_at','') is not null and now()>=(s->>'deadline_at')::timestamptz then raise exception 'Bidding time has expired'; end if;
  bid_count:=coalesce((s->>'bid_count')::integer,0);
  base_value:=coalesce(nullif(lot->>'base_price','')::numeric,2000000);
  if bid_count=0 then
    if p_increment<>0 then raise exception 'The opening bid must be the fixed base price'; end if;
    bid_value:=base_value;
  else
    if (lot->>'category'='GOAT' and p_increment not in (20000000,50000000,100000000))
       or (lot->>'category'='Marquee' and p_increment not in (10000000,20000000,50000000))
       or (lot->>'category'='Pro' and p_increment not in (5000000,10000000,20000000))
       or (lot->>'category' not in ('GOAT','Marquee','Pro') and p_increment not in (2500000,5000000,10000000)) then
      raise exception 'Choose a valid increment for this player category';
    end if;
    bid_value:=(s->>'current_bid')::numeric+p_increment;
    deadline_value:=nullif(s->>'deadline_at','')::timestamptz;
    if coalesce((s->'settings'->>'fine_enabled')::boolean,true)
       and deadline_value is not null and now()>=deadline_value-interval '3 seconds' then
      fine_value:=p_increment*0.20;
    end if;
  end if;

  reserve_slots:=greatest(0, (s->'settings'->>'squad_size')::integer - jsonb_array_length(coalesce(t->'squad','[]'::jsonb)) - 1);
  if (t->>'remaining')::numeric < bid_value+fine_value+(reserve_slots*2000000) then
    raise exception 'Bid blocked: keep ₹20L for every remaining squad slot, plus any late-bid fine';
  end if;

  t:=jsonb_set(t,'{remaining}',to_jsonb((t->>'remaining')::numeric-fine_value),true);
  t:=jsonb_set(t,'{fines}',to_jsonb(coalesce((t->>'fines')::numeric,0)+fine_value),true);
  teams:=jsonb_set(teams,array[team_index::text],t,true);
  seconds_value:=(s->'settings'->>'bid_seconds')::integer;
  s:=jsonb_set(s,'{teams}',teams,true);
  s:=jsonb_set(s,'{current_bid}',to_jsonb(bid_value),true);
  s:=jsonb_set(s,'{leader_user_id}',to_jsonb(auth.uid()::text),true);
  s:=jsonb_set(s,'{bid_count}',to_jsonb(bid_count+1),true);
  s:=jsonb_set(s,'{passed_user_ids}','[]'::jsonb,true);
  s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds_value))::text),true);
  history_value:=coalesce(s->'bid_history','[]'::jsonb)||jsonb_build_array(
    jsonb_build_object('user_id',auth.uid(),'team',t->>'name','emoji',coalesce(t->>'emoji','🏏'),'amount',bid_value,'fine',fine_value,'at',now())
  );
  s:=jsonb_set(s,'{bid_history}',history_value,true);

  update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),'bid',jsonb_build_object('amount',bid_value,'fine',fine_value));
  return s;
end;
$$;

create or replace function public.aqvero_cricket_shared_pass(p_room_id uuid)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  s jsonb; teams jsonb; i integer; is_member boolean:=false; passed jsonb;
  eligible_count integer:=0; passed_count integer:=0; leader text;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null or s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;
  teams:=s->'teams'; leader:=s->>'leader_user_id';
  for i in 0..jsonb_array_length(teams)-1 loop
    if teams->i->>'user_id'=auth.uid()::text then is_member:=true; end if;
    if teams->i->>'user_id' is distinct from leader then eligible_count:=eligible_count+1; end if;
  end loop;
  if not is_member then raise exception 'You are not a participant in this auction'; end if;
  if leader=auth.uid()::text then raise exception 'The highest bidder cannot pass'; end if;
  passed:=coalesce(s->'passed_user_ids','[]'::jsonb);
  if not (passed @> jsonb_build_array(auth.uid()::text)) then
    passed:=passed||jsonb_build_array(auth.uid()::text);
    s:=jsonb_set(s,'{passed_user_ids}',passed,true);
    insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
    values(p_room_id,auth.uid(),'pass',jsonb_build_object('lot_index',(s->>'index')::integer));
  end if;
  select count(*) into passed_count from jsonb_array_elements_text(passed) as x(uid)
    where exists(select 1 from jsonb_array_elements(teams) as t(team) where t.team->>'user_id'=x.uid)
      and x.uid is distinct from leader;
  if eligible_count>0 and passed_count>=eligible_count then
    s:=jsonb_set(s,'{deadline_at}',to_jsonb(now()::text),true);
  end if;
  update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
  return s;
end;
$$;

create or replace function public.aqvero_cricket_close_lot(p_room_id uuid)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  s jsonb; teams jsonb; idx integer; leader text; i integer; t jsonb; lot jsonb;
  next_idx integer; closing_bid numeric; unsold jsonb; round_no integer;
  seconds_value integer; event_name text; winning_team text;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null or s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;
  if not exists(select 1 from jsonb_array_elements(coalesce(s->'teams','[]'::jsonb)) as x(team) where x.team->>'user_id'=auth.uid()::text) then
    raise exception 'Only auction participants can advance the lot';
  end if;
  if nullif(s->>'deadline_at','') is not null and now()<(s->>'deadline_at')::timestamptz then
    raise exception 'Bidding timer has not expired';
  end if;

  idx:=(s->>'index')::integer;
  lot:=s->'lots'->idx;
  leader:=s->>'leader_user_id';
  closing_bid:=coalesce((s->>'current_bid')::numeric,0);
  teams:=s->'teams';
  unsold:=coalesce(s->'unsold_lots','[]'::jsonb);
  round_no:=coalesce((s->>'round')::integer,1);

  winning_team:=null;
  if leader is not null and leader<>'null' then
    for i in 0..jsonb_array_length(teams)-1 loop
      t:=teams->i;
      if t->>'user_id'=leader then
        if (t->>'remaining')::numeric<closing_bid then raise exception 'Winning team no longer has enough purse'; end if;
        winning_team:=t->>'name';
        t:=jsonb_set(t,'{remaining}',to_jsonb((t->>'remaining')::numeric-closing_bid),true);
        t:=jsonb_set(t,'{spent}',to_jsonb(coalesce((t->>'spent')::numeric,0)+closing_bid),true);
        t:=jsonb_set(t,'{squad}',coalesce(t->'squad','[]'::jsonb)||jsonb_build_array(jsonb_build_object('player',lot,'price',closing_bid)),true);
        teams:=jsonb_set(teams,array[i::text],t,true);
        exit;
      end if;
    end loop;
    event_name:='sold';
  else
    if round_no=1 then unsold:=unsold||jsonb_build_array(lot); end if;
    event_name:='unsold';
  end if;

  s:=jsonb_set(s,'{last_lot_result}',jsonb_build_object('player',lot->>'name','base_price',coalesce((lot->>'base_price')::numeric,0),'final_bid',case when event_name='sold' then closing_bid else 0 end,'status',event_name,'sold_to',winning_team,'round',round_no),true);
  next_idx:=idx+1;
  s:=jsonb_set(s,'{teams}',teams,true);
  s:=jsonb_set(s,'{unsold_lots}',unsold,true);
  s:=jsonb_set(s,'{current_bid}','0'::jsonb,true);
  s:=jsonb_set(s,'{leader_user_id}','null'::jsonb,true);
  s:=jsonb_set(s,'{bid_count}','0'::jsonb,true);
  s:=jsonb_set(s,'{passed_user_ids}','[]'::jsonb,true);
  seconds_value:=(s->'settings'->>'bid_seconds')::integer;

  if next_idx>=jsonb_array_length(s->'lots') then
    if round_no=1 and jsonb_array_length(unsold)>0 then
      s:=jsonb_set(s,'{round}','2'::jsonb,true);
      s:=jsonb_set(s,'{lots}',unsold,true);
      s:=jsonb_set(s,'{unsold_lots}','[]'::jsonb,true);
      s:=jsonb_set(s,'{index}','0'::jsonb,true);
      s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds_value))::text),true);
    else
      s:=jsonb_set(s,'{index}',to_jsonb(next_idx),true);
      s:=jsonb_set(s,'{status}','"finished"'::jsonb,true);
      s:=jsonb_set(s,'{deadline_at}','null'::jsonb,true);
      update public.cricket_auction_rooms set status='finished',updated_at=now() where id=p_room_id;
    end if;
  else
    s:=jsonb_set(s,'{index}',to_jsonb(next_idx),true);
    s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds_value))::text),true);
  end if;

  update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),event_name,jsonb_build_object('player',lot->>'name','price',closing_bid,'round',round_no));
  if s->>'status'='finished' then
    insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
    values(p_room_id,auth.uid(),'settings',jsonb_build_object('completed',true,'rounds',round_no));
  end if;
  return s;
end;
$$;


-- ============================================================================
-- SOURCE 2: games/cricket-auction/database/20261203_shared_player_stats.sql
-- ============================================================================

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


-- ============================================================================
-- SOURCE 3: games/cricket-auction/database/20261203_icc_ranking_eligibility.sql
-- ============================================================================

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


-- ============================================================================
-- SOURCE 4: games/cricket-auction/database/20261205_premium_auction_bidding.sql
-- ============================================================================

-- AQVERO Cricket Auction: reversible pass, all-pass auto-close and compact lot outcome
-- Run this migration once in the Supabase SQL Editor.
begin;
create or replace function public.aqvero_cricket_shared_bid(p_room_id uuid,p_increment numeric)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  s jsonb; teams jsonb; t jsonb; idx integer; bid_count integer;
  bid_value numeric; base_value numeric; fine_value numeric:=0;
  reserve_slots integer; team_index integer:=-1; i integer;
  deadline_value timestamptz; seconds_value integer; lot jsonb;
  history_value jsonb; passed jsonb;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null then raise exception 'Auction has not started'; end if;
  if s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;

  teams:=s->'teams';
  for i in 0..jsonb_array_length(teams)-1 loop
    if teams->i->>'user_id'=auth.uid()::text then team_index:=i; exit; end if;
  end loop;
  if team_index<0 then raise exception 'You are not a participant in this auction'; end if;
  passed:=coalesce(s->'passed_user_ids','[]'::jsonb);

  t:=teams->team_index;
  if s->>'leader_user_id'=auth.uid()::text then raise exception 'You are currently leading. You can bid again after another team outbids you'; end if;
  idx:=(s->>'index')::integer;
  lot:=s->'lots'->idx;
  if lot is null then raise exception 'No active player'; end if;
  if jsonb_array_length(coalesce(t->'squad','[]'::jsonb)) >= (s->'settings'->>'squad_size')::integer then
    raise exception 'Your squad is full';
  end if;

  if nullif(s->>'deadline_at','') is not null and now()>=(s->>'deadline_at')::timestamptz then raise exception 'Bidding time has expired'; end if;
  bid_count:=coalesce((s->>'bid_count')::integer,0);
  base_value:=coalesce(nullif(lot->>'base_price','')::numeric,2000000);
  if bid_count=0 then
    if p_increment<>0 then raise exception 'The opening bid must be the fixed base price'; end if;
    bid_value:=base_value;
  else
    if (lot->>'category'='GOAT' and p_increment not in (20000000,50000000,100000000))
       or (lot->>'category'='Marquee' and p_increment not in (10000000,20000000,50000000))
       or (lot->>'category'='Pro' and p_increment not in (5000000,10000000,20000000))
       or (lot->>'category' not in ('GOAT','Marquee','Pro') and p_increment not in (2500000,5000000,10000000)) then
      raise exception 'Choose a valid increment for this player category';
    end if;
    bid_value:=(s->>'current_bid')::numeric+p_increment;
    deadline_value:=nullif(s->>'deadline_at','')::timestamptz;
    if coalesce((s->'settings'->>'fine_enabled')::boolean,true)
       and deadline_value is not null and now()>=deadline_value-interval '3 seconds' then
      fine_value:=p_increment*0.20;
    end if;
  end if;

  reserve_slots:=greatest(0, (s->'settings'->>'squad_size')::integer - jsonb_array_length(coalesce(t->'squad','[]'::jsonb)) - 1);
  if (t->>'remaining')::numeric < bid_value+fine_value+(reserve_slots*2000000) then
    raise exception 'Bid blocked: keep ₹20L for every remaining squad slot, plus any late-bid fine';
  end if;

  t:=jsonb_set(t,'{remaining}',to_jsonb((t->>'remaining')::numeric-fine_value),true);
  t:=jsonb_set(t,'{fines}',to_jsonb(coalesce((t->>'fines')::numeric,0)+fine_value),true);
  teams:=jsonb_set(teams,array[team_index::text],t,true);
  seconds_value:=(s->'settings'->>'bid_seconds')::integer;
  s:=jsonb_set(s,'{teams}',teams,true);
  s:=jsonb_set(s,'{current_bid}',to_jsonb(bid_value),true);
  s:=jsonb_set(s,'{leader_user_id}',to_jsonb(auth.uid()::text),true);
  s:=jsonb_set(s,'{bid_count}',to_jsonb(bid_count+1),true);
  s:=jsonb_set(s,'{passed_user_ids}','[]'::jsonb,true);
  s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds_value))::text),true);
  history_value:=coalesce(s->'bid_history','[]'::jsonb)||jsonb_build_array(
    jsonb_build_object('user_id',auth.uid(),'team',t->>'name','emoji',coalesce(t->>'emoji','🏏'),'amount',bid_value,'fine',fine_value,'at',now())
  );
  s:=jsonb_set(s,'{bid_history}',history_value,true);

  update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),'bid',jsonb_build_object('amount',bid_value,'fine',fine_value));
  return s;
end;
$$;

create or replace function public.aqvero_cricket_shared_pass(p_room_id uuid)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  s jsonb; teams jsonb; i integer; is_member boolean:=false; passed jsonb;
  eligible_count integer:=0; passed_count integer:=0; leader text;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null or s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;
  teams:=s->'teams'; leader:=s->>'leader_user_id';
  for i in 0..jsonb_array_length(teams)-1 loop
    if teams->i->>'user_id'=auth.uid()::text then is_member:=true; end if;
    if teams->i->>'user_id' is distinct from leader then eligible_count:=eligible_count+1; end if;
  end loop;
  if not is_member then raise exception 'You are not a participant in this auction'; end if;
  if leader=auth.uid()::text then raise exception 'The highest bidder cannot pass'; end if;
  passed:=coalesce(s->'passed_user_ids','[]'::jsonb);
  if not (passed @> jsonb_build_array(auth.uid()::text)) then
    passed:=passed||jsonb_build_array(auth.uid()::text);
    s:=jsonb_set(s,'{passed_user_ids}',passed,true);
    insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
    values(p_room_id,auth.uid(),'pass',jsonb_build_object('lot_index',(s->>'index')::integer));
  end if;
  select count(*) into passed_count from jsonb_array_elements_text(passed) as x(uid)
    where exists(select 1 from jsonb_array_elements(teams) as t(team) where t.team->>'user_id'=x.uid)
      and x.uid is distinct from leader;
  if eligible_count>0 and passed_count>=eligible_count then
    s:=jsonb_set(s,'{deadline_at}',to_jsonb(now()::text),true);
  end if;
  update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
  return s;
end;
$$;

create or replace function public.aqvero_cricket_close_lot(p_room_id uuid)
returns jsonb
language plpgsql security definer
set search_path=public,pg_temp
as $$
declare
  s jsonb; teams jsonb; idx integer; leader text; i integer; t jsonb; lot jsonb;
  next_idx integer; closing_bid numeric; unsold jsonb; round_no integer;
  seconds_value integer; event_name text; winning_team text;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null or s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;
  if not exists(select 1 from jsonb_array_elements(coalesce(s->'teams','[]'::jsonb)) as x(team) where x.team->>'user_id'=auth.uid()::text) then
    raise exception 'Only auction participants can advance the lot';
  end if;
  if nullif(s->>'deadline_at','') is not null and now()<(s->>'deadline_at')::timestamptz then
    raise exception 'Bidding timer has not expired';
  end if;

  idx:=(s->>'index')::integer;
  lot:=s->'lots'->idx;
  leader:=s->>'leader_user_id';
  closing_bid:=coalesce((s->>'current_bid')::numeric,0);
  teams:=s->'teams';
  unsold:=coalesce(s->'unsold_lots','[]'::jsonb);
  round_no:=coalesce((s->>'round')::integer,1);

  winning_team:=null;
  if leader is not null and leader<>'null' then
    for i in 0..jsonb_array_length(teams)-1 loop
      t:=teams->i;
      if t->>'user_id'=leader then
        if (t->>'remaining')::numeric<closing_bid then raise exception 'Winning team no longer has enough purse'; end if;
        winning_team:=t->>'name';
        t:=jsonb_set(t,'{remaining}',to_jsonb((t->>'remaining')::numeric-closing_bid),true);
        t:=jsonb_set(t,'{spent}',to_jsonb(coalesce((t->>'spent')::numeric,0)+closing_bid),true);
        t:=jsonb_set(t,'{squad}',coalesce(t->'squad','[]'::jsonb)||jsonb_build_array(jsonb_build_object('player',lot,'price',closing_bid)),true);
        teams:=jsonb_set(teams,array[i::text],t,true);
        exit;
      end if;
    end loop;
    event_name:='sold';
  else
    if round_no=1 then unsold:=unsold||jsonb_build_array(lot); end if;
    event_name:='unsold';
  end if;

  s:=jsonb_set(s,'{last_lot_result}',jsonb_build_object('player',lot->>'name','base_price',coalesce((lot->>'base_price')::numeric,0),'final_bid',case when event_name='sold' then closing_bid else 0 end,'status',event_name,'sold_to',winning_team,'round',round_no),true);
  next_idx:=idx+1;
  s:=jsonb_set(s,'{teams}',teams,true);
  s:=jsonb_set(s,'{unsold_lots}',unsold,true);
  s:=jsonb_set(s,'{current_bid}','0'::jsonb,true);
  s:=jsonb_set(s,'{leader_user_id}','null'::jsonb,true);
  s:=jsonb_set(s,'{bid_count}','0'::jsonb,true);
  s:=jsonb_set(s,'{passed_user_ids}','[]'::jsonb,true);
  seconds_value:=(s->'settings'->>'bid_seconds')::integer;

  if next_idx>=jsonb_array_length(s->'lots') then
    if round_no=1 and jsonb_array_length(unsold)>0 then
      s:=jsonb_set(s,'{round}','2'::jsonb,true);
      s:=jsonb_set(s,'{lots}',unsold,true);
      s:=jsonb_set(s,'{unsold_lots}','[]'::jsonb,true);
      s:=jsonb_set(s,'{index}','0'::jsonb,true);
      s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds_value))::text),true);
    else
      s:=jsonb_set(s,'{index}',to_jsonb(next_idx),true);
      s:=jsonb_set(s,'{status}','"finished"'::jsonb,true);
      s:=jsonb_set(s,'{deadline_at}','null'::jsonb,true);
      update public.cricket_auction_rooms set status='finished',updated_at=now() where id=p_room_id;
    end if;
  else
    s:=jsonb_set(s,'{index}',to_jsonb(next_idx),true);
    s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds_value))::text),true);
  end if;

  update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),event_name,jsonb_build_object('player',lot->>'name','price',closing_bid,'round',round_no));
  if s->>'status'='finished' then
    insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
    values(p_room_id,auth.uid(),'settings',jsonb_build_object('completed',true,'rounds',round_no));
  end if;
  return s;
end;
$$;


-- ============================================================================
-- SOURCE 5: games/cricket-auction/database/20261207_post_2010_player_eligibility.sql
-- ============================================================================

-- AQVERO Cricket Auction: post-2010 appearance eligibility
-- Apply after 20261203_automatic_player_stats_feed.sql.
-- The importer stores stats.lastMatchDate. Missing source coverage remains Pending Review.
create or replace function public.aqvero_cricket_start_shared_auction(p_room_id uuid,p_lots jsonb)
returns jsonb language plpgsql security definer set search_path=public,pg_temp
as $$
declare
  r public.cricket_auction_rooms%rowtype; m_count integer; team_rows jsonb; cfg jsonb;
  initial_state jsonb; purse_value numeric; squad_limit integer; seconds_value integer;
  selection_mode text; player_limit integer; team_limit integer; picked_count integer;
  lots_value jsonb; pending_names text;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select * into r from public.cricket_auction_rooms where id=p_room_id for update;
  if not found or r.host_id<>auth.uid() then raise exception 'Only the host can start this auction'; end if;
  if r.status<>'lobby' then raise exception 'Auction has already started'; end if;

  lots_value:=p_lots; cfg:=coalesce(r.settings,'{}'::jsonb);
  purse_value:=coalesce(nullif(cfg->>'purse','')::numeric,1000000000);
  squad_limit:=coalesce(nullif(cfg->>'squad_size','')::integer,15);
  seconds_value:=coalesce(nullif(cfg->>'bid_seconds','')::integer,10);
  selection_mode:=coalesce(cfg->>'selection_mode','random');
  player_limit:=coalesce(nullif(cfg->>'player_limit','')::integer,100);
  team_limit:=coalesce(nullif(cfg->>'team_count','')::integer,10);
  if purse_value<20000000 or squad_limit not between 11 and 25
     or seconds_value not in (5,10,15,20) or player_limit not between 1 and 1000
     or team_limit not between 2 and 10 or selection_mode not in ('random','group') then
    raise exception 'Room settings are invalid';
  end if;

  if selection_mode='group' then
    select count(*) into picked_count from public.cricket_auction_player_picks where room_id=p_room_id;
    if picked_count<1 or picked_count>player_limit then
      raise exception 'Add at least one player to the lobby pool (maximum %; currently %)',player_limit,picked_count;
    end if;
    select jsonb_agg(player_data order by random()) into lots_value
    from public.cricket_auction_player_picks where room_id=p_room_id;
  end if;
  if lots_value is null or jsonb_typeof(lots_value)<>'array' then raise exception 'Player pool must be a JSON array'; end if;
  if jsonb_array_length(lots_value)<1 or jsonb_array_length(lots_value)>player_limit then
    raise exception 'Player pool must contain between 1 and % players',player_limit;
  end if;
  if exists (
    select 1 from jsonb_array_elements(lots_value) as p(value)
    where coalesce(p.value->>'name','')=''
       or coalesce(nullif(p.value->>'id','')::integer,0)<=0
       or coalesce(nullif(p.value->>'base_price','')::numeric,0) <>
          case p.value->>'category'
            when 'GOAT' then 100000000 when 'Marquee' then 50000000
            when 'Pro' then 20000000 when 'Platinum' then 20000000
            when 'Gold' then 10000000 when 'Silver' then 5000000
            when 'Emerging' then 2000000 else -1 end
  ) then raise exception 'Player pool contains invalid player data or base prices'; end if;
  if (select count(*) from jsonb_array_elements(lots_value)) <>
     (select count(distinct value->>'id') from jsonb_array_elements(lots_value) as x(value)) then
    raise exception 'A player cannot appear more than once in the auction pool';
  end if;

  -- Check date format before casting; only verified appearances on/after 2011 qualify.
  select string_agg(coalesce(p.value->>'name','Unknown'), ', ' order by p.value->>'name')
  into pending_names
  from jsonb_array_elements(lots_value) as p(value)
  where not exists (
    select 1 from public.cricket_player_stats_feed f
    where lower(trim(f.player_name))=lower(trim(p.value->>'name'))
      and lower(trim(f.country))=lower(trim(p.value->>'country'))
      and f.matches>0
      and f.stats->>'lastMatchDate' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'
      and (f.stats->>'lastMatchDate')::date >= date '2011-01-01'
  );
  if pending_names is not null then
    raise exception 'Auction blocked: Pending Review players have no verified post-2010 appearance: %',pending_names;
  end if;

  select count(*) into m_count from public.cricket_auction_members where room_id=p_room_id;
  if m_count<1 then raise exception 'At least one team must be in the lobby before starting'; end if;
  if m_count>team_limit then raise exception 'Room has more teams than configured'; end if;
  if m_count>10 then raise exception 'A room can have at most 10 teams'; end if;

  select jsonb_agg(jsonb_build_object(
    'user_id',m.user_id,'name',m.team_name,
    'emoji',(array['🦁','🐯','🐼','🦊','🐸','🐵','🐧','🐨','🐺','🦄'])[((m.team_no-1)%10)+1],
    'remaining',purse_value,'squad','[]'::jsonb,'fines',0,'spent',0
  ) order by m.team_no) into team_rows
  from (select cm.*,row_number() over(order by cm.joined_at,cm.user_id) as team_no
        from public.cricket_auction_members cm where cm.room_id=p_room_id) m;

  initial_state:=jsonb_build_object(
    'status','auction','host_id',auth.uid(),'round',1,'lots',lots_value,'index',0,
    'current_bid',0,'leader_user_id',null,'bid_count',0,'passed_user_ids','[]'::jsonb,
    'unsold_lots','[]'::jsonb,'starts_at',(now()+interval '5 seconds')::text,
    'deadline_at',(now()+interval '5 seconds'+make_interval(secs=>seconds_value))::text,
    'teams',team_rows,'bid_history','[]'::jsonb,
    'settings',jsonb_build_object('purse',purse_value,'squad_size',squad_limit,
      'bid_seconds',seconds_value,'fine_enabled',coalesce((cfg->>'fine_enabled')::boolean,true),
      'format',coalesce(cfg->>'format','T20I'),'player_limit',player_limit,
      'selection_mode',selection_mode,'increments',jsonb_build_array(2500000,5000000,10000000),
      'minimum_reserve_per_slot',2000000)
  );
  insert into public.cricket_auction_state(room_id,state) values(p_room_id,initial_state)
  on conflict(room_id) do update set state=excluded.state,
    version=public.cricket_auction_state.version+1,updated_at=now();
  update public.cricket_auction_rooms set status='auction',updated_at=now() where id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),'start',
    jsonb_build_object('lots',jsonb_array_length(lots_value),'format',cfg->>'format'));
  return initial_state;
end;
$$;

revoke all on function public.aqvero_cricket_start_shared_auction(uuid,jsonb) from public,anon;
grant execute on function public.aqvero_cricket_start_shared_auction(uuid,jsonb) to authenticated;

      and (f.stats->>'lastMatchDate')::date >= date '2011-01-01'
  );
  if pending_names is not null then
    raise exception 'Auction could not start because the player pool failed validation: %', pending_names;
  end if;

  select count(*) into m_count from public.cricket_auction_members where room_id=p_room_id;
  if m_count<1 then raise exception 'At least one team must be in the lobby before starting'; end if;
  if m_count>team_limit then raise exception 'Room has more teams than configured'; end if;
  if m_count>10 then raise exception 'A room can have at most 10 teams'; end if;

  select jsonb_agg(
    jsonb_build_object(
      'user_id',m.user_id,'name',m.team_name,
      'emoji',(array['🦁','🐯','🐼','🦊','🐸','🐵','🐧','🐨','🐺','🦄'])[((m.team_no-1)%10)+1],
      'remaining',purse_value,'squad','[]'::jsonb,'fines',0,'spent',0
    ) order by m.team_no
  ) into team_rows
  from (select cm.*,row_number() over(order by cm.joined_at,cm.user_id) as team_no from public.cricket_auction_members cm where cm.room_id=p_room_id) m;

  initial_state:=jsonb_build_object(
    'status','auction','host_id',auth.uid(),'round',1,'lots',lots_value,'index',0,
    'current_bid',0,'leader_user_id',null,'bid_count',0,'passed_user_ids','[]'::jsonb,
    'unsold_lots','[]'::jsonb,
    'starts_at',(now()+interval '5 seconds')::text,
    'deadline_at',(now()+interval '5 seconds'+make_interval(secs=>seconds_value))::text,
    'teams',team_rows,'bid_history','[]'::jsonb,
    'settings',jsonb_build_object(
      'purse',purse_value,'squad_size',squad_limit,'bid_seconds',seconds_value,
      'fine_enabled',coalesce((cfg->>'fine_enabled')::boolean,true),
      'format',coalesce(cfg->>'format','T20I'),
      'player_limit',player_limit,'selection_mode',selection_mode,
      'increments',jsonb_build_array(2500000,5000000,10000000),
      'minimum_reserve_per_slot',2000000
    )
  );

  insert into public.cricket_auction_state(room_id,state)
  values(p_room_id,initial_state)
  on conflict(room_id) do update
    set state=excluded.state,version=public.cricket_auction_state.version+1,updated_at=now();

  update public.cricket_auction_rooms set status='auction',updated_at=now() where id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),'start',jsonb_build_object('lots',jsonb_array_length(lots_value),'format',cfg->>'format'));
  return initial_state;
end;
$$;


      and (f.stats->>'lastMatchDate')::date >= date '2011-01-01'
  );
  if pending_names is not null then
    raise exception 'Auction could not start because the player pool failed validation: %', pending_names;
  end if;

  select count(*) into m_count from public.cricket_auction_members where room_id=p_room_id;
  if m_count<1 then raise exception 'At least one team must be in the lobby before starting'; end if;
  if m_count>team_limit then raise exception 'Room has more teams than configured'; end if;
  if m_count>10 then raise exception 'A room can have at most 10 teams'; end if;

  select jsonb_agg(
    jsonb_build_object(
      'user_id',m.user_id,'name',m.team_name,
      'emoji',(array['🦁','🐯','🐼','🦊','🐸','🐵','🐧','🐨','🐺','🦄'])[((m.team_no-1)%10)+1],
      'remaining',purse_value,'squad','[]'::jsonb,'fines',0,'spent',0
    ) order by m.team_no
  ) into team_rows
  from (select cm.*,row_number() over(order by cm.joined_at,cm.user_id) as team_no from public.cricket_auction_members cm where cm.room_id=p_room_id) m;

  initial_state:=jsonb_build_object(
    'status','auction','host_id',auth.uid(),'round',1,'lots',lots_value,'index',0,
    'current_bid',0,'leader_user_id',null,'bid_count',0,'passed_user_ids','[]'::jsonb,
    'unsold_lots','[]'::jsonb,
    'starts_at',(now()+interval '5 seconds')::text,
    'deadline_at',(now()+interval '5 seconds'+make_interval(secs=>seconds_value))::text,
    'teams',team_rows,'bid_history','[]'::jsonb,
    'settings',jsonb_build_object(
      'purse',purse_value,'squad_size',squad_limit,'bid_seconds',seconds_value,
      'fine_enabled',coalesce((cfg->>'fine_enabled')::boolean,true),
      'format',coalesce(cfg->>'format','T20I'),
      'player_limit',player_limit,'selection_mode',selection_mode,
      'increments',jsonb_build_array(2500000,5000000,10000000),
      'minimum_reserve_per_slot',2000000
    )
  );

  insert into public.cricket_auction_state(room_id,state)
  values(p_room_id,initial_state)
  on conflict(room_id) do update
    set state=excluded.state,version=public.cricket_auction_state.version+1,updated_at=now();

  update public.cricket_auction_rooms set status='auction',updated_at=now() where id=p_room_id;
  insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
  values(p_room_id,auth.uid(),'start',jsonb_build_object('lots',jsonb_array_length(lots_value),'format',cfg->>'format'));
  return initial_state;
end;
$$;


revoke all on function public.aqvero_cricket_start_shared_auction(uuid,jsonb) from public,anon;
grant execute on function public.aqvero_cricket_start_shared_auction(uuid,jsonb) to authenticated;


-- ============================================================================
-- SOURCE 6: database/aqvero-price-watchlist.sql
-- ============================================================================

-- AQVERO Price Tracker: private cross-device watchlist storage
-- Run in the AQVERO Supabase SQL Editor. Browser clients use the publishable
-- key and the authenticated user's JWT; no service-role key is required.

create table if not exists public.aqvero_price_watchlists (
  user_id uuid primary key references auth.users(id) on delete cascade,
  payload jsonb not null default '{"version":1,"products":[]}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint aqvero_price_watchlists_payload_object
    check (jsonb_typeof(payload) = 'object'),
  constraint aqvero_price_watchlists_payload_version
    check ((payload->>'version') = '1'),
  constraint aqvero_price_watchlists_products_array
    check (jsonb_typeof(payload->'products') = 'array'),
  constraint aqvero_price_watchlists_max_products
    check (jsonb_array_length(payload->'products') <= 500),
  constraint aqvero_price_watchlists_payload_size
    check (octet_length(payload::text) <= 1000000)
);

alter table public.aqvero_price_watchlists enable row level security;

drop policy if exists "Users can read their own price watchlist" on public.aqvero_price_watchlists;
create policy "Users can read their own price watchlist"
on public.aqvero_price_watchlists for select
to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can create their own price watchlist" on public.aqvero_price_watchlists;
create policy "Users can create their own price watchlist"
on public.aqvero_price_watchlists for insert
to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update their own price watchlist" on public.aqvero_price_watchlists;
create policy "Users can update their own price watchlist"
on public.aqvero_price_watchlists for update
to authenticated using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own price watchlist" on public.aqvero_price_watchlists;
create policy "Users can delete their own price watchlist"
on public.aqvero_price_watchlists for delete
to authenticated using (auth.uid() = user_id);

create or replace function public.aqvero_price_watchlist_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists aqvero_price_watchlist_touch on public.aqvero_price_watchlists;
create trigger aqvero_price_watchlist_touch
before update on public.aqvero_price_watchlists
for each row execute function public.aqvero_price_watchlist_updated_at();

grant select, insert, update, delete on public.aqvero_price_watchlists to authenticated;
revoke all on public.aqvero_price_watchlists from anon;


-- ============================================================================
-- SOURCE 7: database/aqvero-data-retention.sql
-- ============================================================================

-- AQVERO six-month cloud-data retention foundation
-- Run in Supabase SQL Editor AFTER creating the AQVERO Supabase project.
-- This applies only to personal records stored in public.aqvero_user_data.
-- It does NOT delete Supabase Auth accounts, shared course catalogue entries,
-- moderation records, or browser-local Student Toolkit data.

create table if not exists public.aqvero_user_data (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  data_type text not null check (char_length(data_type) between 1 and 80),
  label text not null default 'Saved data' check (char_length(label) <= 160),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '6 months')
);

create index if not exists aqvero_user_data_user_id_idx
  on public.aqvero_user_data(user_id);
create index if not exists aqvero_user_data_expiry_idx
  on public.aqvero_user_data(expires_at);

alter table public.aqvero_user_data enable row level security;

drop policy if exists "Users can read their own saved data" on public.aqvero_user_data;
create policy "Users can read their own saved data"
on public.aqvero_user_data for select
to authenticated using (auth.uid() = user_id);

drop policy if exists "Users can create their own saved data" on public.aqvero_user_data;
create policy "Users can create their own saved data"
on public.aqvero_user_data for insert
to authenticated with check (auth.uid() = user_id);

drop policy if exists "Users can update their own saved data" on public.aqvero_user_data;
create policy "Users can update their own saved data"
on public.aqvero_user_data for update
to authenticated
using (auth.uid() = user_id)
with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own saved data" on public.aqvero_user_data;
create policy "Users can delete their own saved data"
on public.aqvero_user_data for delete
to authenticated using (auth.uid() = user_id);

-- Expiry is six months after the latest save/update. Clients cannot extend it
-- by supplying an arbitrary expires_at value.
create or replace function public.aqvero_set_user_data_expiry()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  new.expires_at := now() + interval '6 months';
  return new;
end;
$$;

drop trigger if exists aqvero_user_data_set_expiry on public.aqvero_user_data;
create trigger aqvero_user_data_set_expiry
before insert or update on public.aqvero_user_data
for each row execute function public.aqvero_set_user_data_expiry();

-- In-app notices are queued 30 days before expiry. The app can read only the
-- signed-in user's notices. Email delivery is deliberately not assumed here.
create table if not exists public.aqvero_retention_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  record_id uuid not null,
  data_type text not null,
  label text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (record_id)
);

alter table public.aqvero_retention_notices enable row level security;

drop policy if exists "Users can read their own retention notices" on public.aqvero_retention_notices;
create policy "Users can read their own retention notices"
on public.aqvero_retention_notices for select
to authenticated using (auth.uid() = user_id);

create or replace function public.aqvero_queue_retention_notices()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.aqvero_retention_notices
    (user_id, record_id, data_type, label, expires_at)
  select user_id, id, data_type, label, expires_at
  from public.aqvero_user_data
  where expires_at <= now() + interval '30 days'
  on conflict (record_id) do nothing;
end;
$$;

create or replace function public.aqvero_purge_expired_user_data()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare deleted_count integer;
begin
  -- Keep a further 30-day recovery/export grace period after expiry.
  -- A notice must also have been queued; if scheduling failed, records remain.
  delete from public.aqvero_user_data d
  where d.expires_at <= now() - interval '30 days'
    and exists (
      select 1 from public.aqvero_retention_notices n
      where n.record_id = d.id
    );
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

-- Enable pg_cron in Supabase Dashboard → Database → Extensions first.
-- Then run these two statements. The jobs queue advance notices daily and
-- purge expired data daily. Users should see the queued notice in Account.
-- select cron.schedule('aqvero-retention-notices', '15 2 * * *',
--   $$select public.aqvero_queue_retention_notices();$$);
-- select cron.schedule('aqvero-retention-purge', '30 2 * * *',
--   $$select public.aqvero_purge_expired_user_data();$$);

-- Functions are intended for scheduled database execution, not public RPC.
revoke all on function public.aqvero_queue_retention_notices() from public, anon, authenticated;
revoke all on function public.aqvero_purge_expired_user_data() from public, anon, authenticated;


-- ============================================================================
-- SOURCE 8: database/course-catalogue.sql
-- ============================================================================

-- AQVERO community course catalogue
-- Run this once in Supabase SQL Editor. Public users may submit pending courses
-- and read verified courses. Only trusted project admins should change status.
create table if not exists public.course_submissions (
  id uuid primary key default gen_random_uuid(),
  country text not null check (char_length(country) between 1 and 80),
  qualification text not null check (char_length(qualification) between 1 and 120),
  course_name text not null check (char_length(course_name) between 1 and 140),
  institution text check (institution is null or char_length(institution) <= 140),
  subjects jsonb not null check (jsonb_typeof(subjects) = 'array' and jsonb_array_length(subjects) between 1 and 80),
  source_url text check (source_url is null or char_length(source_url) <= 500),
  status text not null default 'pending' check (status in ('pending','verified','rejected')),
  created_at timestamptz not null default now()
);

alter table public.course_submissions enable row level security;

drop policy if exists "Anyone can submit pending courses" on public.course_submissions;
create policy "Anyone can submit pending courses"
on public.course_submissions for insert
to anon, authenticated
with check (status = 'pending');

drop policy if exists "Anyone can read verified courses" on public.course_submissions;
create policy "Anyone can read verified courses"
on public.course_submissions for select
to anon, authenticated
using (status = 'verified');

-- No public UPDATE or DELETE policy is created.
-- Verify/reject submissions from Supabase Dashboard using a trusted admin account.
