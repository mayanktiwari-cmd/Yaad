-- The separate facts a full quiz answer needs, so feedback can name the one that was missed.
alter table public.questions
  add column key_points jsonb not null default '[]'::jsonb check (jsonb_typeof(key_points) = 'array');
