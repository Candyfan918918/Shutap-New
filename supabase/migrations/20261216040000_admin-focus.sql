-- Admin focus page (Dec 15 2026): small business + realtors.
-- 1) Visits keep the visitor's state/region and city (from Cloudflare's
--    location data on the request; never the IP address), so the admin map
--    can show US states. Rows before this run have no region.
-- 2) People the founder hides from the admin numbers (her own browsers,
--    friends, test runs). Only the server (service role) reads or writes it.
-- 3) Client events named their product only inside properties: the column
--    kept its 'bits' default. Copy the product into the column for the
--    small business and realtor events already written.
alter table public.visits add column if not exists region text;

create table if not exists public.admin_hidden_people (
  who text primary key,          -- 'u:<user id>' or 's:<browser session id>'
  why text,
  created_at timestamptz not null default now()
);
alter table public.admin_hidden_people enable row level security;

update public.events
   set product = properties->>'product'
 where product = 'bits'
   and properties->>'product' in ('smallbusiness', 'realtors');
