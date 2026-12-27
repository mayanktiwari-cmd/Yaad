create table public.reading_positions (
  visitor_id text not null,
  material_id uuid not null references public.materials(id) on delete cascade,
  page integer not null check (page between 1 and 50),
  paragraph integer not null check (paragraph between 0 and 50000),
  fraction real not null check (fraction between 0 and 1),
  horizontal real not null check (horizontal between 0 and 1),
  text_mode boolean not null,
  zoom integer not null check (zoom between 75 and 200 and zoom % 25 = 0),
  observed_at timestamptz not null,
  closed_at timestamptz,
  primary key(visitor_id,material_id)
);
create index positions_recent on public.reading_positions(visitor_id,observed_at desc);
alter table public.reading_positions enable row level security;
revoke all on public.reading_positions from public, anon, authenticated;
grant select, insert, update, delete on public.reading_positions to service_role;

-- An older scroll update must not replace the final pagehide checkpoint.
create function public.save_reading_position(p_owner text, p_id uuid, p_position jsonb)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
  stamp timestamptz := least((p_position->>'at')::timestamptz,clock_timestamp());
begin
  perform 1 from public.materials where id=p_id and visitor_id=p_owner for key share;
  if not found then return false; end if;
  insert into public.reading_positions
    (visitor_id,material_id,page,paragraph,fraction,horizontal,text_mode,zoom,observed_at,closed_at)
  values (p_owner,p_id,(p_position->>'page')::int,(p_position->>'paragraph')::int,
    (p_position->>'fraction')::real,(p_position->>'horizontal')::real,(p_position->>'text_mode')::boolean,
    (p_position->>'zoom')::int,stamp,case when (p_position->>'closed')::boolean then stamp end)
  on conflict (visitor_id,material_id) do update set
    page=excluded.page,paragraph=excluded.paragraph,fraction=excluded.fraction,horizontal=excluded.horizontal,
    text_mode=excluded.text_mode,zoom=excluded.zoom,observed_at=excluded.observed_at,closed_at=excluded.closed_at
    where reading_positions.observed_at <= excluded.observed_at;
  return true;
end;
$$;
revoke all on function public.save_reading_position(text,uuid,jsonb) from public, anon, authenticated;
grant execute on function public.save_reading_position(text,uuid,jsonb) to service_role;
