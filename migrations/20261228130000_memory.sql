-- The rubric owns the challenge, so deleting a reading removes its scores too.
alter table public.teach_rubrics
  add column recall_due timestamptz,
  add column baseline jsonb,
  add column recalled_at timestamptz,
  add column recall_result jsonb;
grant update(recall_due,baseline,recalled_at,recall_result) on public.teach_rubrics to service_role;
create index pending_recall on public.teach_rubrics(visitor_id,recall_due)
  where recalled_at is null and recall_due is not null;

-- One transaction for coverage, challenge state and idempotent spaced reviews.
create function public.record_practice(p_owner text, p_material uuid, p_scores jsonb,
  p_schedule boolean, p_recall boolean) returns jsonb
language plpgsql volatile security invoker set search_path='' as $$
declare
  r public.teach_rubrics%rowtype;
  missed uuid[];
  scheduled int := 0;
begin
  select * into r from public.teach_rubrics where visitor_id=p_owner and material_id=p_material for update;
  if not found then return null; end if;
  if p_recall and (r.recall_due is null or r.recall_due > now() or r.recalled_at is not null) then
    return null;
  end if;
  if jsonb_array_length(p_scores) is distinct from jsonb_array_length(r.concepts)
    or exists (select 1 from jsonb_array_elements(p_scores) s
      where coalesce(s->>'result','') not in ('missed','covered','uncertain')) then
    raise exception 'Invalid coverage';
  end if;
  if p_schedule then
    select array_agg((item->>'id')::uuid) into missed
      from jsonb_array_elements(r.concepts) with ordinality as t(item,i)
      where p_scores->(i::int-1)->>'result'='missed';
    if missed is not null then
      scheduled := public.queue_missed_ideas(p_owner,p_material,missed);
    end if;
  end if;
  if p_recall then
    r.recalled_at := now();
    r.recall_result := p_scores;
  elsif p_schedule and r.recall_due is null then
    r.recall_due := now()+interval '24 hours';
    r.baseline := p_scores;
  end if;
  update public.teach_rubrics set last_check=p_scores, checked_at=now(),
    recall_due=r.recall_due, baseline=r.baseline, recalled_at=r.recalled_at, recall_result=r.recall_result
    where visitor_id=p_owner and material_id=p_material;
  return jsonb_build_object('scheduled',scheduled,'recallDue',
    case when r.recalled_at is null then r.recall_due end);
end $$;

create function public.memory_queue(p_owner text, p_details boolean) returns jsonb
language sql stable security invoker set search_path='' as $$
select jsonb_build_object(
  'ready',count(*) filter(where recall_due<=now()),
  'next',min(recall_due) filter(where recall_due>now()),
  'now',now(),
  'items',case when p_details then (
    select coalesce(jsonb_agg(q),'[]') from (
      select r.material_id as id, m.title, r.recall_due as due, r.recalled_at as finished,
        r.recall_due<=now() and r.recalled_at is null as ready,
        case when r.recalled_at is not null then r.baseline end as baseline,
        r.recall_result as scores
      from (
        (select material_id, recall_due, recalled_at, baseline, recall_result from public.teach_rubrics
          where visitor_id=p_owner and recall_due is not null and recalled_at is null order by recall_due limit 50)
        union all
        (select material_id, recall_due, recalled_at, baseline, recall_result from public.teach_rubrics
          where visitor_id=p_owner and recalled_at is not null order by recalled_at desc limit 10)
      ) r join public.materials m on m.id=r.material_id and m.visitor_id=p_owner
      order by (r.recalled_at is null) desc, r.recalled_at desc, r.recall_due
    ) q
  ) else '[]'::jsonb end
) from public.teach_rubrics where visitor_id=p_owner and recalled_at is null and recall_due is not null
$$;
revoke all on function public.record_practice(text,uuid,jsonb,boolean,boolean), public.memory_queue(text,boolean)
  from public,anon,authenticated;
grant execute on function public.record_practice(text,uuid,jsonb,boolean,boolean), public.memory_queue(text,boolean)
  to service_role;
