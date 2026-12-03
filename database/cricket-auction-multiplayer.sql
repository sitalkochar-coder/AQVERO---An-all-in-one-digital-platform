-- AQVERO Cricket Auction: shared multiplayer engine v1
-- Run this migration in Supabase SQL Editor after the website commit.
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

create or replace function public.aqvero_cricket_start_shared_auction(p_room_id uuid,p_lots jsonb)
returns jsonb language plpgsql security definer set search_path=public as $$
declare r public.cricket_auction_rooms%rowtype; m_count integer; team_rows jsonb; cfg jsonb; initial_state jsonb;
begin
 if auth.uid() is null then raise exception 'Sign-in required'; end if;
 select * into r from public.cricket_auction_rooms where id=p_room_id for update;
 if not found or r.host_id<>auth.uid() then raise exception 'Only the host can start this auction'; end if;
 if r.status<>'lobby' then raise exception 'Auction has already started'; end if;
 if jsonb_typeof(p_lots)<>'array' or jsonb_array_length(p_lots)<2 then raise exception 'Player pool is empty'; end if;
 select count(*) into m_count from public.cricket_auction_members where room_id=p_room_id;
 cfg:=r.settings;
 if m_count<2 then raise exception 'At least two teams must join before starting'; end if;
 if m_count>coalesce((cfg->>'team_count')::int,10) then raise exception 'Room has more teams than configured'; end if;
 select jsonb_agg(jsonb_build_object('user_id',m.user_id,'name',m.team_name,'remaining',coalesce((cfg->>'purse')::numeric,1000000000),'squad','[]'::jsonb,'fines',0,'spent',0) order by m.joined_at)
 into team_rows from public.cricket_auction_members m where m.room_id=p_room_id;
 initial_state:=jsonb_build_object(
  'status','auction','host_id',auth.uid(),'round',1,'lots',p_lots,'index',0,'current_bid',0,'leader_user_id',null,
  'bid_count',0,'deadline_at',(now()+make_interval(secs=>coalesce((cfg->>'bid_seconds')::int,10)))::text,'teams',team_rows,'bid_history','[]'::jsonb,
  'settings',jsonb_build_object('purse',coalesce((cfg->>'purse')::numeric,1000000000),'squad_size',coalesce((cfg->>'squad_size')::int,15),'bid_seconds',coalesce((cfg->>'bid_seconds')::int,10),'fine_enabled',coalesce((cfg->>'fine_enabled')::boolean,true),'increments',array[2500000,5000000,10000000])
 );
 insert into public.cricket_auction_state(room_id,state) values(p_room_id,initial_state)
 on conflict(room_id) do update set state=excluded.state,version=public.cricket_auction_state.version+1,updated_at=now();
 update public.cricket_auction_rooms set status='auction',updated_at=now() where id=p_room_id;
 insert into public.cricket_auction_events(room_id,actor_id,event_type,payload) values(p_room_id,auth.uid(),'start',jsonb_build_object('lots',jsonb_array_length(p_lots)));
 return initial_state;
end $$;

create or replace function public.aqvero_cricket_shared_bid(p_room_id uuid,p_increment numeric)
returns jsonb language plpgsql security definer set search_path=public as $$
declare s jsonb; t jsonb; teams jsonb; idx int; bid_count int; bid numeric; base numeric; fine numeric:=0; slots int; reserve numeric; team_index int; i int; deadline timestamptz; seconds int; current_lot jsonb; hist jsonb;
begin
 if auth.uid() is null then raise exception 'Sign-in required'; end if;
 select state into s from public.cricket_auction_state where room_id=p_room_id for update;
 if s is null then raise exception 'Auction has not started'; end if;
 if s->>'status'<>'auction' then raise exception 'Auction is not active'; end if;
 teams:=s->'teams'; team_index:=-1;
 for i in 0..jsonb_array_length(teams)-1 loop
  if teams->i->>'user_id'=auth.uid()::text then team_index:=i; exit; end if;
 end loop;
 if team_index<0 then raise exception 'You are not a participant in this auction'; end if;
 t:=teams->team_index; idx:=(s->>'index')::int; current_lot:=s->'lots'->idx;
 if current_lot is null then raise exception 'No active player'; end if;
 if (t->'squad') is null then raise exception 'Invalid team state'; end if;
 if jsonb_array_length(t->'squad')>=((s->'settings'->>'squad_size')::int) then raise exception 'Your squad is full'; end if;
 bid_count:=coalesce((s->>'bid_count')::int,0); base:=coalesce((current_lot->>'base_price')::numeric,2000000);
 if bid_count=0 then
   if p_increment<>0 then raise exception 'The opening bid must be the fixed base price'; end if;
   bid:=base;
 else
   if p_increment not in (2500000,5000000,10000000) then raise exception 'Choose ₹25L, ₹50L or ₹1Cr increment'; end if;
   bid:=(s->>'current_bid')::numeric+p_increment;
   deadline:=nullif(s->>'deadline_at','')::timestamptz;
   if coalesce((s->'settings'->>'fine_enabled')::boolean,true) and deadline is not null and now()>=deadline-interval '3 seconds' then fine:=p_increment*0.20; end if;
 end if;
 slots:=(s->'settings'->>'squad_size')::int-jsonb_array_length(t->'squad')-case when bid_count=0 or s->>'leader_user_id'=auth.uid()::text then 1 else 0 end;
 reserve:=greatest(0,slots)*2000000;
 if (t->>'remaining')::numeric < bid+fine+reserve then raise exception 'Bid blocked: preserve ₹20L for every remaining squad slot, plus the fine'; end if;
 t:=jsonb_set(t,'{remaining}',to_jsonb((t->>'remaining')::numeric-fine),true);
 t:=jsonb_set(t,'{fines}',to_jsonb((t->>'fines')::numeric+fine),true);
 teams:=jsonb_set(teams,array[team_index::text],t,true);
 seconds:=(s->'settings'->>'bid_seconds')::int;
 s:=jsonb_set(s,'{teams}',teams,true);
 s:=jsonb_set(s,'{current_bid}',to_jsonb(bid),true);
 s:=jsonb_set(s,'{leader_user_id}',to_jsonb(auth.uid()::text),true);
 s:=jsonb_set(s,'{bid_count}',to_jsonb(bid_count+1),true);
 s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>seconds))::text),true);
 hist:=coalesce(s->'bid_history','[]'::jsonb)||jsonb_build_array(jsonb_build_object('user_id',auth.uid(),'team',t->>'name','amount',bid,'fine',fine,'at',now()));
 s:=jsonb_set(s,'{bid_history}',hist,true);
 update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
 insert into public.cricket_auction_events(room_id,actor_id,event_type,payload) values(p_room_id,auth.uid(),'bid',jsonb_build_object('amount',bid,'fine',fine));
 return s;
end $$;

create or replace function public.aqvero_cricket_close_lot(p_room_id uuid)
returns jsonb language plpgsql security definer set search_path=public as $$
declare s jsonb; teams jsonb; idx int; leader text; i int; t jsonb; lot jsonb; next_idx int; closing_bid numeric;
begin
 if auth.uid() is null then raise exception 'Sign-in required'; end if;
 select state into s from public.cricket_auction_state where room_id=p_room_id for update;
 if s is null then raise exception 'Auction not started'; end if;
 if not exists(select 1 from public.cricket_auction_rooms where id=p_room_id and host_id=auth.uid()) then raise exception 'Only host can close the lot'; end if;
 if nullif(s->>'deadline_at','') is not null and now()< (s->>'deadline_at')::timestamptz then raise exception 'Bidding timer has not expired'; end if;
 idx:=(s->>'index')::int; lot:=s->'lots'->idx; leader:=s->>'leader_user_id'; closing_bid:=coalesce((s->>'current_bid')::numeric,0); teams:=s->'teams';
 if leader is not null and leader<>'null' then
  for i in 0..jsonb_array_length(teams)-1 loop
   t:=teams->i;
   if t->>'user_id'=leader then
    t:=jsonb_set(t,'{remaining}',to_jsonb((t->>'remaining')::numeric-(s->>'current_bid')::numeric),true);
    t:=jsonb_set(t,'{spent}',to_jsonb((t->>'spent')::numeric+(s->>'current_bid')::numeric),true);
    t:=jsonb_set(t,'{squad}',(t->'squad')||jsonb_build_array(jsonb_build_object('player',lot,'price',(s->>'current_bid')::numeric)),true);
    teams:=jsonb_set(teams,array[i::text],t,true); exit;
   end if;
  end loop;
 end if;
 next_idx:=idx+1;
 s:=jsonb_set(s,'{teams}',teams,true);
 s:=jsonb_set(s,'{index}',to_jsonb(next_idx),true);
 s:=jsonb_set(s,'{current_bid}',to_jsonb(0),true);
 s:=jsonb_set(s,'{leader_user_id}','null'::jsonb,true);
 s:=jsonb_set(s,'{bid_count}',to_jsonb(0),true);
 s:=jsonb_set(s,'{deadline_at}',to_jsonb((now()+make_interval(secs=>(s->'settings'->>'bid_seconds')::int))::text),true);
 if next_idx>=jsonb_array_length(s->'lots') then s:=jsonb_set(s,'{status}','"finished"'::jsonb,true); update public.cricket_auction_rooms set status='finished' where id=p_room_id; end if;
 update public.cricket_auction_state set state=s,version=version+1,updated_at=now() where room_id=p_room_id;
 insert into public.cricket_auction_events(room_id,actor_id,event_type,payload) values(p_room_id,auth.uid(),case when leader is null or leader='null' then 'unsold' else 'sold' end,jsonb_build_object('player',lot->>'name','price',closing_bid));
 return s;
end $$;

revoke all on function public.aqvero_cricket_start_shared_auction(uuid,jsonb) from public,anon;
revoke all on function public.aqvero_cricket_shared_bid(uuid,numeric) from public,anon;
revoke all on function public.aqvero_cricket_close_lot(uuid) from public,anon;
grant execute on function public.aqvero_cricket_start_shared_auction(uuid,jsonb) to authenticated;
grant execute on function public.aqvero_cricket_shared_bid(uuid,numeric) to authenticated;
grant execute on function public.aqvero_cricket_close_lot(uuid) to authenticated;
do $$ begin
 if not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='cricket_auction_state') then
  alter publication supabase_realtime add table public.cricket_auction_state;
 end if;
end $$;
