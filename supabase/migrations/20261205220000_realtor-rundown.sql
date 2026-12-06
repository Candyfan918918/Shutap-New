-- Shutap for Realtors, the video product (Dec 5 2026): an eighth video, "The
-- full rundown" (Candy: "build the rundown"). The scripts table only allowed
-- the first seven video keys; this lets it keep a rundown script too.
-- Nothing reads or writes agents' scripts until the phone flow is built, so
-- nothing breaks before this is run. Safe to run twice, and after
-- 20261205200000_realtor-video.
do $$
begin
  if to_regclass('public.realtor_scripts') is not null then
    alter table public.realtor_scripts drop constraint if exists realtor_scripts_shoot_check;
    alter table public.realtor_scripts add constraint realtor_scripts_shoot_check
      check (shoot in ('reveal', 'tour', 'neighborhood', 'rundown', 'invite', 'moment', 'doors', 'alert'));
  end if;
end $$;
