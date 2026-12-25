-- Stage 4-9 tables for Yaad v2.
-- Every table is filtered by visitor_id in server routes using service_role.
-- RLS is enabled with no anon/authenticated policies to block direct browser access.

alter table public.materials
  add column if not exists summary_json jsonb,
  add column if not exists summary_partial boolean not null default false,
  add column if not exists arxiv_id text,
  add column if not exists is_demo boolean not null default false,
  add column if not exists page_count integer not null default 1;

create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  material_id uuid not null references public.materials(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  explanation text not null,
  source_quote text not null,
  created_at timestamptz not null default now()
);
create index if not exists ideas_visitor_created_idx on public.ideas (visitor_id, created_at desc);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  material_id uuid not null references public.materials(id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  passage text,
  cited_source text,
  prompt_version text,
  created_at timestamptz not null default now()
);
create index if not exists messages_visitor_material_idx on public.messages (visitor_id, material_id, created_at asc);

create table if not exists public.notes (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  material_id uuid references public.materials(id) on delete cascade,
  idea_id uuid references public.ideas(id) on delete set null,
  kind text not null check (kind in ('ai', 'sticky', 'notebook')),
  title text not null check (char_length(title) between 1 and 160),
  header text not null default '',
  body text not null,
  footer text not null default '',
  source_quote text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists notes_visitor_kind_idx on public.notes (visitor_id, kind, created_at desc);

create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  note_id uuid not null references public.notes(id) on delete cascade,
  idea_id uuid references public.ideas(id) on delete set null,
  interval_days integer not null default 2 check (interval_days in (2, 3, 7, 14, 30)),
  due_at timestamptz not null,
  last_result text check (last_result in ('strong', 'partly', 'wrong')),
  review_count integer not null default 0,
  updated_at timestamptz not null default now()
);
create index if not exists reviews_visitor_due_idx on public.reviews (visitor_id, due_at asc);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  material_id uuid not null references public.materials(id) on delete cascade,
  idea_id uuid references public.ideas(id) on delete set null,
  prompt_text text not null,
  reference_answer text not null,
  source_quote text not null,
  prompt_version text not null,
  created_at timestamptz not null default now()
);
create index if not exists questions_visitor_material_idx on public.questions (visitor_id, material_id, created_at asc);

create table if not exists public.attempts (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  question_id uuid not null references public.questions(id) on delete cascade,
  material_id uuid not null references public.materials(id) on delete cascade,
  user_answer text not null,
  prism_score integer check (prism_score between 0 and 3),
  prism_confidence real,
  is_not_sure boolean not null default false,
  final_score integer not null check (final_score between 0 and 3),
  missed_idea text not null default '',
  self_graded boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists attempts_visitor_created_idx on public.attempts (visitor_id, created_at desc);

create table if not exists public.links (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  source_idea_id uuid not null references public.ideas(id) on delete cascade,
  target_idea_id uuid not null references public.ideas(id) on delete cascade,
  probability real not null,
  reason text not null,
  feedback text check (feedback in ('useful', 'not_related')),
  created_at timestamptz not null default now()
);
create index if not exists links_visitor_source_idx on public.links (visitor_id, source_idea_id);

create table if not exists public.usage (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  day_key text not null,
  bucket text not null,
  created_at timestamptz not null default now()
);
create index if not exists usage_day_visitor_idx on public.usage (day_key, visitor_id);

alter table public.ideas enable row level security;
alter table public.messages enable row level security;
alter table public.notes enable row level security;
alter table public.reviews enable row level security;
alter table public.questions enable row level security;
alter table public.attempts enable row level security;
alter table public.links enable row level security;
alter table public.usage enable row level security;

revoke all on table public.ideas from anon, authenticated;
revoke all on table public.messages from anon, authenticated;
revoke all on table public.notes from anon, authenticated;
revoke all on table public.reviews from anon, authenticated;
revoke all on table public.questions from anon, authenticated;
revoke all on table public.attempts from anon, authenticated;
revoke all on table public.links from anon, authenticated;
revoke all on table public.usage from anon, authenticated;
