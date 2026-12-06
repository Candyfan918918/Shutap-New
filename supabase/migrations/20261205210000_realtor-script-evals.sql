-- Shutap for Realtors, the video product (Dec 5 2026, slice 2): the
-- founder's ratings from /realtors-lab, before any agent sees a script.
-- One row per script written in the lab: the fact sheet and the choices as
-- typed into the lab (invented listings or the founder's own tests; never an
-- agent's), every draft with what the checks and the fact reading flagged,
-- and the rating. Only the server reads or writes this. Safe to run twice.
create table if not exists public.realtor_script_evals (
  id uuid primary key default gen_random_uuid(),
  sheet jsonb not null,
  ask jsonb not null,
  result jsonb not null,
  shoot text not null,
  tone text not null,
  prompt_version text not null,
  rating text check (rating in ('pick', 'cut', 'rewrite')),
  notes text,
  created_at timestamptz not null default now()
);
alter table public.realtor_script_evals enable row level security;
revoke all on public.realtor_script_evals from anon, authenticated;
grant all on public.realtor_script_evals to service_role;
