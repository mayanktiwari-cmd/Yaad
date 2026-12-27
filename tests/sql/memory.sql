-- Disposable database only. now() is fixed for this transaction.
begin;
do $$
declare
  page uuid;
  owner_id text := 'memory-test';
  first_score jsonb := '[{"title":"A","result":"missed"},{"title":"B","result":"covered"}]';
  later_score jsonb := '[{"title":"A","result":"missed"},{"title":"B","result":"missed"}]';
  due timestamptz;
  original timestamptz;
  saved jsonb;
begin
  if has_function_privilege('anon','public.memory_queue(text,boolean)','execute')
    or has_function_privilege('authenticated','public.record_practice(text,uuid,jsonb,boolean,boolean)','execute') then
    raise exception 'Browser role has access';
  end if;
  insert into public.materials(visitor_id,title,extracted_text)
    values (owner_id,'Birds','Birds build nests. Birds use twigs.') returning id into page;
  insert into public.teach_rubrics(visitor_id,material_id,concepts,version)
    values (owner_id,page,'[
      {"id":"3dc7de23-e0c5-457c-aa24-820db001abbe","title":"A","quote":"Birds build nests.","idea":"Birds build nests."},
      {"id":"1f02b795-dddc-45fd-826f-07eb422a76a0","title":"B","quote":"Birds use twigs.","idea":"Birds use twigs."}
    ]','test');
  perform public.record_practice(owner_id,page,first_score,false,false);
  if public.memory_queue(owner_id,true)->'items' <> '[]' then raise exception 'Opt out ignored'; end if;
  saved := public.record_practice(owner_id,page,first_score,true,false);
  due := (saved->>'recallDue')::timestamptz;
  if due is distinct from now()+interval '24 hours' then raise exception 'Wrong deadline'; end if;
  update public.reviews set due_at=now()+interval '5 days' where visitor_id=owner_id returning due_at into original;
  perform public.record_practice(owner_id,page,first_score,true,false);
  if public.record_practice(owner_id,page,later_score,true,true) is not null
    or public.memory_queue(owner_id,true)#>'{items,0,baseline}' <> 'null'
    or public.memory_queue('other',true)->'items' <> '[]' then raise exception 'Premature access'; end if;
  update public.teach_rubrics set recall_due=now() where visitor_id=owner_id;
  if public.record_practice('other',page,later_score,true,true) is not null
    or public.memory_queue(owner_id,false)->>'ready' <> '1' then raise exception 'Bad eligibility'; end if;
  saved := public.record_practice(owner_id,page,later_score,true,true);
  if saved is null or public.record_practice(owner_id,page,first_score,true,true) is not null
    or public.memory_queue(owner_id,false)->>'ready' <> '0'
    or public.memory_queue(owner_id,true)#>'{items,0,baseline}' is distinct from first_score
    or public.memory_queue(owner_id,true)#>'{items,0,scores}' is distinct from later_score
    or (select count(*) from public.reviews where visitor_id=owner_id) <> 2
    or not exists(select 1 from public.reviews where visitor_id=owner_id and due_at=original) then
    raise exception 'Completion or spaced review invariant failed';
  end if;
  delete from public.materials where id=page and visitor_id=owner_id;
  if public.memory_queue(owner_id,true)->'items' <> '[]' then raise exception 'Deletion failed'; end if;
end $$;
rollback;
