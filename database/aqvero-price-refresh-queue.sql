-- AQVERO scheduled price-refresh queue (not applied automatically).
-- Apply only after the automation architecture and retailer terms are approved.
-- Worker access is server-side with the Supabase service-role credential.
-- No browser/anon/authenticated policy is intentionally provided.

create table if not exists public.aqvero_price_refresh_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  source text not null check (source in ('amazon_creators_api')),
  product_key text not null check (length(product_key) between 1 and 80),
  asin text not null check (length(asin) between 10 and 20),
  marketplace text not null check (marketplace ~ '^[A-Z]{2}$'),
  due_at timestamptz not null default now(),
  status text not null default 'queued'
    check (status in ('queued', 'processing', 'retry_wait', 'succeeded', 'failed', 'cancelled')),
  attempts integer not null default 0 check (attempts >= 0),
  max_attempts integer not null default 5 check (max_attempts between 1 and 12),
  lease_token uuid,
  leased_until timestamptz,
  last_error_code text check (last_error_code is null or length(last_error_code) <= 80),
  last_error_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint aqvero_price_refresh_lease_state check (
    (status = 'processing' and lease_token is not null and leased_until is not null)
    or
    (status <> 'processing' and lease_token is null and leased_until is null)
  ),
  constraint aqvero_price_refresh_attempts_bounded check (attempts <= max_attempts)
);

create index if not exists aqvero_price_refresh_due_idx
  on public.aqvero_price_refresh_jobs (due_at, created_at)
  where status in ('queued', 'retry_wait');

create index if not exists aqvero_price_refresh_expired_lease_idx
  on public.aqvero_price_refresh_jobs (leased_until)
  where status = 'processing';

-- A user/product/market can have only one active job at a time.
create unique index if not exists aqvero_price_refresh_one_active_job
  on public.aqvero_price_refresh_jobs (user_id, product_key, marketplace)
  where status in ('queued', 'processing', 'retry_wait');

alter table public.aqvero_price_refresh_jobs enable row level security;
revoke all on public.aqvero_price_refresh_jobs from public, anon, authenticated;
grant all on public.aqvero_price_refresh_jobs to service_role;

create or replace function public.aqvero_claim_price_refresh_jobs(
  p_batch_size integer default 25,
  p_lease_seconds integer default 300
)
returns setof public.aqvero_price_refresh_jobs
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- Expired jobs that exhausted their retry budget become terminal failures.
  update public.aqvero_price_refresh_jobs
     set status = 'failed',
         lease_token = null,
         leased_until = null,
         updated_at = now()
   where status = 'processing'
     and leased_until <= now()
     and attempts >= max_attempts;

  return query
  with candidates as (
    select q.id
      from public.aqvero_price_refresh_jobs q
     where q.attempts < q.max_attempts
       and (
         (q.status in ('queued', 'retry_wait') and q.due_at <= now())
         or (q.status = 'processing' and q.leased_until <= now())
       )
     order by q.due_at asc, q.created_at asc
     for update skip locked
     limit greatest(1, least(coalesce(p_batch_size, 25), 100))
  )
  update public.aqvero_price_refresh_jobs q
     set status = 'processing',
         attempts = q.attempts + 1,
         lease_token = gen_random_uuid(),
         leased_until = now() + make_interval(secs => greatest(60, least(coalesce(p_lease_seconds, 300), 900))),
         updated_at = now()
    from candidates c
   where q.id = c.id
  returning q.*;
end;
$$;

revoke all on function public.aqvero_claim_price_refresh_jobs(integer, integer) from public, anon, authenticated;
grant execute on function public.aqvero_claim_price_refresh_jobs(integer, integer) to service_role;

comment on table public.aqvero_price_refresh_jobs is
  'Private server-side queue for scheduled price checks. No client role access; worker must enforce retailer terms and provider rate limits.';
comment on function public.aqvero_claim_price_refresh_jobs(integer, integer) is
  'Atomically leases a bounded batch using SKIP LOCKED. Call only from the trusted scheduled worker.';
