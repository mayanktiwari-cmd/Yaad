-- Run only on a disposable, migrated PostgreSQL database with psql -v ON_ERROR_STOP=1.
begin;
create function pg_temp.fail_schedule() returns trigger language plpgsql as $$
begin
  raise exception 'Intentional schedule failure' using errcode = 'PYA99';
end;
$$;
create trigger fail_schedule before insert on public.reviews
  for each row when (new.visitor_id = 'test-save-a') execute function pg_temp.fail_schedule();

do $$
declare
  page uuid;
  submission uuid := gen_random_uuid();
begin
  if has_function_privilege('anon', 'public.save_study_note(text,uuid,uuid,text,text,text,text,text,text)', 'execute')
    or has_function_privilege('authenticated', 'public.save_study_note(text,uuid,uuid,text,text,text,text,text,text)', 'execute') then
    raise exception 'Untrusted role has access';
  end if;
  insert into public.materials(visitor_id,title,extracted_text)
    values ('test-save-a','Sample','Read from memory') returning id into page;
  begin
    perform public.save_study_note('test-save-a',submission,page,'ai','Recall','','Test','','Read from memory');
    raise exception 'Expected the schedule failure';
  exception when sqlstate 'PYA99' then null;
  end;
  if exists(select 1 from public.notes where request_id = submission)
    or exists(select 1 from public.ideas where material_id = page) then
    raise exception 'Failure left a partial save';
  end if;
  begin
    perform public.save_study_note('test-save-b',submission,page,'sticky','Test','','Test','','');
    raise exception 'Another visitor linked this page';
  exception when sqlstate 'PYA01' then null;
  end;
end;
$$;
drop trigger fail_schedule on public.reviews;
set local role service_role;
do $$
declare
  page uuid;
  submission uuid := gen_random_uuid();
  first_id uuid;
  retry_id uuid;
begin
  insert into public.materials(visitor_id,title,extracted_text)
    values ('test-save-a','Sample','Read from memory') returning id into page;
  select id into strict first_id from public.save_study_note(
    'test-save-a',submission,page,'ai','Recall','','Test','','Read from memory');
  select id into strict retry_id from public.save_study_note(
    'test-save-a',submission,page,'ai','Recall','','Test','','Read from memory');
  if first_id <> retry_id or (select count(*) from public.ideas where material_id = page) <> 1
    or (select count(*) from public.reviews where note_id = first_id
        and due_at = now() + interval '48 hours') <> 1 then
    raise exception 'Retry or scheduling failed';
  end if;
  begin
    perform public.save_study_note('test-save-a',submission,page,'ai','Changed','','Test','','Read from memory');
    raise exception 'Conflicting submission was accepted';
  exception when sqlstate 'PYA02' then null;
  end;
  perform public.save_study_note('test-save-b',submission,null,'notebook','Test','','Test','','');
  if (select count(*) from public.notes where request_id = submission) <> 2 then
    raise exception 'Retry keys were not visitor-scoped';
  end if;
end;
$$;
rollback;
