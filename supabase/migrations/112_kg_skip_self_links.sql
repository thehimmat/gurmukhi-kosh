-- 112: a claim that links a name to itself is skipped, not fatal.
--
-- "People from Mau" was drafted as based at(Mau, Mau). kg_relations refuses a row from a concept to
-- itself, and a bundle loads whole or not at all, so that one claim turned away everything drafted
-- from its recording and failed the Graph refresh and Load extracted claims workflows on every run.
--
-- kg_load_bundle now lists such a claim under "skipped" with the reason, like others it can't place,
-- and loads the rest. The check is on the concepts the names resolve to, so it also covers two slugs
-- since merged into one, and it covers kin and event order as well as associations. The function is
-- otherwise as 108 left it.

create or replace function kg_load_bundle(p_header jsonb, p_claims jsonb) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  run text := p_header ->> 'run_id';
  src text := p_header ->> 'source_id';
  cl jsonb;
  kind text;
  rel text;
  pid text;
  flags text[] := '{}';
  notes text;
  subj bigint;
  obj bigint;
  ctx bigint;
  otype text;
  u bigint;
  ukey text;
  a text;
  b text;
  code text;
  role text;
  n bigint;
  written jsonb := '{}';
  skipped jsonb := '[]';
  nar jsonb;

  -- count a write into "written"
  -- (plpgsql has no closures; the pattern below is repeated after each insert)
begin
  if run is null or run !~ '^[a-z0-9][a-z0-9_-]*$' then
    raise exception 'bundle header needs a run_id' using errcode = '22023';
  end if;
  if not exists (select 1 from kg_sources where source_id = src) then
    raise exception 'source % is not loaded; run the graph refresh for its passages first', src using errcode = '23503';
  end if;

  insert into kg_extraction_runs (run_id, corpus, extractor, model, status, loaded_at)
  values (run, src, coalesce(p_header ->> 'extractor', 'kg-extract'), p_header ->> 'model', 'loaded', now())
  on conflict (run_id) do update set status = 'loaded', loaded_at = coalesce(kg_extraction_runs.loaded_at, now());

  -- where the recording sits in the Suraj Prakash, for each of its original passages
  for nar in select * from jsonb_array_elements(coalesce(p_header -> 'narrative', '[]')) loop
    insert into kg_passage_narratives (passage_id, work, section, anshu, provenance)
    select p.passage_id, coalesce(nar ->> 'work', 'suraj_prakash'), nar ->> 'section', (nar ->> 'anshu')::int, 'rule_derived'
      from kg_passages p where p.source_id = src and p.tier <> 'translation'
    on conflict do nothing;
    get diagnostics n = row_count;
    written := jsonb_set(written, '{kg_passage_narratives}', to_jsonb(coalesce((written ->> 'kg_passage_narratives')::int, 0) + n));
  end loop;

  for cl in select * from jsonb_array_elements(p_claims) loop
    kind := cl ->> 'kind';
    rel := lower(btrim(coalesce(cl ->> 'relation', '')));
    pid := cl ->> 'passage_id';
    flags := coalesce(array(select jsonb_array_elements_text(coalesce(cl -> 'flags', '[]'))), '{}');
    notes := nullif(cl ->> 'notes', '');
    n := 0;

    if not exists (select 1 from kg_passages where passage_id = pid and source_id = src) then
      skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', format('passage %s is not in %s', pid, src));
      continue;
    end if;

    if kind = 'assumed_name' then
      obj := kg_bundle_concept(cl -> 'object_ref', run);
      ctx := kg_bundle_concept(cl -> 'context_ref', run);
      if ctx is not null and (select type from kg_concepts where id = ctx) <> 'event' then ctx := null; end if;
      insert into kg_label_claims (concept_id, label, kind, context_event, source_id, passage_id, notes, provenance, run_id, flags)
      values (obj, coalesce(nullif(cl -> 'subject_ref' ->> 'label', ''), cl -> 'subject_ref' ->> 'english'),
              case when rel = 'renamed' then 'alt' else 'assumed' end, ctx,
              src, pid, notes, 'ai_draft', run, flags)
      on conflict do nothing;
      get diagnostics n = row_count;
      written := jsonb_set(written, '{kg_label_claims}', to_jsonb(coalesce((written ->> 'kg_label_claims')::int, 0) + n));
      continue;
    end if;

    subj := kg_bundle_concept(cl -> 'subject_ref', run);
    obj := kg_bundle_concept(cl -> 'object_ref', run);
    otype := (select type from kg_concepts where id = obj);

    if subj = obj then
      skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason',
        format('"%s" links %s to itself', coalesce(nullif(rel, ''), kind), (select slug from kg_concepts where id = subj)));
      continue;
    end if;

    -- the transcript's own spelling of the subject, when it differs from the concept's
    if coalesce(cl ->> 'written', '') <> '' and cl ->> 'written' is distinct from (select label from kg_concepts where id = subj) then
      insert into kg_label_claims (concept_id, label, kind, source_id, passage_id, provenance, run_id, flags)
      values (subj, cl ->> 'written', 'alt', src, pid, 'ai_draft', run, flags) on conflict do nothing;
      get diagnostics n = row_count;
      written := jsonb_set(written, '{kg_label_claims}', to_jsonb(coalesce((written ->> 'kg_label_claims')::int, 0) + n));
    end if;

    if kind in ('person', 'group', 'place', 'animal', 'title') then
      insert into kg_mentions (passage_id, concept_id, tagger, provenance, run_id, flags)
      values (pid, subj, 'model', 'ai_draft', run, flags) on conflict do nothing;
      get diagnostics n = row_count;
      written := jsonb_set(written, '{kg_mentions}', to_jsonb(coalesce((written ->> 'kg_mentions')::int, 0) + n));

    elsif kind = 'kin' then
      u := null;
      if (select type from kg_concepts where id = subj) is distinct from 'person' or otype is distinct from 'person' then
        skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', 'kin needs two people');
        continue;
      end if;
      if rel in ('mother of', 'father of', 'parent of') then
        ukey := 'parents-of-' || (cl -> 'object_ref' ->> 'slug');
        insert into kg_unions (key) values (ukey) on conflict (key) do nothing;
        select kg_union_live(id) into u from kg_unions where key = ukey;
        insert into kg_union_members (union_id, person_id, source_id, passage_id, notes, provenance, run_id, flags)
        values (u, subj, src, pid, notes, 'ai_draft', run, flags) on conflict do nothing;
        get diagnostics n = row_count;
        written := jsonb_set(written, '{kg_union_members}', to_jsonb(coalesce((written ->> 'kg_union_members')::int, 0) + n));
        insert into kg_union_children (union_id, child_id, source_id, passage_id, provenance, run_id, flags)
        values (u, obj, src, pid, 'ai_draft', run, flags) on conflict do nothing;
        get diagnostics n = row_count;
        written := jsonb_set(written, '{kg_union_children}', to_jsonb(coalesce((written ->> 'kg_union_children')::int, 0) + n));
      elsif rel in ('son of', 'daughter of', 'child of') then
        ukey := 'parents-of-' || (cl -> 'subject_ref' ->> 'slug');
        insert into kg_unions (key) values (ukey) on conflict (key) do nothing;
        select kg_union_live(id) into u from kg_unions where key = ukey;
        insert into kg_union_members (union_id, person_id, source_id, passage_id, notes, provenance, run_id, flags)
        values (u, obj, src, pid, notes, 'ai_draft', run, flags) on conflict do nothing;
        get diagnostics n = row_count;
        written := jsonb_set(written, '{kg_union_members}', to_jsonb(coalesce((written ->> 'kg_union_members')::int, 0) + n));
        insert into kg_union_children (union_id, child_id, source_id, passage_id, provenance, run_id, flags)
        values (u, subj, src, pid, 'ai_draft', run, flags) on conflict do nothing;
        get diagnostics n = row_count;
        written := jsonb_set(written, '{kg_union_children}', to_jsonb(coalesce((written ->> 'kg_union_children')::int, 0) + n));
      elsif rel in ('wife of', 'husband of', 'spouse of', 'married to') then
        a := least(cl -> 'subject_ref' ->> 'slug', cl -> 'object_ref' ->> 'slug');
        b := greatest(cl -> 'subject_ref' ->> 'slug', cl -> 'object_ref' ->> 'slug');
        ukey := 'union-' || a || '-' || b;
        insert into kg_unions (key) values (ukey) on conflict (key) do nothing;
        select kg_union_live(id) into u from kg_unions where key = ukey;
        insert into kg_union_members (union_id, person_id, source_id, passage_id, notes, provenance, run_id, flags)
        values (u, subj, src, pid, notes, 'ai_draft', run, flags), (u, obj, src, pid, notes, 'ai_draft', run, flags)
        on conflict do nothing;
        get diagnostics n = row_count;
        written := jsonb_set(written, '{kg_union_members}', to_jsonb(coalesce((written ->> 'kg_union_members')::int, 0) + n));
      elsif rel in ('brother of', 'sister of', 'sibling of') then
        a := least(cl -> 'subject_ref' ->> 'slug', cl -> 'object_ref' ->> 'slug');
        b := greatest(cl -> 'subject_ref' ->> 'slug', cl -> 'object_ref' ->> 'slug');
        ukey := 'siblings-' || a || '-' || b;
        insert into kg_unions (key, is_placeholder) values (ukey, true) on conflict (key) do nothing;
        select kg_union_live(id) into u from kg_unions where key = ukey;
        insert into kg_union_children (union_id, child_id, source_id, passage_id, notes, provenance, run_id, flags)
        values (u, subj, src, pid, notes, 'ai_draft', run, flags), (u, obj, src, pid, notes, 'ai_draft', run, flags)
        on conflict do nothing;
        get diagnostics n = row_count;
        written := jsonb_set(written, '{kg_union_children}', to_jsonb(coalesce((written ->> 'kg_union_children')::int, 0) + n));
      else
        skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', format('kin "%s" is not a kin relation the graph knows', rel));
      end if;
      -- fold the claim's union into one that already has these people (the seed's, usually)
      if u is not null then
        perform kg_fold_union(u);
      end if;

    elsif kind = 'association' then
      code := kg_bundle_relation_type(rel);
      if code is null then
        skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', format('no relation type for "%s"', rel));
        continue;
      end if;
      insert into kg_relations (from_concept, to_concept, type, source_id, passage_id, notes, provenance, run_id, flags)
      values (subj, obj, code, src, pid, notes, 'ai_draft', run, flags) on conflict do nothing;
      get diagnostics n = row_count;
      written := jsonb_set(written, '{kg_relations}', to_jsonb(coalesce((written ->> 'kg_relations')::int, 0) + n));

    elsif kind in ('event', 'event_order', 'date') and (select type from kg_concepts where id = subj) is distinct from 'event' then
      skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', format('%s needs an event as its subject', kind));
      continue;

    elsif kind = 'event_order' and otype is distinct from 'event' then
      skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', 'event order needs two events');
      continue;

    elsif kind = 'event' then
      if rel in ('at', 'from', 'to', 'via') then
        if otype is distinct from 'place' then
          skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', format('"%s" needs a place, not a %s', rel, coalesce(otype, 'missing concept')));
          continue;
        end if;
        insert into kg_event_places (event_id, place_id, role, source_id, passage_id, notes, provenance, run_id, flags)
        values (subj, obj, rel, src, pid, notes, 'ai_draft', run, flags) on conflict do nothing;
        get diagnostics n = row_count;
        written := jsonb_set(written, '{kg_event_places}', to_jsonb(coalesce((written ->> 'kg_event_places')::int, 0) + n));
      else
        if otype is null or otype not in ('person', 'animal', 'group') then
          skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', format('event role "%s" needs a person, animal or group, not a %s', rel, coalesce(otype, 'missing concept')));
          continue;
        end if;
        role := btrim(regexp_replace(rel, '[^a-z]+', '_', 'g'), '_');
        if role = '' then role := 'subject'; end if;
        insert into kg_event_participants (event_id, person_id, role, source_id, passage_id, notes, provenance, run_id, flags)
        values (subj, obj, role, src, pid, notes, 'ai_draft', run, flags) on conflict do nothing;
        get diagnostics n = row_count;
        written := jsonb_set(written, '{kg_event_participants}', to_jsonb(coalesce((written ->> 'kg_event_participants')::int, 0) + n));
      end if;

    elsif kind = 'event_order' then
      insert into kg_event_order (earlier_event, later_event, source_id, passage_id, notes, provenance, run_id, flags)
      values (subj, obj, src, pid, notes, 'ai_draft', run, flags) on conflict do nothing;
      get diagnostics n = row_count;
      written := jsonb_set(written, '{kg_event_order}', to_jsonb(coalesce((written ->> 'kg_event_order')::int, 0) + n));

    elsif kind = 'date' then
      if rel not in ('when', 'start', 'end') then
        skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', format('"%s" dates (ages) are not stored yet', rel));
        continue;
      end if;
      if jsonb_typeof(cl -> 'date' -> 'samvat') is distinct from 'number' then
        skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', 'a date with no stated Samvat year');
        continue;
      end if;
      insert into kg_dates (concept_id, point, samvat, source_id, passage_id, notes, provenance, run_id, flags)
      values (subj, rel, (cl -> 'date' ->> 'samvat')::int, src, pid, coalesce(cl -> 'date' ->> 'as_written', notes),
              'ai_draft', run, flags) on conflict do nothing;
      get diagnostics n = row_count;
      written := jsonb_set(written, '{kg_dates}', to_jsonb(coalesce((written ->> 'kg_dates')::int, 0) + n));

    else
      skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', format('unknown kind %s', kind));
    end if;
  end loop;

  return jsonb_build_object('written', written, 'skipped', skipped);
end;
$$;

revoke execute on function kg_load_bundle(jsonb, jsonb) from public, anon, authenticated;
grant execute on function kg_load_bundle(jsonb, jsonb) to service_role;

notify pgrst, 'reload schema';
