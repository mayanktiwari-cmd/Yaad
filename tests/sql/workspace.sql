-- Run on a disposable migrated database.
begin;
do $$
declare
  page uuid;
begin
  if has_function_privilege('anon','public.search_workspace(text,text)','execute')
    or has_function_privilege('authenticated','public.note_folders(text)','execute') then
    raise exception 'Direct workspace access';
  end if;
  insert into public.materials(visitor_id,title,extracted_text)
    values ('sample-owner','Birds','Nest_99%') returning id into page;
  insert into public.messages(visitor_id,material_id,role,content)
    values ('sample-owner',page,'user','Which Nest_99%?');
  insert into public.notes(visitor_id,kind,title,body,folder)
    values ('sample-owner','sticky','Clip','Nest_99%','Birds');
  if jsonb_array_length(public.search_workspace('sample-owner','nest_99%')) <> 3
    or public.search_workspace('sample-owner','nest_9%') <> '[]'
    or public.search_workspace('other-owner','nest_99%') <> '[]'
    or public.note_folders('other-owner') <> '[]'
    or public.study_plan('other-owner')->'next' <> 'null' then
    raise exception 'Search, folders or plan failed isolation';
  end if;
end $$;
rollback;
