create table public.study_profiles (
  visitor_id text primary key,
  name text not null default '' check (char_length(name) <= 60),
  profession text not null default '' check (char_length(profession) <= 80)
);
alter table public.study_profiles enable row level security;
revoke all on public.study_profiles from public, anon, authenticated;
grant select, insert, update, delete on public.study_profiles to service_role;
