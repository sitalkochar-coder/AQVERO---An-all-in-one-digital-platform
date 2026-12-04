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
