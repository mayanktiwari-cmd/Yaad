-- Keep a stable set of concepts for retries. Audio and student transcripts never enter this table.
create table public.teach_rubrics (
  visitor_id text not null,
  material_id uuid not null references public.materials(id) on delete cascade,
  concepts jsonb not null check (jsonb_typeof(concepts) = 'array' and jsonb_array_length(concepts) between 1 and 5),
  version text not null,
  primary key (visitor_id, material_id)
);
alter table public.teach_rubrics enable row level security;
revoke all on public.teach_rubrics from public, anon, authenticated;
grant select, insert, delete on public.teach_rubrics to service_role;

-- Reserve the entire operation under one day lock. No concurrent count/insert races.
create function public.reserve_study_usage(p_owner text, p_action text, p_personal int, p_global int)
returns text language plpgsql volatile security invoker set search_path = '' as $$
declare
  today text := to_char(current_timestamp at time zone 'UTC', 'YYYY-MM-DD');
  used int;
  total int;
begin
  perform pg_advisory_xact_lock(245631, hashtext(today));
  select count(*) filter(where visitor_id=p_owner), count(*) into used, total
    from public.usage where day_key=today;
  if used >= p_personal then return 'visitor'; end if;
  if total >= p_global then return 'app'; end if;
  insert into public.usage(visitor_id,day_key,bucket) values (p_owner,today,p_action);
  return 'ok';
end;
$$;
revoke all on function public.reserve_study_usage(text,text,int,int) from public, anon, authenticated;
grant execute on function public.reserve_study_usage(text,text,int,int) to service_role;

create function public.queue_missed_ideas(p_owner text,p_material uuid,p_missed uuid[])
returns integer language plpgsql volatile security invoker set search_path = '' as $$
declare
  entry jsonb;
  added integer := 0;
begin
  perform 1 from public.materials where id=p_material and visitor_id=p_owner for key share;
  if not found then raise exception 'Reading unavailable' using errcode='PYA01'; end if;
  for entry in select jsonb_array_elements(concepts) from public.teach_rubrics
    where visitor_id=p_owner and material_id=p_material
  loop
    if (entry->>'id')::uuid = any(p_missed) then
      perform public.save_study_note(p_owner,(entry->>'id')::uuid,p_material,'ai',entry->>'title',
        '',entry->>'idea','',entry->>'quote');
      added := added+1;
    end if;
  end loop;
  return added;
end;
$$;
revoke all on function public.queue_missed_ideas(text,uuid,uuid[]) from public, anon, authenticated;
grant execute on function public.queue_missed_ideas(text,uuid,uuid[]) to service_role;
