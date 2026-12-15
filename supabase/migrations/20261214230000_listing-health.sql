-- Listing health: every morning the listing reader is checked on two homes
-- for sale in Menlo Park and Woodside that the site finds on its own, and a
-- problem emails the founder. Added Dec 14 2026 after a day of fixing wrong
-- boxes (HOA, lot, baths, schools) that nobody would have been told about.
create table if not exists public.listing_health (
  id bigserial primary key,
  created_at timestamptz not null default now(),
  source text not null,
  ok boolean not null,
  ms integer not null,
  problems jsonb not null default '[]'::jsonb,
  detail jsonb
);
alter table public.listing_health enable row level security;

do $$
begin
  if exists (select 1 from cron.job where jobname = 'listing-health') then
    perform cron.unschedule('listing-health');
  end if;
end $$;

-- 14:43 UTC: 6:43am Pacific in winter, 7:43am in summer
select cron.schedule(
  'listing-health',
  '43 14 * * *',
  $$ select net.http_get(url := 'https://shutap.com/api/public/listing-health', timeout_milliseconds := 120000); $$
);
