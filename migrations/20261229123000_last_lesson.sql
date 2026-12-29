-- Keep one completed standalone lesson per owner. Never store raw search results.
create table public.last_lessons (
  visitor_id text primary key,
  lesson jsonb not null check (jsonb_typeof(lesson) = 'object')
);
alter table public.last_lessons enable row level security;
revoke all on public.last_lessons from public, anon, authenticated;
grant select, insert, update, delete on public.last_lessons to service_role;
