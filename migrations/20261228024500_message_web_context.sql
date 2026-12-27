-- Keep the short supporting quotes and their source links with the chat
-- turn. They follow the existing owner checks and message deletion path.
alter table public.messages add column web_context jsonb
  check (web_context is null or (role = 'assistant' and jsonb_typeof(web_context) = 'object'));
