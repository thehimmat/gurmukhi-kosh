-- 114: a corrected bundle replaces what its earlier version loaded.
--
-- kg_load_bundle (106, 112) only adds: loading a bundle again writes nothing new, so when kg-extract
-- rebuilds a bundle the old rows stay beside the new ones. That mattered on 2026-12-26. kg-extract
-- matched names with a key that dropped every Gurmukhi vowel sign (ਚੰਦੂ and ਸ੍ਰੀ ਚੰਦ, ਮਾਨ ਸਿੰਘ and
-- ਮਨੀ ਸਿੰਘ, ਰਾਮਾ and ਰਾਮੋ, ਕਾਲੂ and ਕੌਲਾਂ all keyed alike), so 735 links in 159 bundles pointed at the
-- wrong concept (Kaulan's 49 on Guru Nanak's father Kalu). kg-extract #14 fixed the matching and
-- rebuilt every bundle; reloading them with kg_load_bundle would have added the right links and
-- kept the wrong ones.
--
-- * kg_bundle_loads: each bundle loaded (run and source) and the sha256 of its file.
-- * kg_replace_bundle(header, claims, sha256): skips a bundle whose hash it has already loaded.
--   Otherwise it takes out the rows that run loaded from that source which the curator has not
--   reviewed (review_status 'unreviewed'), drops unions left empty, loads the bundle with
--   kg_load_bundle, then drops unreviewed draft concepts, of any run, that nothing cites any more
--   (their own labels, event and place rows aside). Approved, rejected and needs_work rows stay
--   whatever the bundle now says, and are counted in kept_reviewed.
--
-- A bundle is marked loaded only once every passage it cites is in the graph. A later migration that
-- changes what kg_load_bundle can store should empty kg_bundle_loads, so every bundle is tried again.
--
-- The loader (pipeline/graph/bundles.ts) now calls this for every bundle. The first load after 114
-- has no hashes, so it replaces every bundle once: that is what clears the wrong links.

create table if not exists kg_bundle_loads (
  run_id     text not null references kg_extraction_runs (run_id) on delete cascade,
  source_id  text not null references kg_sources (source_id) on delete cascade,
  sha256     text not null,
  loaded_at  timestamptz not null default now(),
  primary key (run_id, source_id)
);
alter table kg_bundle_loads enable row level security;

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
revoke all on table kg_bundle_loads from anon, authenticated;

notify pgrst, 'reload schema';
