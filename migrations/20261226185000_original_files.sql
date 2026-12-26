-- Only the server can attach an original. Earlier readings remain text-only.
alter table public.materials add column original_mime text
  check (original_mime in ('application/pdf','image/jpeg','image/png'));
