-- A valid non-partial B-tree must cover each FK in its leading key columns.
do $$
declare missing text;
begin
  select string_agg(c.conname, ', ' order by c.conname) into missing
  from pg_constraint c
  where c.connamespace='public'::regnamespace and c.contype='f'
    and not exists (
      select from pg_index i join pg_class idx on idx.oid=i.indexrelid
      join pg_am am on am.oid=idx.relam
      where i.indrelid=c.conrelid and i.indisvalid and i.indisready
        and i.indpred is null and am.amname='btree'
        and i.indnkeyatts >= cardinality(c.conkey)
        and i.indkey[0:cardinality(c.conkey)-1] @> c.conkey
    );
  if missing is not null then raise exception 'Unindexed foreign keys: %', missing; end if;
end $$;
