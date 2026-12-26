-- Existing notes keep a null request_id. Each new submission can safely be retried.
alter table public.notes add column request_id uuid;
create unique index notes_request_idx on public.notes(visitor_id, request_id);
create index notes_by_kind_updated_idx on public.notes(visitor_id, kind, updated_at desc, id desc);

-- One call owns the whole transaction, including the review. Only server routes
-- determine p_visitor from a signed session. Never expose this to browser roles.
create function public.save_study_note(
  p_visitor text, p_request uuid, p_material uuid, p_kind text, p_title text,
  p_header text, p_body text, p_footer text, p_quote text
) returns setof public.notes
language plpgsql volatile security invoker set search_path = '' as $$
declare
  saved public.notes%rowtype;
  new_idea uuid;
begin
  if p_request is null or p_visitor is null then
    raise exception 'Missing submission identity' using errcode = '22023';
  end if;
  if p_material is not null or p_kind = 'ai' then
    perform 1 from public.materials where id = p_material and visitor_id = p_visitor for key share;
    if not found then
      raise exception 'Page unavailable' using errcode = 'PYA01';
    end if;
  end if;

  insert into public.notes(visitor_id, request_id, material_id, kind, title, header, body, footer, source_quote)
    values (p_visitor, p_request, p_material, p_kind, p_title, p_header, p_body, p_footer, p_quote)
    on conflict (visitor_id, request_id) do nothing returning * into saved;

  if not found then
    select * into strict saved from public.notes
      where visitor_id = p_visitor and request_id = p_request;
    if row(saved.material_id, saved.kind, saved.title, saved.header, saved.body, saved.footer, saved.source_quote)
       is distinct from row(p_material, p_kind, p_title, p_header, p_body, p_footer, p_quote) then
      raise exception 'Submission already used' using errcode = 'PYA02';
    end if;
  elsif p_kind = 'ai' then
    insert into public.ideas(visitor_id, material_id, title, explanation, source_quote)
      values (p_visitor, p_material, p_title, p_body, p_quote) returning id into new_idea;
    update public.notes set idea_id = new_idea where id = saved.id and visitor_id = p_visitor
      returning * into saved;
    insert into public.reviews(visitor_id, note_id, idea_id, interval_days, due_at)
      values (p_visitor, saved.id, new_idea, 2, now() + interval '48 hours');
  end if;
  return next saved;
end;
$$;

revoke all on function public.save_study_note(text,uuid,uuid,text,text,text,text,text,text)
  from public, anon, authenticated;
grant execute on function public.save_study_note(text,uuid,uuid,text,text,text,text,text,text)
  to service_role;
