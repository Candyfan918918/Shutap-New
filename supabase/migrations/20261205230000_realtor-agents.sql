-- Shutap for Realtors, the video product: slice 4, the phone flow (Dec 5
-- 2026). Still dark behind the realtorsvideo flag.
--
-- realtor_agents: the agent's own details for the end of their videos on a
-- paid plan (the brief, section 6): name, brokerage, license number, phone,
-- the last line of the video, and a headshot or logo as a small data: image.
-- Asked once, after paying; kept as typed. It is the agent's own business
-- card, shown on their own video: the same planned exception to the Scrubber
-- as a shop's name and logo. One row per account.
--
-- Nothing else is new: scripts are kept in realtor_scripts and videos in
-- shop_videos (product = 'realtors'), both from 20261205200000_realtor-video.
--
-- Only the server reads or writes this. Safe to run twice, and after
-- 20261205200000_realtor-video.
create table if not exists public.realtor_agents (
  user_id uuid primary key,
  name text not null default '',
  brokerage text not null default '',
  license text not null default '',
  phone text not null default '',
  cta text not null default '',
  photo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.realtor_agents enable row level security;
revoke all on public.realtor_agents from anon, authenticated;
grant all on public.realtor_agents to service_role;
