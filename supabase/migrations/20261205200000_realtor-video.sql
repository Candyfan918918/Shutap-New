-- Shutap for Realtors, the video product: slice 0 (Dec 5 2026, brief approved
-- by Candy). Dark behind the realtorsvideo flag. Nothing in the live site
-- reads or writes any of this yet.
--
-- realtor_listings: one row per listing an agent confirmed. `facts` is the
-- fact sheet exactly as the agent left it on "Is this the listing?" (address,
-- price, beds, baths, sizes, year, type, HOA, parking, city, neighborhood,
-- schools): every script is written from it and from nothing else. `details`
-- are the "Your videos can mention" chips; `must_say` and `never_say` are the
-- agent's own. `status` is where the listing is in its sale. This is the
-- agent's own listing information, kept as typed, like a shop's name and
-- city. It is separate from `listings` (the kit), which stays live until the
-- switch-over.
--
-- realtor_scripts: one script for one video of one listing. `shots` is the
-- script as written (one row per shot); `lines` holds the lines as the agent
-- left them (their edits and the "funnier" versions they kept), by shot
-- number; `locks` the shots they locked. `day` is the Pacific day, so
-- scripts can be held to a fair-use number a day.
--
-- realtor_reads: one row per listing read, counted by who asked ('user:<id>'
-- or 'anon:<browser id>'), because reading the link runs before sign-up.
--
-- shop_videos: a realtor video is counted in the same table as a
-- small-business video (Candy, Dec 5: one count across products: the 3 free
-- videos and Basic's 1 a day are shared), is kept the same 30 days and shows
-- in the same My creations. `product` tells them apart. A small-business
-- video still must have its shop.
--
-- Only the server reads or writes these. Safe to run twice, and after
-- 20261121210000_shop-skits.
create table if not exists public.realtor_listings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  -- where it was read from: a host name, 'pasted' or 'typed'
  source text not null default 'typed',
  url text,
  facts jsonb not null default '{}'::jsonb,
  details jsonb not null default '[]'::jsonb,
  must_say jsonb not null default '[]'::jsonb,
  never_say jsonb not null default '[]'::jsonb,
  status text not null default 'listed' check (status in ('listed', 'open', 'price')),
  -- the last time the facts were read from the link ("Refresh facts")
  read_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists realtor_listings_user_idx on public.realtor_listings (user_id, created_at desc);

create table if not exists public.realtor_scripts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null,
  listing_id uuid not null references public.realtor_listings(id) on delete cascade,
  shoot text not null check (shoot in ('reveal', 'tour', 'neighborhood', 'invite', 'moment', 'doors', 'alert')),
  tone text not null check (tone in ('funny', 'trust', 'luxury')),
  length int not null check (length in (15, 30, 60)),
  camera text not null default 'me' check (camera in ('me', 'voice', 'text')),
  -- the rooms ticked for a tour
  rooms jsonb not null default '[]'::jsonb,
  -- "What do you tell buyers about this house?", after the Guard
  story text not null default '',
  shots jsonb not null,
  lines jsonb not null default '{}'::jsonb,
  locks jsonb not null default '[]'::jsonb,
  prompt_version text not null,
  tier text not null,
  day text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists realtor_scripts_user_day_idx on public.realtor_scripts (user_id, day, created_at desc);
create index if not exists realtor_scripts_listing_idx on public.realtor_scripts (listing_id, created_at desc);

create table if not exists public.realtor_reads (
  id uuid primary key default gen_random_uuid(),
  subject text not null,
  user_id uuid,
  day text not null,
  -- the site the link pointed at, or 'pasted'
  host text not null default '',
  found boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists realtor_reads_subject_day_idx on public.realtor_reads (subject, day);

alter table public.shop_videos add column if not exists product text not null default 'smallbusiness';
alter table public.shop_videos add column if not exists listing_id uuid references public.realtor_listings(id) on delete set null;
alter table public.shop_videos add column if not exists script_id uuid references public.realtor_scripts(id) on delete set null;
alter table public.shop_videos alter column shop_id drop not null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'shop_videos_product_check') then
    alter table public.shop_videos add constraint shop_videos_product_check check (product in ('smallbusiness', 'realtors'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'shop_videos_shop_needed_check') then
    alter table public.shop_videos add constraint shop_videos_shop_needed_check check (product <> 'smallbusiness' or shop_id is not null);
  end if;
end $$;
create index if not exists shop_videos_listing_idx on public.shop_videos (listing_id, created_at desc) where listing_id is not null;

alter table public.realtor_listings enable row level security;
alter table public.realtor_scripts enable row level security;
alter table public.realtor_reads enable row level security;
revoke all on public.realtor_listings, public.realtor_scripts, public.realtor_reads from anon, authenticated;
grant all on public.realtor_listings, public.realtor_scripts, public.realtor_reads to service_role;
