-- 105: what the extraction pilot and the four main views need (design: "Theme Knowledge Graph:
-- Design Plan", sections "Extraction pilot: Suraj Podcast", "Data model for the new claim kinds"
-- and "The four main views", https://claude.ai/artifact/QSrqziyerhkJUASgUnPMEo).
--
--   groups and animals   a `group` concept type (an informal body such as the Kabul sangat;
--                        `institution` stays for formal ones). Animals already have a type (097).
--                        Events take people, animals or groups as participants; unions stay people.
--   names as claims      kg_label_claims: who calls whom what, per source and passage. Kinds are
--                        those of kg_concept_labels plus `assumed` (a name taken on for a while,
--                        such as Bidhi Chand's ਕਸੇਰਾ), which may name the event it was used in.
--                        kg_concept_labels stays the curated, unsourced set the views read.
--   whereabouts          a `stay` event type (someone at a place for a span), and a manner on each
--                        event place: physical, esoteric or unknown.
--   story order          kg_passage_narratives: which Suraj Prakash rās and aṇshū a passage retells.
--                        kg_narrative_rank orders them as the book reads, so a story line can be
--                        drawn where no date is given. Story order is not calendar order.
--   undated order        kg_event_order: a source says one event came before another.
--   dated associations   kg_dates may hang on a relation (start, end) as well as an event or union.
--   extraction runs      kg_extraction_runs, and on every claim row a run_id and machine flags
--                        (kg_flags), which say what the machine was unsure of. They are not the
--                        curator's verdict, which stays review_status. kg_rollback_run removes a
--                        run's rows and the draft concepts it created, unless the curator has
--                        approved any of them or other rows now cite those concepts.
--
-- Curator-only, like the rest of the graph. Safe to re-run.

-- ── Extraction runs and flags ─────────────────────────────────────────────────────────────────
create table if not exists kg_extraction_runs (
  run_id      text primary key check (run_id ~ '^[a-z0-9][a-z0-9_-]*$'),
  corpus      text not null,                 -- e.g. suraj_podcast
  extractor   text not null,                 -- program and version
  model       text,                          -- the model that drafted, when one did
  prompt_hash text,
  status      text not null default 'drafted' check (status in ('drafted', 'loaded', 'rolled_back')),
  notes       text,
  started_at  timestamptz not null default now(),
  loaded_at   timestamptz
);

do $$
begin
  if not exists (select 1 from pg_type where typname = 'kg_flags') then
    create domain kg_flags as text[] default '{}' not null
      check (value <@ array['name_from_context', 'name_unresolved', 'spelling_unverified', 'low_confidence',
                            'date_uncertain', 'speaker_unsure', 'conflicts_with_other_source']::text[]);
  end if;
end;
$$;

-- run_id and flags on concepts (drafts a run created) and every claim table.
do $$
declare
  t text;
begin
  foreach t in array array['kg_concepts', 'kg_mentions', 'kg_claims', 'kg_relations', 'kg_union_members',
                           'kg_union_children', 'kg_event_participants', 'kg_event_places', 'kg_dates'] loop
    execute format('alter table %I add column if not exists run_id text references kg_extraction_runs (run_id)', t);
    execute format('alter table %I add column if not exists flags kg_flags', t);
    execute format('create index if not exists %I on %I (run_id) where run_id is not null', t || '_run_idx', t);
  end loop;
end;
$$;

-- ── Groups; who may take part in an event ─────────────────────────────────────────────────────
insert into kg_concept_types (code, parent, name) values ('group', 'entity', 'Group')
on conflict (code) do nothing;

create or replace function kg_require_participant(concept bigint) returns void
language plpgsql stable
set search_path = public
as $$
declare
  got text;
begin
  select type into got from kg_concepts where id = concept;
  if got is null or got not in ('person', 'animal', 'group') then
    raise exception 'kg_event_participants.person_id must be a person, animal or group, not %', coalesce(got, 'missing')
      using errcode = '23514';
  end if;
end;
$$;

-- As 101, but an event's participant may be a person, an animal or a group. The column keeps its
-- name (person_id) so 101's views and functions read it unchanged.
create or replace function kg_people_check_types() returns trigger
language plpgsql
set search_path = public
as $$
begin
  case tg_table_name
    when 'kg_places' then perform kg_require_type(new.concept_id, 'place', 'kg_places.concept_id');
    when 'kg_events' then perform kg_require_type(new.concept_id, 'event', 'kg_events.concept_id');
    when 'kg_union_members' then perform kg_require_type(new.person_id, 'person', 'kg_union_members.person_id');
    when 'kg_union_children' then perform kg_require_type(new.child_id, 'person', 'kg_union_children.child_id');
    when 'kg_event_participants' then
      perform kg_require_type(new.event_id, 'event', 'kg_event_participants.event_id');
      perform kg_require_participant(new.person_id);
    when 'kg_event_places' then
      perform kg_require_type(new.event_id, 'event', 'kg_event_places.event_id');
      perform kg_require_type(new.place_id, 'place', 'kg_event_places.place_id');
    when 'kg_dates' then
      if new.concept_id is not null then perform kg_require_type(new.concept_id, 'event', 'kg_dates.concept_id'); end if;
  end case;
  return new;
end;
$$;

-- ── Whereabouts ───────────────────────────────────────────────────────────────────────────────
alter table kg_events drop constraint if exists kg_events_event_type_check;
alter table kg_events add constraint kg_events_event_type_check check (event_type in
  ('birth', 'death', 'marriage', 'guruship', 'battle', 'founding', 'imprisonment', 'journey', 'stay',
   'meeting', 'composition', 'other'));

alter table kg_event_places add column if not exists manner text not null default 'unknown';
alter table kg_event_places drop constraint if exists kg_event_places_manner_check;
alter table kg_event_places add constraint kg_event_places_manner_check
  check (manner in ('physical', 'esoteric', 'unknown'));

-- ── Relation types the gold set uses ──────────────────────────────────────────────────────────
insert into kg_relation_types (code, label, inverse_label, category, is_symmetric, notes) values
  ('member_of', 'is a member of',  'has as a member', 'association', false, 'A person in a group or institution.'),
  ('leads',     'leads',           'is led by',       'association', false, null),
  ('based_at',  'is based at',     'is the base of',  'association', false, 'A group or institution at a place.'),
  ('owned_by',  'is owned by',     'owns',            'association', false, 'An animal or object and its owner.'),
  ('sikh_of',   'was a Sikh of',   'had as a Sikh',   'association', false, null)
on conflict (code) do nothing;

-- ── Names as claims ───────────────────────────────────────────────────────────────────────────
create table if not exists kg_label_claims (
  id            bigserial primary key,
  concept_id    bigint not null references kg_concepts (id) on delete cascade,
  label         text not null check (btrim(label) <> ''),
  variety       text references language_varieties (code),
  kind          text not null check (kind in ('preferred', 'alt', 'epithet', 'former', 'transliteration', 'assumed')),
  context_event bigint references kg_concepts (id) on delete cascade,   -- where an assumed name was used
  source_id     text not null references kg_sources (source_id) on delete cascade,
  passage_id    text references kg_passages (passage_id) on delete cascade,
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  run_id        text references kg_extraction_runs (run_id),
  flags         kg_flags,
  unique nulls not distinct (concept_id, label, kind, source_id, passage_id)
);
create index if not exists kg_label_claims_label_idx on kg_label_claims (label);
create index if not exists kg_label_claims_concept_idx on kg_label_claims (concept_id);
create index if not exists kg_label_claims_run_idx on kg_label_claims (run_id) where run_id is not null;

create or replace function kg_label_claims_check() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.context_event is not null then
    perform kg_require_type(new.context_event, 'event', 'kg_label_claims.context_event');
  end if;
  return new;
end;
$$;
drop trigger if exists kg_label_claims_check on kg_label_claims;
create trigger kg_label_claims_check before insert or update on kg_label_claims
  for each row execute function kg_label_claims_check();

-- ── Story order ───────────────────────────────────────────────────────────────────────────────
-- Suraj Prakash sections as its text files name them, in reading order, with their aṇshū counts.
create or replace function kg_narrative_rank(p_work text, p_section text, p_anshu int) returns numeric
language plpgsql immutable
set search_path = public
as $$
declare
  sections constant text[] := array['NP1', 'NP2', 'R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'R11',
                                    'R12', 'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'A1', 'A2'];
  counts constant int[] := array[73, 57, 68, 57, 69, 66, 66, 59, 61, 60, 60, 56, 61, 68, 51, 50, 51, 51, 52, 58, 51, 36];
  i int;
begin
  if p_work is distinct from 'suraj_prakash' then
    raise exception 'unknown work %', p_work using errcode = '22023';
  end if;
  i := array_position(sections, p_section);
  if i is null then
    raise exception 'unknown Suraj Prakash section %', p_section using errcode = '22023';
  end if;
  if p_anshu is null or p_anshu < 1 or p_anshu > counts[i] then
    raise exception '% has aṇshū 1 to %, not %', p_section, counts[i], p_anshu using errcode = '22023';
  end if;
  return i * 1000 + p_anshu;
end;
$$;

create table if not exists kg_passage_narratives (
  id            bigserial primary key,
  passage_id    text not null references kg_passages (passage_id) on delete cascade,
  work          text not null default 'suraj_prakash',
  section       text not null,
  anshu         int not null,
  rank          numeric not null,           -- kg_narrative_rank(work, section, anshu), set by trigger
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  unique (passage_id, work, section, anshu)
);
create index if not exists kg_passage_narratives_rank_idx on kg_passage_narratives (work, rank);

create or replace function kg_passage_narratives_rank() returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.rank := kg_narrative_rank(new.work, new.section, new.anshu);
  return new;
end;
$$;
drop trigger if exists kg_passage_narratives_rank on kg_passage_narratives;
create trigger kg_passage_narratives_rank before insert or update on kg_passage_narratives
  for each row execute function kg_passage_narratives_rank();

-- ── Undated order ─────────────────────────────────────────────────────────────────────────────
create table if not exists kg_event_order (
  id            bigserial primary key,
  earlier_event bigint not null references kg_concepts (id) on delete cascade,
  later_event   bigint not null references kg_concepts (id) on delete cascade,
  source_id     text not null references kg_sources (source_id) on delete cascade,
  passage_id    text references kg_passages (passage_id) on delete cascade,
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  run_id        text references kg_extraction_runs (run_id),
  flags         kg_flags,
  check (earlier_event <> later_event),
  unique nulls not distinct (earlier_event, later_event, source_id, passage_id)
);
create index if not exists kg_event_order_later_idx on kg_event_order (later_event);
create index if not exists kg_event_order_run_idx on kg_event_order (run_id) where run_id is not null;

create or replace function kg_event_order_check() returns trigger
language plpgsql
set search_path = public
as $$
begin
  perform kg_require_type(new.earlier_event, 'event', 'kg_event_order.earlier_event');
  perform kg_require_type(new.later_event, 'event', 'kg_event_order.later_event');
  return new;
end;
$$;
drop trigger if exists kg_event_order_check on kg_event_order;
create trigger kg_event_order_check before insert or update on kg_event_order
  for each row execute function kg_event_order_check();

-- ── Dates on associations ─────────────────────────────────────────────────────────────────────
alter table kg_dates add column if not exists relation_id bigint references kg_relations (id) on delete cascade;
create index if not exists kg_dates_relation_idx on kg_dates (relation_id) where relation_id is not null;

-- 101 made "a date belongs to one thing" and the uniqueness rule inline, so their names are the
-- generated ones: find them by what they say, and replace them with versions that know relations.
do $$
declare
  c record;
begin
  for c in select conname from pg_constraint
            where conrelid = 'kg_dates'::regclass and contype = 'c'
              and pg_get_constraintdef(oid) like '%num_nonnulls(concept_id, union_id)%'
              and pg_get_constraintdef(oid) not like '%relation_id%' loop
    execute format('alter table kg_dates drop constraint %I', c.conname);
  end loop;
  for c in select conname from pg_constraint
            where conrelid = 'kg_dates'::regclass and contype = 'u'
              and pg_get_constraintdef(oid) not like '%relation_id%' loop
    execute format('alter table kg_dates drop constraint %I', c.conname);
  end loop;
end;
$$;
alter table kg_dates drop constraint if exists kg_dates_one_owner;
alter table kg_dates add constraint kg_dates_one_owner check (num_nonnulls(concept_id, union_id, relation_id) = 1);
alter table kg_dates drop constraint if exists kg_dates_unique_claim;
alter table kg_dates add constraint kg_dates_unique_claim
  unique nulls not distinct (concept_id, union_id, relation_id, point, date_key, source_id, passage_id);

-- ── Rolling back a run ────────────────────────────────────────────────────────────────────────
-- Removes every row the run wrote and the draft concepts it created, and marks the run rolled back.
-- Refuses when the curator has approved any of it, or when rows from elsewhere cite one of its
-- concepts: those are the curator's work now, and taking the concept away would take theirs too.
-- Returns the rows removed per table.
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

  -- approved rows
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

  -- rows from elsewhere that cite the run's concepts (1:1 extension tables keyed by the concept,
  -- such as kg_places and kg_events, are part of the concept and go with it)
  for t in select cl.relname as tbl, a.attname as col,
                  exists (select 1 from pg_attribute x where x.attrelid = cl.oid and x.attname = 'run_id' and not x.attisdropped) as has_run,
                  exists (select 1 from pg_constraint pk where pk.conrelid = cl.oid and pk.contype = 'p'
                                                         and pk.conkey = array[a.attnum]) as is_pk
             from pg_constraint fk
             join pg_class cl on cl.oid = fk.conrelid
             join pg_attribute a on a.attrelid = fk.conrelid and a.attnum = fk.conkey[1]
            where fk.contype = 'f' and fk.confrelid = 'kg_concepts'::regclass and cardinality(fk.conkey) = 1 loop
    continue when t.is_pk or t.tbl = 'kg_concepts';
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

  -- the run's own rows, then its concepts (whose extension rows cascade)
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

  update kg_extraction_runs set status = 'rolled_back' where run_id = p_run;
  return removed;
end;
$$;

-- ── Access: curator only ──────────────────────────────────────────────────────────────────────
alter table kg_extraction_runs    enable row level security;
alter table kg_label_claims       enable row level security;
alter table kg_passage_narratives enable row level security;
alter table kg_event_order        enable row level security;
revoke all on kg_extraction_runs, kg_label_claims, kg_passage_narratives, kg_event_order from anon, authenticated;
revoke all on sequence kg_label_claims_id_seq, kg_passage_narratives_id_seq, kg_event_order_id_seq from anon, authenticated;
revoke execute on function kg_require_participant(bigint), kg_label_claims_check(), kg_passage_narratives_rank(),
                           kg_event_order_check(), kg_narrative_rank(text, text, int), kg_rollback_run(text)
  from public, anon, authenticated;
grant execute on function kg_narrative_rank(text, text, int), kg_rollback_run(text) to service_role;
