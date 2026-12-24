-- 108: kin claims join the family the graph already has; places whose identity is uncertain.
--
-- An extracted kin claim made a union of its own: "Ani Rai, son of Guru Hargobind" became
-- parents-of-ani-rai beside the seed's union of Guru Hargobind and Mata Nanaki, and the family tree
-- drew both. Now, after writing a kin claim, kg_load_bundle folds its union into an existing one
-- that already has all its members and children (kg_fold_union, using 101's kg_merge_union, so the
-- claim keeps its source and passage and the old union stays as merged_into). A claim that adds a
-- person no union has yet keeps its own union, so a real disagreement stays visible.
--
-- * kg_union_live(id): the union a merged one now lives in.
-- * kg_fold_union(id): folds a union into the earliest live union holding all its members and
--   children (a real union before a placeholder); returns the union it ends up in.
-- * kg_places.precision gains 'uncertain': we are not sure which of several places this is; the
--   map shows these with a "?".
-- * Data: clears six places' first-draft coordinates (refilled from the cross-checked list), and merges three people the extraction gave a second slug (gurditta, viro, mata-marwahi
--   into the seed's baba-gurditta, bibi-viro, mata-marvahi), then folds every union it can.

create or replace function kg_union_live(p_id bigint) returns bigint
language plpgsql stable
set search_path = public
as $$
declare
  cur bigint := p_id;
  nxt bigint;
  hops int := 0;
begin
  loop
    select merged_into into nxt from kg_unions where id = cur;
    exit when nxt is null;
    cur := nxt;
    hops := hops + 1;
    if hops > 50 then
      raise exception 'union % merges in a loop', p_id;
    end if;
  end loop;
  return cur;
end;
$$;

create or replace function kg_fold_union(p_id bigint) returns bigint
language plpgsql
set search_path = public
as $$
declare
  u bigint := kg_union_live(p_id);
  target bigint;
begin
  if not exists (select 1 from kg_union_members where union_id = u)
     and not exists (select 1 from kg_union_children where union_id = u) then
    return u;
  end if;
  select v.id into target
    from kg_unions v
   where v.id <> u and v.merged_into is null
     and not exists (select 1 from kg_union_members m where m.union_id = u
                       and not exists (select 1 from kg_union_members x where x.union_id = v.id and x.person_id = m.person_id))
     and not exists (select 1 from kg_union_children c where c.union_id = u
                       and not exists (select 1 from kg_union_children x where x.union_id = v.id and x.child_id = c.child_id))
     -- the target must say at least as much: a member-only union doesn't absorb one with children
     and (exists (select 1 from kg_union_members x where x.union_id = v.id)
          or not exists (select 1 from kg_union_members m where m.union_id = u))
   order by v.is_placeholder, v.id
   limit 1;
  if target is null then
    return u;
  end if;
  perform kg_merge_union(u, target);
  return target;
end;
$$;

alter table kg_places drop constraint if exists kg_places_precision_check;
alter table kg_places add constraint kg_places_precision_check
  check (precision in ('exact', 'settlement', 'region', 'approximate', 'uncertain'));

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

-- ── Data ──────────────────────────────────────────────────────────────────────────────────────
do $$
declare
  r record;
begin
  if exists (select 1 from kg_concepts where slug = 'baba-gurditta') then
    perform kg_merge_concept('gurditta', 'baba-gurditta', 'Same person as the seed; extraction');
  end if;
  if exists (select 1 from kg_concepts where slug = 'bibi-viro') then
    perform kg_merge_concept('viro', 'bibi-viro', 'Same person as the seed; extraction');
  end if;
  if exists (select 1 from kg_concepts where slug = 'mata-marvahi') then
    perform kg_merge_concept('mata-marwahi', 'mata-marvahi', 'Same person as the seed; extraction');
  end if;
  -- newest first, so a union made by a later claim folds into an earlier one
  for r in select id from kg_unions where merged_into is null order by id desc loop
    perform kg_fold_union(r.id);
  end loop;
end;
$$;

-- Coordinates drafted on 2026-12-24 before the places were cross-checked: cleared so the
-- checked values in pipeline/graph/places.json fill them on the next load. Seed places and
-- anything a curator has touched are left alone.
delete from kg_places p using kg_concepts c
 where c.id = p.concept_id and p.provenance = 'ai_draft' and p.review_status = 'unreviewed'
   and c.slug in ('gurusar', 'sirhali', 'rohila', 'chittor', 'doaba', 'gujjarwal');

-- ── Access: curator only ──────────────────────────────────────────────────────────────────────
revoke execute on function kg_union_live(bigint), kg_fold_union(bigint), kg_load_bundle(jsonb, jsonb)
  from public, anon, authenticated;
grant execute on function kg_load_bundle(jsonb, jsonb) to service_role;

notify pgrst, 'reload schema';
