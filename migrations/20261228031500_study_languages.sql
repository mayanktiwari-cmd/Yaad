-- Expand the existing check in place so earlier library items remain valid.
alter table public.materials drop constraint materials_language_check,
  add constraint materials_language_check check (language in (
    'en-IN','hi-IN','bn-IN','gu-IN','kn-IN','ml-IN','mr-IN','od-IN','pa-IN','ta-IN','te-IN',
    'as-IN','brx-IN','doi-IN','ks-IN','kok-IN','mai-IN','mni-IN','ne-IN','sa-IN','sat-IN','sd-IN','ur-IN'
  ));

-- A translated reply stays with its original and inherits the same ownership.
alter table public.messages add column reply_locale jsonb
  check (reply_locale is null or (role = 'assistant' and jsonb_typeof(reply_locale) = 'object'));
