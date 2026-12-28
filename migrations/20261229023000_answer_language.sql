-- NULL keeps existing profiles on "Match my question". The page language is independent.
alter table public.study_profiles add column answer_language text
  check (answer_language in (
    'en-IN','hi-IN','bn-IN','gu-IN','kn-IN','ml-IN','mr-IN','od-IN','pa-IN','ta-IN','te-IN',
    'as-IN','brx-IN','doi-IN','ks-IN','kok-IN','mai-IN','mni-IN','ne-IN','sa-IN','sat-IN','sd-IN','ur-IN'
  ));
