-- AQVERO Cricket Auction — final multiplayer upgrade
-- Run this AFTER database/cricket-auction-rooms.sql (the room/lobby schema).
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

revoke all on public.cricket_auction_state from anon, public;
grant select on public.cricket_auction_state to authenticated;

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
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select * into r from public.cricket_auction_rooms where id=p_room_id for update;
  if not found or r.host_id<>auth.uid() then raise exception 'Only the host can start this auction'; end if;
  if r.status<>'lobby' then raise exception 'Auction has already started'; end if;
  if jsonb_typeof(p_lots)<>'array' or jsonb_array_length(p_lots)<2 then raise exception 'Player pool is empty'; end if;

  cfg:=coalesce(r.settings,'{}'::jsonb);
  purse_value:=coalesce(nullif(cfg->>'purse','')::numeric,1000000000);
  squad_limit:=coalesce(nullif(cfg->>'squad_size','')::integer,15);
  seconds_value:=coalesce(nullif(cfg->>'bid_seconds','')::integer,10);
  if purse_value<20000000 or squad_limit not between 11 and 25 or seconds_value not in (5,10,15,20) then
    raise exception 'Room settings are invalid';
  end if;

  select count(*) into m_count from public.cricket_auction_members where room_id=p_room_id;
  if m_count<2 then raise exception 'At least two teams must join before starting'; end if;
  if m_count>coalesce(nullif(cfg->>'team_count','')::integer,10) then raise exception 'Room has more teams than configured'; end if;
  if m_count>10 then raise exception 'A room can have at most 10 teams'; end if;

  select jsonb_agg(
    jsonb_build_object(
      'user_id',m.user_id,'name',m.team_name,'remaining',purse_value,
      'squad','[]'::jsonb,'fines',0,'spent',0
    ) order by m.joined_at
  ) into team_rows
  from public.cricket_auction_members m where m.room_id=p_room_id;

  initial_state:=jsonb_build_object(
    'status','auction','host_id',auth.uid(),'round',1,'lots',p_lots,'index',0,
    'current_bid',0,'leader_user_id',null,'bid_count',0,'passed_user_ids','[]'::jsonb,
    'unsold_lots','[]'::jsonb,
    'deadline_at',(now()+make_interval(secs=>seconds_value))::text,
    'teams',team_rows,'bid_history','[]'::jsonb,
    'settings',jsonb_build_object(
      'purse',purse_value,'squad_size',squad_limit,'bid_seconds',seconds_value,
      'fine_enabled',coalesce((cfg->>'fine_enabled')::boolean,true),
      'format',coalesce(cfg->>'format','T20I'),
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
  values(p_room_id,auth.uid(),'start',jsonb_build_object('lots',jsonb_array_length(p_lots),'format',cfg->>'format'));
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
  if passed @> jsonb_build_array(auth.uid()::text) then raise exception 'You have passed on this player'; end if;

  t:=teams->team_index;
  idx:=(s->>'index')::integer;
  lot:=s->'lots'->idx;
  if lot is null then raise exception 'No active player'; end if;
  if jsonb_array_length(coalesce(t->'squad','[]'::jsonb)) >= (s->'settings'->>'squad_size')::integer then
    raise exception 'Your squad is full';
  end if;

  bid_count:=coalesce((s->>'bid_count')::integer,0);
  base_value:=coalesce(nullif(lot->>'base_price','')::numeric,2000000);
  if bid_count=0 then
    if p_increment<>0 then raise exception 'The opening bid must be the fixed base price'; end if;
    bid_value:=base_value;
  else
    if p_increment not in (2500000,5000000,10000000) then raise exception 'Choose ₹25L, ₹50L or ₹1Cr increment'; end if;
    bid_value:=(s->>'current_bid')::numeric+p_increment;
    deadline_value:=nullif(s->>'deadline_at','')::timestamptz;
    if coalesce((s->'settings'->>'fine_enabled')::boolean,true)
       and deadline_value is not null and now()>=deadline_value-interval '3 seconds' then
      fine_value:=p_increment*0.20;
    end if;
  end if;

  reserve_slots:=greatest(0,(s->'settings'->>'squad_size')::integer-jsonb_array_length(coalesce(t->'squad','[]'::jsonb))-1);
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
  s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds_value))::text),true);
  s:=jsonb_set(s,'{passed_user_ids}','[]'::jsonb,true);
  history_value:=coalesce(s->'bid_history','[]'::jsonb)||jsonb_build_array(
    jsonb_build_object('user_id',auth.uid(),'team',t->>'name','amount',bid_value,'fine',fine_value,'at',now())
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
declare s jsonb; teams jsonb; i integer; is_member boolean:=false; passed jsonb;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null or s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;
  teams:=s->'teams';
  for i in 0..jsonb_array_length(teams)-1 loop
    if teams->i->>'user_id'=auth.uid()::text then is_member:=true; exit; end if;
  end loop;
  if not is_member then raise exception 'You are not a participant in this auction'; end if;
  if s->>'leader_user_id'=auth.uid()::text then raise exception 'The highest bidder cannot pass'; end if;
  passed:=coalesce(s->'passed_user_ids','[]'::jsonb);
  if not (passed @> jsonb_build_array(auth.uid()::text)) then
    passed:=passed||jsonb_build_array(auth.uid()::text);
    s:=jsonb_set(s,'{passed_user_ids}',passed,true);
    update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
    insert into public.cricket_auction_events(room_id,actor_id,event_type,payload)
    values(p_room_id,auth.uid(),'pass',jsonb_build_object('lot_index',(s->>'index')::integer));
  end if;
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
  seconds_value integer; event_name text;
begin
  if auth.uid() is null then raise exception 'Sign-in required'; end if;
  select state into s from public.cricket_auction_state where room_id=p_room_id for update;
  if s is null or s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;
  if not exists(select 1 from public.cricket_auction_rooms where id=p_room_id and host_id=auth.uid()) then
    raise exception 'Only the room host can close the lot';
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

  if leader is not null and leader<>'null' then
    for i in 0..jsonb_array_length(teams)-1 loop
      t:=teams->i;
      if t->>'user_id'=leader then
        if (t->>'remaining')::numeric<closing_bid then raise exception 'Winning team no longer has enough purse'; end if;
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

revoke all on function public.aqvero_cricket_start_shared_auction(uuid,jsonb) from public,anon;
revoke all on function public.aqvero_cricket_shared_bid(uuid,numeric) from public,anon;
revoke all on function public.aqvero_cricket_shared_pass(uuid) from public,anon;
revoke all on function public.aqvero_cricket_close_lot(uuid) from public,anon;
grant execute on function public.aqvero_cricket_start_shared_auction(uuid,jsonb) to authenticated;
grant execute on function public.aqvero_cricket_shared_bid(uuid,numeric) to authenticated;
grant execute on function public.aqvero_cricket_shared_pass(uuid) to authenticated;
grant execute on function public.aqvero_cricket_close_lot(uuid) to authenticated;

do $$
begin
  if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='cricket_auction_state') then
    alter publication supabase_realtime add table public.cricket_auction_state;
  end if;
end $$;

-- Personal auction history is intentionally NOT written to Supabase.
-- Each participant's browser stores their own latest 10 completed auctions in IndexedDB.
