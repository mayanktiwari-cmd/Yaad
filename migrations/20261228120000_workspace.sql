alter table public.notes add column folder text not null default '' check (length(folder) <= 60);
create index notes_subject_idx on public.notes(visitor_id, kind, folder, updated_at desc, id desc);

create function public.note_folders(p_owner text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  select coalesce(jsonb_agg(distinct folder order by folder), '[]'::jsonb)
  from public.notes where visitor_id=p_owner and folder <> ''
$$;

create function public.search_workspace(p_owner text, p_query text) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with documents as (
    select id, 'reading' as kind, title, extracted_text as body, id as material, created_at as stamp
    from public.materials where visitor_id=p_owner
    union all
    select id, kind, title, concat_ws(' ',folder,header,body,footer), material_id, updated_at
    from public.notes where visitor_id=p_owner
    union all
    select c.id,'chat',m.title,concat_ws(' ',c.content,c.reply_locale->>'text'),m.id,c.created_at
    from public.messages c join public.materials m on m.id=c.material_id and m.visitor_id=p_owner
    where c.visitor_id=p_owner
  ), hits as (
    select id,kind,title,material,stamp,
      substr(body,greatest(1,strpos(lower(body),lower(p_query))-55),180) as snippet
    from documents where strpos(lower(body),lower(p_query))>0
      or (kind <> 'chat' and strpos(lower(title),lower(p_query))>0)
    order by stamp desc,id limit 40
  )
  select coalesce(jsonb_agg(hits order by stamp desc,id),'[]'::jsonb) from hits
$$;
revoke all on function public.note_folders(text), public.search_workspace(text,text) from public, anon, authenticated;
grant execute on function public.note_folders(text), public.search_workspace(text,text) to service_role;
