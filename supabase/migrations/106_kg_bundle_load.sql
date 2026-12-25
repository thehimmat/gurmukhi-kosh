-- 106: loading a kg-extract bundle as one extraction run (design: "Theme Knowledge Graph: Design
-- Plan", "Extraction pilot: Suraj Podcast"; bundles from https://github.com/thehimmat/kg-extract).
--
--   kg_event_places.role   at, from, to or via: where an event happened, or a journey's ends.
--   in_charge_of           a relation type for posts and offices (Sondhe Khan, in charge of the
--                          Lahore fort's stables).
--   kg_load_bundle(h, c)   writes one bundle in one transaction: h is its header line, c its claims.
--                          Each claim names its passage, and its names arrive resolved to slugs
--                          (subject_ref, object_ref, context_ref: slug, type, label, english,
--                          event_type). A known slug is reused; an unknown one becomes a draft
--                          concept of the run. Every row is ai_draft / unreviewed, attributed to the
--                          bundle's source and the claim's passage, and carries the run's id and the
--                          claim's flags, so kg_rollback_run can take the run back out.
--
--                          person, group, place, animal, title    a mention of the concept
--                          kin            parents-of-<child> and union-<a>-<b> unions, siblings
--                                         through a placeholder union, as 101 does
--                          association    kg_relations, mapped from the wording to a relation type
--                          event          participants (role from the wording) and places (at,
--                                         from, to, via)
--                          event_order    kg_event_order
--                          assumed_name   kg_label_claims, kind assumed, with its event
--                          date           kg_dates (a stated Samvat year), as written in notes
--
--                          A claim it cannot place (a relation with no type, an age, a place that
--                          isn't a place) is skipped and returned with the reason; the rest load.
--                          A transcript's own spelling of a name (written) becomes an alt name
--                          claim. Loading the same bundle again writes nothing new.
--
-- Also: kg_rollback_run treats kg_concept_labels like kg_events and kg_places, as part of the
-- concept, so the English labels this loader gives a draft go with it.

alter table kg_event_places add column if not exists role text not null default 'at';
alter table kg_event_places drop constraint if exists kg_event_places_role_check;
alter table kg_event_places add constraint kg_event_places_role_check check (role in ('at', 'from', 'to', 'via'));
do $$
declare
  c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'kg_event_places'::regclass and contype = 'u'
              and pg_get_constraintdef(oid) not like '%role%' loop
    execute format('alter table kg_event_places drop constraint %I', c.conname);
  end loop;
end;
$$;
alter table kg_event_places drop constraint if exists kg_event_places_unique_claim;
alter table kg_event_places add constraint kg_event_places_unique_claim
  unique nulls not distinct (event_id, place_id, role, source_id, passage_id);

insert into kg_relation_types (code, label, inverse_label, category, is_symmetric, notes) values
  ('in_charge_of', 'is in charge of', 'is in the charge of', 'association', false, 'A post or office: who runs what.')
on conflict (code) do nothing;

-- ── Helpers ───────────────────────────────────────────────────────────────────────────────────
-- The concept a ref names: the one with its slug, or a new draft of the run.
create or replace function kg_bundle_concept(p_ref jsonb, p_run text) returns bigint
language plpgsql
set search_path = public
as $$
declare
  cid bigint;
  ev text;
begin
  if p_ref is null or coalesce(p_ref ->> 'slug', '') = '' then
    return null;
  end if;
  select id into cid from kg_concepts where slug = p_ref ->> 'slug';
  if cid is not null then
    return cid;
  end if;
  insert into kg_concepts (slug, type, label, provenance, review_status, run_id)
  values (p_ref ->> 'slug', p_ref ->> 'type', coalesce(nullif(p_ref ->> 'label', ''), p_ref ->> 'english'),
          'ai_draft', 'unreviewed', p_run)
  returning id into cid;
  if p_ref ->> 'english' is not null and p_ref ->> 'english' is distinct from p_ref ->> 'label' then
    insert into kg_concept_labels (concept_id, label, variety, kind)
    values (cid, p_ref ->> 'english', 'english', 'alt') on conflict do nothing;
  end if;
  if p_ref ->> 'type' = 'event' then
    ev := coalesce(p_ref ->> 'event_type', 'other');
    if ev not in ('birth', 'death', 'marriage', 'guruship', 'battle', 'founding', 'imprisonment', 'journey', 'stay',
                  'meeting', 'composition', 'other') then
      ev := 'other';
    end if;
    insert into kg_events (concept_id, event_type, provenance) values (cid, ev, 'ai_draft') on conflict do nothing;
  end if;
  return cid;
end;
$$;

-- The relation type for an association's wording, or null.
create or replace function kg_bundle_relation_type(p_words text) returns text
language plpgsql stable
set search_path = public
as $$
declare
  w text := lower(btrim(regexp_replace(coalesce(p_words, ''), '\s+', ' ', 'g')));
  code text;
begin
  code := case
    when w in ('served', 'serves', 'servant of') then 'served'
    when w in ('sikh of', 'disciple of', 'follower of') then 'sikh_of'
    when w in ('companion of', 'stayed with', 'friend of') then 'companion_of'
    when w in ('met', 'meets', 'visited') then 'met'
    when w in ('fought alongside', 'fought with', 'fought beside') then 'fought_with'
    when w in ('teacher of', 'taught', 'guru of') then 'teacher_of'
    when w in ('leads', 'led', 'leader of', 'congregation leader of', 'head of') then 'leads'
    when w in ('member of', 'belongs to', 'part of the') then 'member_of'
    when w in ('based at', 'lives at', 'lived at', 'lives in', 'lived in', 'resident of') then 'based_at'
    when w in ('owned by', 'belongs to the') then 'owned_by'
    when w in ('in charge of', 'officer of', 'general of', 'darogha of', 'darogā of', 'commander of') then 'in_charge_of'
  end;
  if code is null then
    select t.code into code from kg_relation_types t
     where t.category = 'association' and t.code = regexp_replace(w, '[^a-z]+', '_', 'g');
  end if;
  return code;
end;
$$;

-- ── The loader ────────────────────────────────────────────────────────────────────────────────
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
      values (obj, coalesce(nullif(cl -> 'subject_ref' ->> 'label', ''), cl -> 'subject_ref' ->> 'english'), 'assumed', ctx,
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
      if (select type from kg_concepts where id = subj) is distinct from 'person' or otype is distinct from 'person' then
        skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', 'kin needs two people');
        continue;
      end if;
      if rel in ('mother of', 'father of', 'parent of') then
        ukey := 'parents-of-' || (cl -> 'object_ref' ->> 'slug');
        insert into kg_unions (key) values (ukey) on conflict (key) do nothing;
        select id into u from kg_unions where key = ukey;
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
        select id into u from kg_unions where key = ukey;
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
        select id into u from kg_unions where key = ukey;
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
        select id into u from kg_unions where key = ukey;
        insert into kg_union_children (union_id, child_id, source_id, passage_id, notes, provenance, run_id, flags)
        values (u, subj, src, pid, notes, 'ai_draft', run, flags), (u, obj, src, pid, notes, 'ai_draft', run, flags)
        on conflict do nothing;
        get diagnostics n = row_count;
        written := jsonb_set(written, '{kg_union_children}', to_jsonb(coalesce((written ->> 'kg_union_children')::int, 0) + n));
      else
        skipped := skipped || jsonb_build_object('claim_id', cl ->> 'claim_id', 'reason', format('kin "%s" is not a kin relation the graph knows', rel));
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

-- ── Rollback: a draft's labels go with it ─────────────────────────────────────────────────────
-- As 105, with kg_concept_labels counted as part of the concept.
create or replace function kg_rollback_run(p_run text) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  t record;
  n bigint;
  removed jsonb := '{}';
begin
  if not exists (select 1 from kg_extraction_runs where run_id = p_run) then
    raise exception 'no extraction run %', p_run using errcode = '22023';
  end if;

  for t in select c.table_name from information_schema.columns c
            join information_schema.columns r on r.table_schema = c.table_schema and r.table_name = c.table_name
                                             and r.column_name = 'review_status'
           where c.table_schema = 'public' and c.column_name = 'run_id' and c.table_name like 'kg\_%' loop
    execute format('select count(*) from %I where run_id = $1 and review_status = ''approved''', t.table_name)
      into n using p_run;
    if n > 0 then
      raise exception 'run % has % approved row(s) in %; reject or reassign them first', p_run, n, t.table_name
        using errcode = '23503';
    end if;
  end loop;

  for t in select cl.relname as tbl, a.attname as col,
                  exists (select 1 from pg_attribute x where x.attrelid = cl.oid and x.attname = 'run_id' and not x.attisdropped) as has_run,
                  exists (select 1 from pg_constraint pk where pk.conrelid = cl.oid and pk.contype = 'p'
                                                         and pk.conkey = array[a.attnum]) as is_pk
             from pg_constraint fk
             join pg_class cl on cl.oid = fk.conrelid
             join pg_attribute a on a.attrelid = fk.conrelid and a.attnum = fk.conkey[1]
            where fk.contype = 'f' and fk.confrelid = 'kg_concepts'::regclass and cardinality(fk.conkey) = 1 loop
    continue when t.is_pk or t.tbl in ('kg_concepts', 'kg_concept_labels');
    if t.has_run then
      execute format('select count(*) from %I x join kg_concepts c on c.id = x.%I
                       where c.run_id = $1 and x.run_id is distinct from $1', t.tbl, t.col) into n using p_run;
    else
      execute format('select count(*) from %I x join kg_concepts c on c.id = x.%I where c.run_id = $1', t.tbl, t.col)
        into n using p_run;
    end if;
    if n > 0 then
      raise exception '% row(s) in % cite concepts drafted by run %; settle them first', n, t.tbl, p_run
        using errcode = '23503';
    end if;
  end loop;

  for t in select c.table_name from information_schema.columns c
           where c.table_schema = 'public' and c.column_name = 'run_id' and c.table_name like 'kg\_%'
             and c.table_name not in ('kg_concepts', 'kg_extraction_runs')
           order by c.table_name loop
    execute format('delete from %I where run_id = $1', t.table_name) using p_run;
    get diagnostics n = row_count;
    if n > 0 then removed := removed || jsonb_build_object(t.table_name, n); end if;
  end loop;
  delete from kg_concepts where run_id = p_run;
  get diagnostics n = row_count;
  if n > 0 then removed := removed || jsonb_build_object('kg_concepts', n); end if;
  -- unions left with no members or children were made for this run's claims
  delete from kg_unions u
   where not exists (select 1 from kg_union_members m where m.union_id = u.id)
     and not exists (select 1 from kg_union_children c where c.union_id = u.id)
     and not exists (select 1 from kg_dates d where d.union_id = u.id);

  update kg_extraction_runs set status = 'rolled_back' where run_id = p_run;
  return removed;
end;
$$;

-- ── Access: curator only ──────────────────────────────────────────────────────────────────────
revoke execute on function kg_bundle_concept(jsonb, text), kg_bundle_relation_type(text), kg_load_bundle(jsonb, jsonb),
                           kg_rollback_run(text)
  from public, anon, authenticated;
grant execute on function kg_load_bundle(jsonb, jsonb), kg_rollback_run(text) to service_role;
