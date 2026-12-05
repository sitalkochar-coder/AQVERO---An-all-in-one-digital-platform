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

commit;
