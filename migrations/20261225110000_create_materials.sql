-- Stage 3: store extracted reading material per visitor.
-- Uploaded image/PDF files are never stored; only extracted text.
create table if not exists public.materials (
  id uuid primary key default gen_random_uuid(),
  visitor_id text not null,
  title text not null check (char_length(title) between 1 and 160),
  source_type text not null default 'image' check (source_type in ('image', 'pdf', 'arxiv')),
  language text not null default 'en-IN' check (language in ('en-IN', 'hi-IN')),
  extracted_text text not null check (char_length(extracted_text) >= 1),
  created_at timestamptz not null default now()
);

create index if not exists materials_visitor_created_idx
  on public.materials (visitor_id, created_at desc);

-- All reads and writes go through Next.js server routes using service_role.
-- Enabling RLS with no anon/authenticated policies blocks direct browser access.
alter table public.materials enable row level security;
revoke all on table public.materials from anon, authenticated;
