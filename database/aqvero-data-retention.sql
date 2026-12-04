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
  record_id uuid not null references public.aqvero_user_data(id) on delete cascade,
  data_type text not null,
  label text not null,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (record_id)
);

-- Explicit table grants are required in addition to RLS policies.
grant select, insert, update, delete on public.aqvero_user_data to authenticated;
grant select on public.aqvero_retention_notices to authenticated;

-- Upgrade older installs safely: remove stale reminders, then add the cascade
-- relationship if this table existed before the foreign key was introduced.
delete from public.aqvero_retention_notices n
where not exists(select 1 from public.aqvero_user_data d where d.id=n.record_id);
do $retention_fk$
begin
  if not exists(
    select 1 from pg_constraint
    where conrelid='public.aqvero_retention_notices'::regclass
      and conname='aqvero_retention_notices_record_id_fkey'
  ) then
    alter table public.aqvero_retention_notices
      add constraint aqvero_retention_notices_record_id_fkey
      foreign key(record_id) references public.aqvero_user_data(id) on delete cascade;
  end if;
end;
$retention_fk$;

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

-- Schedule jobs automatically when pg_cron is enabled. If it is not
-- enabled in this Supabase project, the migration remains successful and
-- prints a notice; enable pg_cron and rerun this file to schedule the jobs.
do $retention_cron$
declare cron_enabled boolean; job_exists boolean;
begin
  select exists(select 1 from pg_extension where extname='pg_cron') into cron_enabled;
  if cron_enabled then
    execute 'select exists(select 1 from cron.job where jobname=$1)'
      into job_exists using 'aqvero-retention-notices';
    if not job_exists then
      execute 'select cron.schedule($1,$2,$3)'
        using 'aqvero-retention-notices','15 2 * * *','select public.aqvero_queue_retention_notices();';
    end if;
    execute 'select exists(select 1 from cron.job where jobname=$1)'
      into job_exists using 'aqvero-retention-purge';
    if not job_exists then
      execute 'select cron.schedule($1,$2,$3)'
        using 'aqvero-retention-purge','30 2 * * *','select public.aqvero_purge_expired_user_data();';
    end if;
  else
    raise notice 'pg_cron is not enabled; retention jobs were not scheduled.';
  end if;
end;
$retention_cron$;

-- Functions are intended for scheduled database execution, not public RPC.
revoke all on function public.aqvero_queue_retention_notices() from public, anon, authenticated;
revoke all on function public.aqvero_purge_expired_user_data() from public, anon, authenticated;
