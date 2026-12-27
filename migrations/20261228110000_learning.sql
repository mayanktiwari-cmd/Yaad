alter table public.teach_rubrics add column last_check jsonb,
  add column checked_at timestamptz;
grant update(last_check, checked_at) on public.teach_rubrics to service_role;
create index teach_recent on public.teach_rubrics(visitor_id, checked_at desc);
create index links_recent on public.links(visitor_id, created_at desc);

create function public.study_plan(p_owner text) returns jsonb
language sql stable security invoker set search_path = '' as $$
select jsonb_build_object(
 'due', (select count(*) from public.reviews where visitor_id=p_owner and due_at<=now()),
 'recent', (select coalesce(jsonb_agg(t),'[]') from (
   select m.id,m.title,r.last_check as concepts,r.checked_at
   from public.teach_rubrics r join public.materials m on m.id=r.material_id and m.visitor_id=p_owner
   where r.visitor_id=p_owner and r.checked_at is not null order by r.checked_at desc limit 12
 ) t),
 'links', (select coalesce(jsonb_agg(t),'[]') from (
   select l.id,a.material_id as source,b.material_id as target,a.title as first,b.title as second,l.reason
   from public.links l
   join public.ideas a on a.id=l.source_idea_id and a.visitor_id=p_owner
   join public.ideas b on b.id=l.target_idea_id and b.visitor_id=p_owner
   where l.visitor_id=p_owner and l.feedback is distinct from 'not_related'
   order by l.created_at desc limit 6
 ) t),
 'next', (select jsonb_build_object('id',m.id,'title',m.title)
   from public.materials m where m.visitor_id=p_owner and not exists
   (select 1 from public.teach_rubrics r where r.material_id=m.id and r.visitor_id=p_owner and r.checked_at is not null)
   order by m.created_at desc limit 1)
)
$$;
revoke all on function public.study_plan(text) from public, anon, authenticated;
grant execute on function public.study_plan(text) to service_role;
