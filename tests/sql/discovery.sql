-- Run on an isolated migrated database.
begin;
do $$
declare
  owner_id text := 'discovery-test';
  a uuid;
  b uuid;
  foreign_page uuid;
  inserted boolean;
  results jsonb;
begin
  if has_function_privilege('anon','public.connection_candidates(text,uuid)','execute')
    or has_function_privilege('authenticated','public.reading_links(text,uuid)','execute')
    or has_function_privilege('authenticated','public.save_connection(text,uuid,uuid,text,text,real,text)','execute')
  then raise exception 'Client access to discovery'; end if;
  insert into public.materials(visitor_id,title,extracted_text)
    values(owner_id,'Stars','Stars fuse helium.') returning id into a;
  insert into public.materials(visitor_id,title,extracted_text)
    values(owner_id,'Carbon','Fusion creates carbon.') returning id into b;
  insert into public.materials(visitor_id,title,extracted_text)
    values('foreign-owner','Private','Private content') returning id into foreign_page;
  if (select count(*) from public.connection_candidates(owner_id,b)) <> 1
    or not exists(select from public.connection_candidates(owner_id,b) where id=a)
    or exists(select from public.connection_candidates(owner_id,foreign_page))
    or public.save_connection(owner_id,b,foreign_page,'Fusion creates carbon.','Private content',0.9,'x')
    or public.save_connection(owner_id,b,a,'Unverified','Stars fuse helium.',0.9,'x')
  then raise exception 'Owner or evidence check failed'; end if;
  inserted := public.save_connection(owner_id,b,a,'Fusion creates carbon.','Stars fuse helium.',0.9,'Fusion');
  results := public.reading_links(owner_id,b);
  if not inserted or jsonb_array_length(results) <> 1 or results#>>'{0,targetTitle}' <> 'Stars'
    or public.save_connection(owner_id,b,a,'Fusion creates carbon.','Stars fuse helium.',0.9,'Duplicate')
    or public.reading_links('foreign-owner',b) <> '[]'
    or jsonb_array_length(public.study_plan(owner_id)->'links') <> 1
  then raise exception 'Saved links or deduplication failed'; end if;
  update public.links set feedback='not_related' where visitor_id=owner_id;
  if public.study_plan(owner_id)->'links' <> '[]' then raise exception 'Dismissal ignored'; end if;
  delete from public.materials where visitor_id=owner_id and id=a;
  if public.reading_links(owner_id,b) <> '[]' then raise exception 'Orphaned link'; end if;
end $$;
rollback;
