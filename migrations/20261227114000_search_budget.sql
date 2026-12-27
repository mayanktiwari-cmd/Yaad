-- Aggregate reservations only. No owner, query, search result or API key is stored.
create table public.search_budget (
  month_key date primary key,
  reserved integer not null check (reserved between 1 and 1000)
);
alter table public.search_budget enable row level security;
revoke all on public.search_budget from public, anon, authenticated;
grant select, insert, update on public.search_budget to service_role;

create function public.reserve_search() returns boolean
language plpgsql volatile security invoker set search_path = '' as $$
begin
  insert into public.search_budget(month_key,reserved)
    values (date_trunc('month', current_timestamp at time zone 'UTC')::date,1)
  on conflict (month_key) do update set reserved=search_budget.reserved+1
    where search_budget.reserved < 1000;
  return found;
end;
$$;
revoke all on function public.reserve_search() from public, anon, authenticated;
grant execute on function public.reserve_search() to service_role;
