-- AQVERO Cricket Auction: post-2010 appearance eligibility
-- Apply after 20261203_automatic_player_stats_feed.sql.
-- The importer stores stats.lastMatchDate. Missing source coverage remains Pending Review.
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
  pending_names text;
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

  -- Only source-confirmed appearances on/after 2011-01-01 qualify.
  -- Missing Cricsheet coverage is Pending Review, never a fabricated zero or a false negative.
  select string_agg(coalesce(p.value->>'name','Unknown'), ', ' order by p.value->>'name')
    into pending_names
  from jsonb_array_elements(lots_value) as p(value)
  where not exists (
    select 1
    from public.cricket_player_stats_feed f
    where lower(trim(f.player_name))=lower(trim(p.value->>'name'))
      and lower(trim(f.country))=lower(trim(p.value->>'country'))
      and f.matches>0
      and f.stats->>'lastMatchDate' ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2} from public.cricket_auction_members where room_id=p_room_id;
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

      and (f.stats->>'lastMatchDate')::date >= date '2011-01-01'
  );
  if pending_names is not null then
    raise exception 'Auction blocked: Pending Review players have no verified post-2010 appearance: %', pending_names;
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
    raise exception 'Auction blocked: Pending Review players have no verified post-2010 appearance: %', pending_names;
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
