-- 116: a bundle citing a passage that isn't loaded yet is tried again.
--
-- kg_replace_bundle (114) skips a bundle whose file hasn't changed since it was loaded. A claim whose
-- passage isn't in the graph is skipped too, so a bundle loaded before its passages was marked done
-- and that claim never loaded. Now a bundle is marked loaded only once every passage it cites is in
-- the graph. The function is otherwise as 114 left it.
--
-- No data changes: the one load since 114 (run 51888876144) skipped no claim for a missing passage. A
-- later migration that changes what kg_load_bundle can store should empty kg_bundle_loads, or
-- unchanged bundles won't pick the change up.

create or replace function kg_replace_bundle(p_header jsonb, p_claims jsonb, p_sha256 text) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  run text := p_header ->> 'run_id';
  src text := p_header ->> 'source_id';
  t text;
  n bigint;
  kept bigint := 0;
  removed jsonb := '{}';
  loaded jsonb;
  dropped bigint;
  fk record;
  cites text := '';
begin
  if run is null or src is null then
    raise exception 'bundle header needs run_id and source_id' using errcode = '22023';
  end if;
  if exists (select 1 from kg_bundle_loads where run_id = run and source_id = src and sha256 = p_sha256) then
    return jsonb_build_object('unchanged', true);
  end if;

  -- 1. The run's unreviewed rows from this source go; reviewed ones are counted and kept.
  foreach t in array array['kg_relations', 'kg_mentions', 'kg_claims', 'kg_label_claims', 'kg_union_members',
                           'kg_union_children', 'kg_event_participants', 'kg_event_places', 'kg_event_order',
                           'kg_dates'] loop
    execute format('delete from %I where run_id = $1 and passage_id like $2 and review_status = ''unreviewed''', t)
      using run, src || '#%';
    get diagnostics n = row_count;
    if n > 0 then removed := removed || jsonb_build_object(t, n); end if;
    execute format('select count(*) from %I where run_id = $1 and passage_id like $2', t) into n using run, src || '#%';
    kept := kept + n;
  end loop;
  delete from kg_unions u
   where not exists (select 1 from kg_union_members m where m.union_id = u.id)
     and not exists (select 1 from kg_union_children c where c.union_id = u.id)
     and not exists (select 1 from kg_dates d where d.union_id = u.id)
     and not exists (select 1 from kg_unions v where v.merged_into = u.id);

  -- 2. Load the bundle as it is now.
  loaded := kg_load_bundle(p_header, p_claims);

  -- 3. Unreviewed draft concepts (of this run or an earlier one) that nothing cites any more go: a
  --    rebuilt bundle can free a draft another run made. A concept's own labels,
  --    event and place rows go with it by cascade.
  for fk in select cl.relname as tbl, a.attname as col
              from pg_constraint c
              join pg_class cl on cl.oid = c.conrelid
              join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
             where c.contype = 'f' and c.confrelid = 'kg_concepts'::regclass and cardinality(c.conkey) = 1
               and not (cl.relname in ('kg_concept_labels', 'kg_events') or (cl.relname = 'kg_places' and a.attname = 'concept_id')) loop
    cites := cites || format(' and not exists (select 1 from %I x where x.%I = k.id)', fk.tbl, fk.col);
  end loop;
  execute 'delete from kg_concepts k where k.run_id is not null and k.provenance = ''ai_draft''
                                   and k.review_status = ''unreviewed''' || cites;
  get diagnostics dropped = row_count;
  if dropped > 0 then removed := removed || jsonb_build_object('kg_concepts', dropped); end if;

  -- A bundle citing a passage that isn't loaded yet had that claim skipped, so it isn't marked done: the
  -- next load tries it again.
  if exists (select 1 from jsonb_array_elements(p_claims) c
              where not exists (select 1 from kg_passages p where p.passage_id = c ->> 'passage_id' and p.source_id = src)) then
    delete from kg_bundle_loads where run_id = run and source_id = src;
  else
    insert into kg_bundle_loads (run_id, source_id, sha256) values (run, src, p_sha256)
    on conflict (run_id, source_id) do update set sha256 = excluded.sha256, loaded_at = now();
  end if;

  return loaded || jsonb_build_object('removed', removed, 'kept_reviewed', kept);
end;
$$;

revoke execute on function kg_replace_bundle(jsonb, jsonb, text) from public, anon, authenticated;
grant execute on function kg_replace_bundle(jsonb, jsonb, text) to service_role;

notify pgrst, 'reload schema';
