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
