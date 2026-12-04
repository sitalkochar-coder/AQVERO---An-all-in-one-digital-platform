-- LEGACY FRAGMENT — do not run this file separately for a new setup.
-- Use database/cricket-auction-final.sql, which now contains the consolidated schema and RPCs.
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

-- Keep the event constraint compatible with settings changes and auction completion.
alter table public.cricket_auction_events drop constraint if exists cricket_auction_events_event_type_check;
alter table public.cricket_auction_events add constraint cricket_auction_events_event_type_check
  check (event_type in ('bid','pass','sold','unsold','start','settings'));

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
declare v_room public.cricket_auction_rooms%rowtype; v_members integer; v_limit integer;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  if char_length(trim(p_team_name)) not between 1 and 30 then raise exception 'Team name must be 1-30 characters'; end if;
  select * into v_room from public.cricket_auction_rooms r
  where r.room_code = upper(trim(p_room_code)) for update;
  if not found then raise exception 'Room not found. Check the code.'; end if;
  if v_room.status <> 'lobby' then raise exception 'This auction has already started'; end if;
  select count(*) into v_members from public.cricket_auction_members where room_id=v_room.id;
  v_limit:=coalesce(nullif(v_room.settings->>'team_count','')::integer,10);
  if v_members>=v_limit and not exists(select 1 from public.cricket_auction_members where room_id=v_room.id and user_id=auth.uid()) then raise exception 'This room is full'; end if;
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
