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
