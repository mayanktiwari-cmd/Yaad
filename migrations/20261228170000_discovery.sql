-- Leave historical documents alone. The first open of a new reading claims one check.
alter table public.materials add column discovery_pending boolean not null default false;
alter table public.materials alter column discovery_pending set default true;
grant update(discovery_pending) on public.materials to service_role;

create function public.connection_candidates(p_owner text,p_current uuid)
returns table(id uuid,title text,quote text)
language sql stable security invoker set search_path='' as $$
  -- Include earlier documents even if the reader never created a study note.
  with candidates as (
    (select i.material_id as id, i.title, left(i.source_quote,480) as quote, i.created_at
     from public.ideas i
     where i.visitor_id=p_owner and i.material_id<>p_current
     order by i.created_at desc limit 100)
    union all
    (select m.id, m.title, left(m.extracted_text,480), m.created_at
     from public.materials m
     where m.visitor_id=p_owner and m.id<>p_current and not m.is_demo
     order by m.created_at desc limit 100)
  )
  select c.id,c.title,c.quote from candidates c
  join public.materials m on m.id=c.id and m.visitor_id=p_owner and not m.is_demo
  where length(trim(c.quote))>0 and strpos(m.extracted_text,c.quote)>0
    and exists(select from public.materials where visitor_id=p_owner and id=p_current)
  order by c.created_at desc limit 100
$$;

create function public.reading_links(p_owner text,p_current uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
  select coalesce(jsonb_agg(q),'[]') from (
    select l.id, a.source_quote as "sourceQuote", m.title as "targetTitle",
      b.source_quote as "targetQuote", m.id as "targetMaterialId", l.reason,l.probability,l.feedback,
      coalesce(r.last_check @> '[{"result":"missed"}]'::jsonb,false) as "needsReview"
    from public.ideas a
    join public.links l on l.source_idea_id=a.id and l.visitor_id=p_owner
    join public.ideas b on b.id=l.target_idea_id and b.visitor_id=p_owner
    join public.materials m on m.id=b.material_id and m.visitor_id=p_owner
    left join public.teach_rubrics r on r.material_id=m.id and r.visitor_id=p_owner
    where a.visitor_id=p_owner and a.material_id=p_current
    order by l.probability desc limit 2
  ) q
$$;

create function public.save_connection(p_owner text,p_source uuid,p_target uuid,
  p_first text,p_second text,p_score real,p_reason text)
returns boolean language plpgsql volatile security invoker set search_path='' as $$
declare
  src uuid;
  dst uuid;
begin
  if p_source=p_target or p_score not between 0 and 1 or length(trim(p_first))=0 or length(trim(p_second))=0
    then return false; end if;
  -- Lock in a stable order. Recheck the evidence after inference and reuse existing anchors.
  perform id from public.materials where visitor_id=p_owner and id in (p_source,p_target)
    order by id for update;
  if not exists(select from public.materials where visitor_id=p_owner and id=p_source and strpos(extracted_text,p_first)>0)
    or not exists(select from public.materials where visitor_id=p_owner and id=p_target and strpos(extracted_text,p_second)>0)
    or exists(select from public.links l join public.ideas a on a.id=l.source_idea_id
      join public.ideas b on b.id=l.target_idea_id where l.visitor_id=p_owner
      and a.visitor_id=p_owner and b.visitor_id=p_owner and a.material_id=p_source and b.material_id=p_target)
    then return false; end if;
  select id into src from public.ideas where visitor_id=p_owner and material_id=p_source and source_quote=p_first limit 1;
  select id into dst from public.ideas where visitor_id=p_owner and material_id=p_target and source_quote=p_second limit 1;
  if src is null then
    insert into public.ideas(visitor_id,material_id,title,explanation,source_quote)
      select p_owner,id,title,p_first,p_first from public.materials where id=p_source and visitor_id=p_owner returning id into src;
  end if;
  if dst is null then
    insert into public.ideas(visitor_id,material_id,title,explanation,source_quote)
      select p_owner,id,title,p_second,p_second from public.materials where id=p_target and visitor_id=p_owner returning id into dst;
  end if;
  insert into public.links(visitor_id,source_idea_id,target_idea_id,probability,reason)
    values(p_owner,src,dst,p_score,p_reason);
  return true;
end $$;
revoke all on function public.connection_candidates(text,uuid),public.reading_links(text,uuid),
  public.save_connection(text,uuid,uuid,text,text,real,text) from public,anon,authenticated;
grant execute on function public.connection_candidates(text,uuid),public.reading_links(text,uuid),
  public.save_connection(text,uuid,uuid,text,text,real,text) to service_role;
