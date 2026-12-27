-- Bound both the candidate set and the data crossing the database boundary.
create function public.reading_matches(p_owner text, p_current uuid, p_terms text[])
returns table(title text, excerpt text)
language sql stable security invoker set search_path='' as $$
  with recent as materialized (
    select m.id, m.title, m.extracted_text, m.created_at,
           lower(m.title || ' ' || m.extracted_text) as searchable
    from public.materials m
    where m.visitor_id=p_owner and m.id<>p_current
    order by m.created_at desc limit 20
  ), terms as (
    select distinct term from unnest(p_terms[1:12]) term where length(term) between 3 and 64
  )
  select r.title, substr(r.extracted_text, greatest(1, h.pos-length(r.title)-151),700)
  from recent r cross join lateral (
    select count(*) as hits, min(strpos(r.searchable,term)) as pos
    from terms where strpos(r.searchable,term)>0
  ) h
  where h.hits>0 order by h.hits desc,r.created_at desc limit 3
$$;
revoke all on function public.reading_matches(text,uuid,text[]) from public,anon,authenticated;
grant execute on function public.reading_matches(text,uuid,text[]) to service_role;
