-- 107: merging duplicate concepts, renamed names, English names in the people views, place coordinates.
--
-- * kg_merge_concept(from, into) folds one concept into another: every row that points at `from`
--   (found through the foreign keys, so later tables are covered too) is pointed at `into`; a row that
--   would then duplicate one `into` already has, or break a check (such as relating `into` to itself),
--   is dropped. `from`'s name becomes an alternate name of `into`, and kg_concept_redirects remembers
--   the old slug so reloading an old bundle lands on `into` instead of making `from` again.
-- * kg_load_bundle: an assumed_name row with relation "renamed" (a name someone else gave, such as the
--   Guru renaming Dilbagh "Jan Bhai") is filed as an alternate name, not an assumed one.
-- * kg_people_graph: a person with no transliteration shows their English name (extracted names have one).
-- * kg_set_place_coords(places): fills coordinates for places that have none yet, from a reviewed list
--   (pipeline/graph/places.json); coordinates already set are never overwritten.
-- * Data: merges the duplicates from the first extraction batch and refiles "Jan Bhai" as an alternate name.

create table if not exists kg_concept_redirects (
  from_slug  text primary key,
  into_id    bigint not null references kg_concepts (id) on delete cascade,
  merged_at  timestamptz not null default now(),
  note       text
);
alter table kg_concept_redirects enable row level security;

create or replace function kg_merge_concept(p_from text, p_into text, p_note text default null) returns jsonb
language plpgsql
set search_path = public
as $$
declare
  f bigint;
  t bigint;
  fk record;
  r record;
  moved jsonb := '{}';
  dropped jsonb := '{}';
  n int;
  d int;
begin
  select id into f from kg_concepts where slug = p_from;
  select id into t from kg_concepts where slug = p_into;
  if t is null then
    select into_id into t from kg_concept_redirects where from_slug = p_into;
  end if;
  if t is null then
    raise exception 'no concept %', p_into using errcode = '22023';
  end if;
  if f is null then
    -- already merged, or never loaded: just remember the redirect
    insert into kg_concept_redirects (from_slug, into_id, note) values (p_from, t, p_note)
    on conflict (from_slug) do update set into_id = excluded.into_id;
    return jsonb_build_object('redirect_only', true);
  end if;
  if f = t then
    raise exception 'cannot merge % into itself', p_from using errcode = '22023';
  end if;
  if (select type from kg_concepts where id = f) <> (select type from kg_concepts where id = t) then
    raise exception '% and % are different types', p_from, p_into using errcode = '22023';
  end if;

  insert into kg_concept_labels (concept_id, label, kind)
  select t, label, 'alt' from kg_concepts where id = f and label <> (select label from kg_concepts where id = t)
  on conflict do nothing;

  for fk in
    select cl.relname as tbl, a.attname as col
      from pg_constraint c
      join pg_class cl on cl.oid = c.conrelid
      join pg_namespace ns on ns.oid = cl.relnamespace and ns.nspname = 'public'
      join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
     where c.contype = 'f' and c.confrelid = 'kg_concepts'::regclass and array_length(c.conkey, 1) = 1
       and cl.relname <> 'kg_concept_redirects'
     order by 1, 2
  loop
    n := 0; d := 0;
    for r in execute format('select ctid from %I where %I = $1', fk.tbl, fk.col) using f loop
      begin
        execute format('update %I set %I = $1 where ctid = $2', fk.tbl, fk.col) using t, r.ctid;
        n := n + 1;
      exception when unique_violation or check_violation or raise_exception then
        execute format('delete from %I where ctid = $1', fk.tbl) using r.ctid;
        d := d + 1;
      end;
    end loop;
    if n > 0 then moved := moved || jsonb_build_object(fk.tbl || '.' || fk.col, n); end if;
    if d > 0 then dropped := dropped || jsonb_build_object(fk.tbl || '.' || fk.col, d); end if;
  end loop;

  -- a relation between the two is now a relation of `into` to itself
  delete from kg_relations where from_concept = t and to_concept = t;
  get diagnostics d = row_count;
  if d > 0 then dropped := dropped || jsonb_build_object('kg_relations.self', d); end if;

  update kg_concept_redirects set into_id = t where into_id = f;
  delete from kg_concepts where id = f;
  insert into kg_concept_redirects (from_slug, into_id, note) values (p_from, t, p_note)
  on conflict (from_slug) do update set into_id = excluded.into_id;
  return jsonb_build_object('moved', moved, 'dropped', dropped);
end;
$$;

create or replace function kg_set_place_coords(p_places jsonb) returns int
language plpgsql
set search_path = public
as $$
declare
  p jsonb;
  cid bigint;
  n int := 0;
  k int;
begin
  for p in select * from jsonb_array_elements(p_places) loop
    select id into cid from kg_concepts where slug = p ->> 'slug' and type = 'place';
    if cid is null then
      select r.into_id into cid from kg_concept_redirects r where r.from_slug = p ->> 'slug';
    end if;
    continue when cid is null;
    insert into kg_places (concept_id, lat, lng, modern_name, precision, notes, provenance)
    values (cid, (p ->> 'lat')::float8, (p ->> 'lng')::float8, p ->> 'modern', coalesce(p ->> 'precision', 'settlement'),
            p ->> 'notes', 'ai_draft')
    on conflict (concept_id) do update
      set lat = excluded.lat, lng = excluded.lng, precision = excluded.precision,
          modern_name = coalesce(kg_places.modern_name, excluded.modern_name),
          notes = coalesce(kg_places.notes, excluded.notes)
      where kg_places.lat is null;
    get diagnostics k = row_count;
    n := n + k;
  end loop;
  return n;
end;
$$;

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
  if cid is null then
    select into_id into cid from kg_concept_redirects where from_slug = p_ref ->> 'slug';
  end if;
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


create or replace function kg_people_graph() returns jsonb
language sql stable
set search_path = public
as $$
  with win as (select * from kg_in_window(-1e9, 1e9, true) where kind = 'event')
  select jsonb_build_object(
    'people', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', c.id, 'slug', c.slug, 'label', c.label, 'review_status', c.review_status,
               'translit', coalesce(
                             (select l.label from kg_concept_labels l where l.concept_id = c.id and l.kind = 'transliteration'
                               order by l.label limit 1),
                             (select l.label from kg_concept_labels l where l.concept_id = c.id and l.variety = 'english'
                               order by l.label limit 1)),
               'birth_earliest', ls.birth_earliest, 'birth_latest', ls.birth_latest,
               'death_earliest', ls.death_earliest, 'death_latest', ls.death_latest,
               'birth_label', kg_person_life_label(c.id, 'birth'), 'death_label', kg_person_life_label(c.id, 'death'))
             order by c.slug), '[]')
        from kg_concepts c left join kg_person_lifespans ls on ls.person_id = c.id
       where c.type = 'person' and c.review_status <> 'rejected'),
    'unions', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', u.id, 'key', u.key, 'is_placeholder', u.is_placeholder,
               'members', (select coalesce(jsonb_agg(jsonb_build_object('slug', p.slug, 'order', x.o, 'sources', x.n)
                                                     order by x.o nulls last, p.slug), '[]')
                             from (select person_id, min(union_order) as o, count(*)::int as n from kg_union_members
                                    where union_id = u.id and review_status <> 'rejected' group by person_id) x
                             join kg_concepts p on p.id = x.person_id),
               'children', (select coalesce(jsonb_agg(jsonb_build_object('slug', p.slug, 'birth_order', x.o, 'sources', x.n)
                                                      order by x.o nulls last, p.slug), '[]')
                              from (select child_id, min(birth_order) as o, count(*)::int as n from kg_union_children
                                     where union_id = u.id and review_status <> 'rejected' group by child_id) x
                              join kg_concepts p on p.id = x.child_id),
               'earliest', (select min(d.earliest) from kg_dates d where d.union_id = u.id and d.review_status <> 'rejected'),
               'latest', (select max(d.latest) from kg_dates d where d.union_id = u.id and d.review_status <> 'rejected'))
             order by u.id), '[]')
        from kg_unions u where u.merged_into is null),
    'places', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'slug', c.slug, 'label', c.label, 'lat', p.lat, 'lng', p.lng, 'precision', p.precision,
               'modern_name', p.modern_name, 'review_status', p.review_status,
               'translit', (select l.label from kg_concept_labels l where l.concept_id = c.id and l.kind = 'transliteration'
                             order by l.label limit 1),
               'former', (select coalesce(jsonb_agg(l.label order by l.label), '[]') from kg_concept_labels l
                           where l.concept_id = c.id and l.kind = 'former'))
             order by c.slug), '[]')
        from kg_concepts c left join kg_places p on p.concept_id = c.id
       where c.type = 'place' and c.review_status <> 'rejected'),
    'events', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'slug', c.slug, 'label', c.label, 'event_type', e.event_type, 'review_status', e.review_status,
               'earliest', w.lo, 'latest', w.hi, 'solid_from', w.sf, 'solid_to', w.st,
               'sources', coalesce(w.n, 0), 'disputed', coalesce(w.disputed, false), 'date_label', w.label,
               'place', (select pl.slug from kg_event_places ep join kg_concepts pl on pl.id = ep.place_id
                          where ep.event_id = c.id and ep.review_status <> 'rejected' order by ep.id limit 1),
               'participants', (select coalesce(jsonb_agg(jsonb_build_object('slug', p.slug, 'role', x.role)
                                                          order by x.role, p.slug), '[]')
                                  from (select distinct person_id, role from kg_event_participants
                                         where event_id = c.id and review_status <> 'rejected') x
                                  join kg_concepts p on p.id = x.person_id))
             order by w.lo nulls last, c.slug), '[]')
        from kg_events e join kg_concepts c on c.id = e.concept_id
        left join (select id, earliest as lo, latest as hi, solid_from as sf, solid_to as st,
                          sources as n, disputed, date_label as label from win) w on w.id = c.id
       where e.review_status <> 'rejected'),
    'associations', (
      select coalesce(jsonb_agg(jsonb_build_object('from', a.slug, 'to', b.slug, 'type', x.type, 'sources', x.n,
                                                   'relation', rt.label, 'category', rt.category, 'symmetric', rt.is_symmetric)
                                order by a.slug, b.slug, x.type), '[]')
        from (select from_concept, to_concept, type, count(*)::int as n from kg_relations
               where review_status <> 'rejected' group by from_concept, to_concept, type) x
        join kg_concepts a on a.id = x.from_concept and a.type = 'person'
        join kg_concepts b on b.id = x.to_concept and b.type = 'person'
        join kg_relation_types rt on rt.code = x.type));
$$;


-- ── Data ──────────────────────────────────────────────────────────────────────────────────────
-- Duplicates from the first extraction batch (kg-extract suraj-20261223*), made before names were
-- shared across episodes. On a database without them (tests, a fresh replay) nothing happens.
do $$
begin
  if exists (select 1 from kg_concepts where slug = 'jetha') then
    perform kg_merge_concept('bhai-jetha', 'jetha', 'Same person; extraction batch 1');
  end if;
  if exists (select 1 from kg_concepts where slug = 'santokh-singh') then
    perform kg_merge_concept('kavi-santokh-singh', 'santokh-singh', 'Same person; extraction batch 1');
    perform kg_merge_concept('mahakavi-santokh-singh', 'santokh-singh', 'Same person; extraction batch 1');
  end if;
end;
$$;

-- "Jan Bhai" is the name the Guru gave Dilbagh, not a disguise
update kg_label_claims l set kind = 'alt'
 where l.kind = 'assumed' and l.label = 'ਜਾਨ ਭਾਈ'
   and not exists (select 1 from kg_label_claims x where x.concept_id = l.concept_id and x.label = l.label and x.kind = 'alt'
                     and x.source_id is not distinct from l.source_id and x.passage_id is not distinct from l.passage_id);
delete from kg_label_claims where kind = 'assumed' and label = 'ਜਾਨ ਭਾਈ';

-- ── Access: curator only ──────────────────────────────────────────────────────────────────────
revoke execute on function kg_merge_concept(text, text, text), kg_set_place_coords(jsonb),
                           kg_bundle_concept(jsonb, text), kg_load_bundle(jsonb, jsonb), kg_people_graph()
  from public, anon, authenticated;
grant execute on function kg_merge_concept(text, text, text), kg_set_place_coords(jsonb),
                          kg_load_bundle(jsonb, jsonb), kg_people_graph()
  to service_role;

notify pgrst, 'reload schema';
