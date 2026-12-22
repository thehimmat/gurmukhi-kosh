-- 101: people, places and time in the knowledge graph (design: "Theme Knowledge Graph: Design
-- Plan", section "People, places and time", https://claude.ai/artifact/QSrqziyerhkJUASgUnPMEo).
--
-- Four views (family tree, who's who, timeline, map) read from this; no separate store.
--
--   people, places, events  kg_concepts of type person, place, event (types from 097). Places add
--                           coordinates (kg_places); events add a type (kg_events), places and
--                           participants. Earlier names and ISO 15919 transliterations are labels.
--   unions                  one marriage or partnership. Members and children hang off it, so a
--                           person can have several spouses and each child knows which union it
--                           came from. A source that says only "A is B's brother" makes a
--                           placeholder union with no known parent; kg_merge_union folds it into
--                           a named one later, moving its claims as they are.
--   associations            served, companion_of, met, fought_with: kg_relations rows (097), so
--                           they are attributed like every other relation.
--   dates                   EDTF ("1580~", "163X", "1581/1606"), the original Bikrami date as the
--                           source gives it, and earliest/latest Gregorian dates computed from the
--                           EDTF for queries. Dates go on events (birth, death, guruship...) and
--                           unions; a lifespan is the person's birth and death events.
--
-- Every edge and date is a claim: it names its source (and passage, when there is one) and carries
-- provenance and review_status. Sources that disagree each keep their row. Siblings are worked out
-- from shared unions, never stored.
--
-- Curator-only, like the rest of the graph (097). Safe to re-run.

-- ── Sources: the curator, and web pages ───────────────────────────────────────────────────────
-- Claims typed in by the curator (or drafted for the curator to check) cite a curator: source,
-- which is neither original nor commentary, so its tier may be empty. A web page the curator
-- checked a claim against (a reference site, an encyclopedia entry) is a web: source with its URL.
alter table kg_sources drop constraint if exists kg_sources_source_id_check;
alter table kg_sources add constraint kg_sources_source_id_check
  check (source_id ~ '^(katha|scan|curator|web):[a-z0-9][a-z0-9_-]*$');
alter table kg_sources drop constraint if exists kg_sources_kind_check;
alter table kg_sources add constraint kg_sources_kind_check check (kind in ('katha', 'scan', 'curator', 'web'));
alter table kg_sources alter column tier drop not null;
alter table kg_sources drop constraint if exists kg_sources_tier_required;
alter table kg_sources add constraint kg_sources_tier_required check (tier is not null or kind = 'curator');
alter table kg_sources add column if not exists url text;
alter table kg_sources drop constraint if exists kg_sources_web_url;
alter table kg_sources add constraint kg_sources_web_url check (kind <> 'web' or coalesce(url ~ '^https?://', false));

-- ── Relation types: a table, not a fixed list ───────────────────────────────────────────────
-- 097 fixed kg_relations.type with a check constraint. The types now live in a table, so the
-- curator adds one (or rewords one) by editing a row, with no migration. label reads from the
-- relation's subject (A served B); inverse_label from its object (B was served by A). category
-- groups them for the views: association (between people), concept (between ideas). A symmetric
-- type reads the same both ways. A type in use cannot be deleted; renaming its code carries over.
create table if not exists kg_relation_types (
  code          text primary key check (code ~ '^[a-z][a-z_]*$'),
  label         text not null check (btrim(label) <> ''),
  inverse_label text not null check (btrim(inverse_label) <> ''),
  category      text not null check (category in ('association', 'concept')),
  is_symmetric  boolean not null default false,
  notes         text
);
insert into kg_relation_types (code, label, inverse_label, category, is_symmetric, notes) values
  ('broader',      'is broader than',  'is narrower than', 'concept',     false, null),
  ('same_as',      'is the same as',   'is the same as',   'concept',     true,  null),
  ('close_to',     'is close to',      'is close to',      'concept',     true,  null),
  ('opposite_of',  'is opposite to',   'is opposite to',   'concept',     true,  null),
  ('part_of',      'is part of',       'includes',         'concept',     false, null),
  ('aspect_of',    'is an aspect of',  'has the aspect',   'concept',     false, null),
  ('practised_by', 'is practised by',  'practises',        'concept',     false, null),
  ('holds_title',  'holds the title',  'is a title of',    'concept',     false, null),
  ('teacher_of',   'taught',           'studied under',    'association', false, null),
  ('served',       'served',           'served by',        'association', false, null),
  ('companion_of', 'companion of',     'companion of',     'association', true,  null),
  ('met',          'met',              'met',              'association', true,  null),
  ('fought_with',  'fought alongside', 'fought alongside', 'association', true,  'On the same side; opponents need their own type.')
on conflict (code) do nothing;

alter table kg_relations drop constraint if exists kg_relations_type_check;
alter table kg_relations drop constraint if exists kg_relations_type_fkey;
alter table kg_relations add constraint kg_relations_type_fkey
  foreign key (type) references kg_relation_types (code) on update cascade on delete restrict;

-- ── Labels ────────────────────────────────────────────────────────────────────────────────────
alter table kg_concept_labels drop constraint if exists kg_concept_labels_kind_check;
alter table kg_concept_labels add constraint kg_concept_labels_kind_check
  check (kind in ('preferred', 'alt', 'epithet', 'former', 'transliteration'));

-- ── Type checks ───────────────────────────────────────────────────────────────────────────────
-- An edge's ends must be the right kind of concept: a child is a person, an event's place is a place.
create or replace function kg_require_type(concept bigint, want text, what text) returns void
language plpgsql stable
set search_path = public
as $$
declare
  got text;
begin
  select type into got from kg_concepts where id = concept;
  if got is distinct from want then
    raise exception '% must be a %, not %', what, want, coalesce(got, 'missing') using errcode = '23514';
  end if;
end;
$$;

-- ── Places and events ─────────────────────────────────────────────────────────────────────────
create table if not exists kg_places (
  concept_id    bigint primary key references kg_concepts (id) on delete cascade,
  lat           double precision check (lat between -90 and 90),
  lng           double precision check (lng between -180 and 180),
  modern_name   text,
  precision     text check (precision in ('exact', 'settlement', 'region', 'approximate')),
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  check ((lat is null) = (lng is null)),
  check ((lat is null) = (precision is null))
);

create table if not exists kg_events (
  concept_id    bigint primary key references kg_concepts (id) on delete cascade,
  event_type    text not null check (event_type in
                  ('birth', 'death', 'marriage', 'guruship', 'battle', 'founding', 'imprisonment',
                   'journey', 'meeting', 'composition', 'other')),
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected'))
);
create index if not exists kg_events_type_idx on kg_events (event_type);

-- ── Unions and kin ────────────────────────────────────────────────────────────────────────────
create table if not exists kg_unions (
  id             bigserial primary key,
  key            text unique check (key ~ '^[a-z0-9][a-z0-9-]*$'),   -- a readable handle, for seeds and links
  is_placeholder boolean not null default false,                   -- "shared a parent", nothing more known
  merged_into    bigint references kg_unions (id) on delete cascade,
  notes          text,
  created_at     timestamptz not null default now(),
  check (merged_into is distinct from id)
);

create table if not exists kg_union_members (
  id            bigserial primary key,
  union_id      bigint not null references kg_unions (id) on delete cascade,
  person_id     bigint not null references kg_concepts (id) on delete cascade,
  union_order   int check (union_order > 0),         -- this person's first, second... union, if a source says
  source_id     text not null references kg_sources (source_id) on delete cascade,
  passage_id    text references kg_passages (passage_id) on delete cascade,
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  unique nulls not distinct (union_id, person_id, source_id, passage_id)
);
create index if not exists kg_union_members_person_idx on kg_union_members (person_id);

create table if not exists kg_union_children (
  id            bigserial primary key,
  union_id      bigint not null references kg_unions (id) on delete cascade,
  child_id      bigint not null references kg_concepts (id) on delete cascade,
  birth_order   int check (birth_order > 0),
  source_id     text not null references kg_sources (source_id) on delete cascade,
  passage_id    text references kg_passages (passage_id) on delete cascade,
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  unique nulls not distinct (union_id, child_id, source_id, passage_id)
);
create index if not exists kg_union_children_child_idx on kg_union_children (child_id);

-- What was merged into what, and how many claims moved or were dropped as exact duplicates.
create table if not exists kg_union_merges (
  id         bigserial primary key,
  from_union bigint not null references kg_unions (id) on delete cascade,
  into_union bigint not null references kg_unions (id) on delete cascade,
  moved      int not null,
  dropped    int not null,
  merged_at  timestamptz not null default now()
);

-- ── Event edges ───────────────────────────────────────────────────────────────────────────────
create table if not exists kg_event_participants (
  id            bigserial primary key,
  event_id      bigint not null references kg_concepts (id) on delete cascade,
  person_id     bigint not null references kg_concepts (id) on delete cascade,
  role          text not null check (role ~ '^[a-z][a-z_]*$'),   -- subject, guru, combatant, host...
  source_id     text not null references kg_sources (source_id) on delete cascade,
  passage_id    text references kg_passages (passage_id) on delete cascade,
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  unique nulls not distinct (event_id, person_id, role, source_id, passage_id)
);
create index if not exists kg_event_participants_person_idx on kg_event_participants (person_id);

create table if not exists kg_event_places (
  id            bigserial primary key,
  event_id      bigint not null references kg_concepts (id) on delete cascade,
  place_id      bigint not null references kg_concepts (id) on delete cascade,
  source_id     text not null references kg_sources (source_id) on delete cascade,
  passage_id    text references kg_passages (passage_id) on delete cascade,
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  unique nulls not distinct (event_id, place_id, source_id, passage_id)
);
create index if not exists kg_event_places_place_idx on kg_event_places (place_id);

-- ── Fuzzy dates ───────────────────────────────────────────────────────────────────────────────
-- EDTF (ISO 8601-2) as the curator needs it:
--   1580, 1580-04, 1580-04-15         a year, month or day
--   158X, 15XX, 1580-XX, 1580-04-XX   unspecified digits: 158X is any year 1580-1589
--   1580~  1580?  1580%               approximate (+-2 years), uncertain (+-5), both (+-5)
--   1574/1581, 1600/.., ../1600       an interval, possibly open at one end
--   [1609..1612], [1609,1617]         one of a range or a set of dates
-- earliest/latest bound every reading; solid_from/solid_to is the part that is certain (the middle
-- of an interval; the day itself for an exact date), or null. The graph's dates are Bikrami
-- ("Dates: Bikrami only" below), which uses this syntax for year-level Samvat expressions.
create or replace function kg_edtf_point(p text, out lo date, out hi date, out exact boolean)
language plpgsql immutable strict
set search_path = public
as $$
declare
  m     text[];
  y_lo  int;
  y_hi  int;
  mo    int;
  widen int;
begin
  m := regexp_match(p, '^([0-9]{2}[0-9X]{2})(?:-([0-9]{2}|XX))?(?:-([0-9]{2}|XX))?([~?%])?$');
  if m is null or m[1] ~ 'X[0-9]' or (m[2] = 'XX' and m[3] is not null and m[3] <> 'XX') then
    raise exception 'not an EDTF date: "%"', p using errcode = '22007';
  end if;
  y_lo := replace(m[1], 'X', '0')::int;
  y_hi := replace(m[1], 'X', '9')::int;
  exact := false;
  if m[2] is null or m[2] = 'XX' then
    lo := make_date(y_lo, 1, 1);
    hi := make_date(y_hi, 12, 31);
  else
    mo := m[2]::int;
    if mo not between 1 and 12 then
      raise exception 'not an EDTF date: "%" (month %)', p, mo using errcode = '22007';
    end if;
    if m[3] is null or m[3] = 'XX' then
      lo := make_date(y_lo, mo, 1);
      hi := (make_date(y_hi, mo, 1) + interval '1 month' - interval '1 day')::date;
    else
      lo := make_date(y_lo, mo, m[3]::int);   -- raises on 1580-02-30
      hi := make_date(y_hi, mo, m[3]::int);
      exact := m[4] is null;
    end if;
  end if;
  widen := case m[4] when '~' then 2 when '?' then 5 when '%' then 5 else 0 end;
  lo := (lo - make_interval(years => widen))::date;
  hi := (hi + make_interval(years => widen))::date;
end;
$$;

create or replace function kg_edtf_bounds(edtf text,
  out earliest date, out latest date, out solid_from date, out solid_to date)
language plpgsql immutable strict
set search_path = public
as $$
declare
  p     text := btrim(edtf);
  parts text[];
  a     record;
  b     record;
  part  text;
begin
  if p ~ '^\[.+\]$' then
    -- one of a set: the earliest of any member to the latest of any; nothing is certain
    p := substr(p, 2, length(p) - 2);
    if p ~ '\.\.' then
      parts := string_to_array(p, '..');
      if array_length(parts, 1) <> 2 then
        raise exception 'not an EDTF date: "%"', edtf using errcode = '22007';
      end if;
      a := kg_edtf_point(btrim(parts[1]));
      b := kg_edtf_point(btrim(parts[2]));
      earliest := a.lo;
      latest := b.hi;
    else
      foreach part in array string_to_array(p, ',') loop
        a := kg_edtf_point(btrim(part));
        earliest := least(earliest, a.lo);
        latest := greatest(latest, a.hi);
      end loop;
    end if;
  elsif position('/' in p) > 0 then
    parts := string_to_array(p, '/');
    if array_length(parts, 1) <> 2 or (parts[1] = '..' and parts[2] = '..') then
      raise exception 'not an EDTF date: "%"', edtf using errcode = '22007';
    end if;
    if parts[1] <> '..' then
      a := kg_edtf_point(parts[1]);
      earliest := a.lo;
      solid_from := a.hi;
    end if;
    if parts[2] <> '..' then
      b := kg_edtf_point(parts[2]);
      latest := b.hi;
      solid_to := b.lo;
    end if;
    if earliest > latest then
      raise exception 'EDTF interval ends before it starts: "%"', edtf using errcode = '22007';
    end if;
    if solid_from is null or solid_to is null or solid_from > solid_to then
      solid_from := null;
      solid_to := null;
    end if;
  else
    a := kg_edtf_point(p);
    earliest := a.lo;
    latest := a.hi;
    if a.exact then
      solid_from := a.lo;
      solid_to := a.hi;
    end if;
  end if;
  if earliest > latest then
    raise exception 'EDTF set is out of order: "%"', edtf using errcode = '22007';
  end if;
end;
$$;

-- Scalar wrappers.
create or replace function kg_edtf_earliest(edtf text) returns date
language sql immutable strict set search_path = public as $$ select earliest from kg_edtf_bounds(edtf) $$;
create or replace function kg_edtf_latest(edtf text) returns date
language sql immutable strict set search_path = public as $$ select latest from kg_edtf_bounds(edtf) $$;
create or replace function kg_edtf_solid_from(edtf text) returns date
language sql immutable strict set search_path = public as $$ select solid_from from kg_edtf_bounds(edtf) $$;
create or replace function kg_edtf_solid_to(edtf text) returns date
language sql immutable strict set search_path = public as $$ select solid_to from kg_edtf_bounds(edtf) $$;

-- ── Dates: Bikrami only ───────────────────────────────────────────────────────────────────────
-- Dates in Sikh sources are Bikrami, and converting them to the modern calendar is disputed (year
-- start at Chet or Kartik, purnimanta vs amanta months, adhik months, Julian vs Gregorian). So the
-- graph keeps dates strictly in Bikrami, as the sources give them; conversion is separate work.
--
-- A date is either
--   structured     samvat, and as far as the source goes: month (1 Chet ... 12 Phaggan), adhik,
--                  sudi/vadi and tithi (bikrami_lunar), or pravishte, the day of the solar month
--                  (bikrami_solar); or
--   approximate    samvat_approx, a year-level expression on Samvat years in EDTF's syntax:
--                  1670, 1670~ (about, +-2), 1670? (uncertain, +-5), 167X (the 1670s),
--                  1631/1638 (from-to), [1693,1694] (one of), [1666..1676] (some time in).
-- with year_start (chet / kartik / unknown), month_system (purnimanta / amanta / unknown), the
-- weekday if the source names one (0 = Sunday), and as_written, the source's own words.
-- point says whether it dates the whole event (when) or its start or end (a guruship, a siege).
--
-- earliest/latest/solid_from/solid_to are derived positions in Samvat years, counted from Chet:
-- Samvat 1723 Poh sudi 7 sits near 1723.77. They are nominal (twelve equal months, thirty days a
-- month), for ordering, overlap and drawing only, never a conversion. An unknown year start or
-- month system widens the span to cover each reading; solid_* is set only for an exact day.

create or replace function kg_samvat_position(samvat int, bk_month int, paksha text, tithi int, pravishte int,
  year_start text, month_system text, out earliest numeric, out latest numeric, out solid boolean)
language plpgsql immutable set search_path = public as $$
declare
  y numeric := samvat;
  m0 numeric;            -- start of the month, in Chet-reckoned years
  lo numeric;
  hi numeric;
begin
  solid := false;
  if bk_month is null then
    -- a whole samvat: counted from Kartik it runs Kartik to Assu, i.e. 7/12 later
    earliest := case when year_start = 'kartik' then y + 7 / 12.0 else y end;
    latest := case when year_start = 'chet' then y + 1 else y + 1 + 7 / 12.0 end;
    return;
  end if;
  -- counted from Kartik, Chet to Assu fall in the next Chet-reckoned year
  m0 := y + (bk_month - 1) / 12.0 + case when year_start = 'kartik' and bk_month <= 7 then 1 else 0 end;
  if pravishte is not null then
    lo := m0 + (pravishte - 1) / 360.0;
    hi := lo + 1 / 360.0;
    solid := true;
  elsif tithi is not null then
    if paksha = 'sudi' then
      -- the bright half is the same in both month systems
      lo := m0 + (tithi - 1) / 360.0;
      hi := lo + 1 / 360.0;
      solid := true;
    elsif month_system = 'amanta' then
      lo := m0 + (14 + tithi) / 360.0;
      hi := lo + 1 / 360.0;
      solid := true;
    elsif month_system = 'purnimanta' then
      -- the dark half comes first, in what amanta reckoning calls the month before
      lo := m0 + (tithi - 16) / 360.0;
      hi := lo + 1 / 360.0;
      solid := true;
    else
      lo := m0 + (tithi - 16) / 360.0;
      hi := m0 + (15 + tithi) / 360.0;
    end if;
  else
    lo := m0;
    hi := m0 + 1 / 12.0;
  end if;
  earliest := lo;
  latest := hi;
  if year_start is distinct from 'chet' and year_start is distinct from 'kartik' and bk_month <= 7 then
    -- unknown start: this month may be a year later
    latest := hi + 1;
    solid := false;
  end if;
end;
$$;

-- A date given as a whole number of Samvat years in EDTF syntax: its span in Samvat years.
create or replace function kg_samvat_approx_position(samvat_approx text,
  out earliest numeric, out latest numeric, out solid_from numeric, out solid_to numeric)
language plpgsql immutable strict set search_path = public as $$
declare
  b record;
begin
  if samvat_approx !~ '^[\[]?[0-9X]{4}[~?%]?(([,/]|\.\.)[0-9X]{4}[~?%]?)*[\]]?$' then
    raise exception 'not a year-level Samvat expression: "%"', samvat_approx using errcode = '22007';
  end if;
  b := kg_edtf_bounds(samvat_approx);
  earliest := extract(year from b.earliest);
  latest := extract(year from b.latest) + 1;
  if b.solid_from is not null then
    solid_from := extract(year from b.solid_from) + 1;
    solid_to := extract(year from b.solid_to);
    if solid_from > solid_to then solid_from := null; solid_to := null; end if;
  end if;
end;
$$;

create table if not exists kg_dates (
  id            bigserial primary key,
  concept_id    bigint references kg_concepts (id) on delete cascade,   -- an event
  union_id      bigint references kg_unions (id) on delete cascade,
  point         text not null default 'when' check (point in ('when', 'start', 'end')),
  calendar      text not null default 'bikrami_lunar' check (calendar in ('bikrami_lunar', 'bikrami_solar')),
  samvat        int check (samvat between 1 and 3000),
  samvat_approx text,
  bk_month      int check (bk_month between 1 and 12),
  adhik         boolean not null default false,
  paksha        text check (paksha in ('sudi', 'vadi')),
  tithi         int check (tithi between 1 and 15),
  pravishte     int check (pravishte between 1 and 32),
  weekday       int check (weekday between 0 and 6),
  year_start    text check (year_start in ('chet', 'kartik', 'unknown')),
  month_system  text check (month_system in ('purnimanta', 'amanta', 'unknown')),
  as_written    text,                       -- the source's own words for the date
  date_key      text not null,              -- what makes two dates the same date (set by trigger)
  earliest      numeric,                    -- derived Samvat positions (see above), never typed
  latest        numeric,
  solid_from    numeric,
  solid_to      numeric,
  source_id     text not null references kg_sources (source_id) on delete cascade,
  passage_id    text references kg_passages (passage_id) on delete cascade,
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  check (num_nonnulls(concept_id, union_id) = 1),
  check (num_nonnulls(samvat, samvat_approx) = 1),
  check (samvat_approx is null or num_nonnulls(bk_month, paksha, tithi, pravishte) = 0),
  check (calendar = 'bikrami_lunar' or (paksha is null and tithi is null and not adhik)),
  check (calendar = 'bikrami_solar' or pravishte is null),
  check ((tithi is null) = (paksha is null)),
  check ((tithi is null) or bk_month is not null),
  check ((pravishte is null) or bk_month is not null),
  unique nulls not distinct (concept_id, union_id, point, date_key, source_id, passage_id)
);
create index if not exists kg_dates_concept_idx on kg_dates (concept_id) where concept_id is not null;
create index if not exists kg_dates_union_idx on kg_dates (union_id) where union_id is not null;
create index if not exists kg_dates_range_idx on kg_dates (earliest, latest);

-- Keeps a date's key and positions in step with what it holds.
create or replace function kg_dates_derive() returns trigger
language plpgsql
set search_path = public
as $$
declare
  b record;
begin
  new.date_key := case
    when new.samvat_approx is not null then 'approx:' || new.samvat_approx
    else concat_ws(':', new.calendar, new.samvat, coalesce(new.bk_month::text, '-'), case when new.adhik then 'adhik' end,
                   coalesce(new.paksha, '-'), coalesce(new.tithi::text, '-'), coalesce(new.pravishte::text, '-'),
                   coalesce(new.year_start, 'unknown'), coalesce(new.month_system, 'unknown'))
  end;
  if new.samvat_approx is not null then
    b := kg_samvat_approx_position(new.samvat_approx);
    new.earliest := b.earliest; new.latest := b.latest; new.solid_from := b.solid_from; new.solid_to := b.solid_to;
  else
    b := kg_samvat_position(new.samvat, new.bk_month, new.paksha, new.tithi, new.pravishte,
                            coalesce(new.year_start, 'unknown'), coalesce(new.month_system, 'unknown'));
    new.earliest := round(b.earliest, 4); new.latest := round(b.latest, 4);
    new.solid_from := case when b.solid then round(b.earliest, 4) end;
    new.solid_to := case when b.solid then round(b.latest, 4) end;
  end if;
  return new;
end;
$$;
drop trigger if exists kg_dates_derive on kg_dates;
create trigger kg_dates_derive before insert or update on kg_dates
  for each row execute function kg_dates_derive();

-- How a date reads: "Poh sudi 7, Samvat 1723", "23 Poh, Samvat 1723", "c. Samvat 1670",
-- "Samvat 1631–1638", "Samvat 1693 or 1694".
create or replace function kg_date_label(d kg_dates) returns text
language plpgsql stable set search_path = public as $$
declare
  a text := d.samvat_approx;
begin
  if a is not null then
    return case
      when a ~ '^\[.*\.\..*\]$' then 'some time in Samvat ' || replace(btrim(a, '[]'), '..', '–')
      when a ~ '^\[.*\]$' then 'Samvat ' || replace(btrim(a, '[]'), ',', ' or ')
      when a ~ '/' then 'Samvat ' || replace(a, '/', '–')
      when a ~ '~$' then 'c. Samvat ' || rtrim(a, '~')
      when a ~ '\?$' then 'Samvat ' || rtrim(a, '?') || '?'
      when a ~ 'X' then 'Samvat ' || replace(a, 'X', '0') || 's'
      else 'Samvat ' || a
    end;
  end if;
  return concat_ws(', ',
    nullif(concat_ws(' ',
      case when d.calendar = 'bikrami_solar' then d.pravishte::text end,
      case when d.adhik then 'Adhik' end,
      (array['Chet', 'Vaisakh', 'Jeth', 'Harh', 'Savan', 'Bhadon', 'Assu', 'Katak', 'Maghar', 'Poh', 'Magh', 'Phaggan'])[d.bk_month],
      d.paksha, d.tithi::text), ''),
    'Samvat ' || d.samvat);
end;
$$;

-- An event's dates read together: its "when" dates, or "from ... to ..." for its start and end.
create or replace function kg_event_date_label(p_concept bigint) returns text
language sql stable set search_path = public as $$
  select coalesce(
    nullif(concat_ws(' ',
      'from ' || (select string_agg(distinct kg_date_label(d), ' / ') from kg_dates d
                   where d.concept_id = p_concept and d.point = 'start' and d.review_status <> 'rejected'),
      'to ' || (select string_agg(distinct kg_date_label(d), ' / ') from kg_dates d
                 where d.concept_id = p_concept and d.point = 'end' and d.review_status <> 'rejected')), ''),
    (select string_agg(distinct kg_date_label(d), '; ') from kg_dates d
      where d.concept_id = p_concept and d.point = 'when' and d.review_status <> 'rejected'))
$$;

-- ── Type triggers ─────────────────────────────────────────────────────────────────────────────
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
      perform kg_require_type(new.person_id, 'person', 'kg_event_participants.person_id');
    when 'kg_event_places' then
      perform kg_require_type(new.event_id, 'event', 'kg_event_places.event_id');
      perform kg_require_type(new.place_id, 'place', 'kg_event_places.place_id');
    when 'kg_dates' then
      if new.concept_id is not null then perform kg_require_type(new.concept_id, 'event', 'kg_dates.concept_id'); end if;
  end case;
  return new;
end;
$$;
do $$
declare
  t text;
begin
  foreach t in array array['kg_places', 'kg_events', 'kg_union_members', 'kg_union_children',
                           'kg_event_participants', 'kg_event_places', 'kg_dates'] loop
    execute format('drop trigger if exists %I on %I', t || '_types', t);
    execute format('create trigger %I before insert or update on %I for each row execute function kg_people_check_types()',
                   t || '_types', t);
  end loop;
end;
$$;

-- ── Lifespans ─────────────────────────────────────────────────────────────────────────────────
-- A person's life runs from their birth event to their death event (role 'subject').
create or replace view kg_person_lifespans with (security_invoker = on) as
select p.person_id,
       min(d.earliest) filter (where e.event_type = 'birth') as birth_earliest,
       max(d.latest)   filter (where e.event_type = 'birth') as birth_latest,
       min(d.earliest) filter (where e.event_type = 'death') as death_earliest,
       max(d.latest)   filter (where e.event_type = 'death') as death_latest
  from kg_event_participants p
  join kg_events e on e.concept_id = p.event_id
  join kg_dates d on d.concept_id = e.concept_id
 where p.role = 'subject' and e.event_type in ('birth', 'death')
   and p.review_status <> 'rejected' and e.review_status <> 'rejected' and d.review_status <> 'rejected'
 group by p.person_id;

-- How a person's birth or death reads, from their birth or death event's dates.
create or replace function kg_person_life_label(p_person bigint, p_kind text) returns text
language sql stable set search_path = public as $$
  select string_agg(distinct kg_event_date_label(e.concept_id), '; ')
    from kg_event_participants p join kg_events e on e.concept_id = p.event_id
   where p.person_id = p_person and p.role = 'subject' and e.event_type = p_kind
     and p.review_status <> 'rejected' and e.review_status <> 'rejected'
$$;

-- ── Siblings ──────────────────────────────────────────────────────────────────────────────────
-- Worked out from unions, ignoring rejected claims and merged-away unions:
--   full     children of the same named union, or both have a named union with two known parents
--            and their known parents are the same
--   half     both have such a union, they share a parent, and their parents differ
--   unknown  linked only through a placeholder, or one side's parentage is incomplete
create or replace function kg_siblings(p_slug text)
returns table (slug text, label text, kind text, via_unions bigint[])
language sql stable
set search_path = public
as $$
  with me as (select id from kg_concepts where kg_concepts.slug = p_slug),
  kids as (
    select k.union_id, k.child_id, u.is_placeholder
      from kg_union_children k join kg_unions u on u.id = k.union_id
     where k.review_status <> 'rejected' and u.merged_into is null),
  members as (
    select m.union_id, m.person_id
      from kg_union_members m join kg_unions u on u.id = m.union_id
     where m.review_status <> 'rejected' and u.merged_into is null),
  parents as (
    select k.child_id, array_agg(distinct m.person_id order by m.person_id) as ps
      from kids k join members m on m.union_id = k.union_id
     group by k.child_id),
  complete as (
    select distinct k.child_id
      from kids k
     where not k.is_placeholder
       and (select count(distinct m.person_id) from members m where m.union_id = k.union_id) >= 2),
  linked as (
    select o.child_id as other, k.union_id
      from kids k join me on k.child_id = me.id
      join kids o on o.union_id = k.union_id and o.child_id <> me.id
    union
    select op.child_id, null
      from parents mp join me on mp.child_id = me.id
      join parents op on op.child_id <> me.id and op.ps && mp.ps)
  select s.slug, s.label,
         case
           when exists (select 1 from kids a join kids b on b.union_id = a.union_id
                         where a.child_id = me.id and b.child_id = s.id and not a.is_placeholder) then 'full'
           when exists (select 1 from complete where child_id = me.id)
            and exists (select 1 from complete where child_id = s.id)
            and (select ps from parents where child_id = me.id) && (select ps from parents where child_id = s.id)
             then case when (select ps from parents where child_id = me.id) = (select ps from parents where child_id = s.id)
                       then 'full' else 'half' end
           else 'unknown'
         end,
         coalesce(array_agg(distinct l.union_id) filter (where l.union_id is not null), '{}')
    from linked l
    join kg_concepts s on s.id = l.other
    cross join me
   group by s.id, s.slug, s.label, me.id
   order by s.slug;
$$;

-- ── Merging unions ────────────────────────────────────────────────────────────────────────────
-- Folds one union (usually a placeholder) into another: its member, child and date claims move
-- with their sources, passages, provenance and review status unchanged. A claim the target already
-- has from the same source and passage is an exact duplicate: it is dropped (an approval on it
-- carries over). The old union stays, marked merged_into, so links to it still resolve. Returns
-- the number of claims moved.
create or replace function kg_merge_union(p_from bigint, p_into bigint) returns int
language plpgsql
set search_path = public
as $$
declare
  f       kg_unions;
  t       kg_unions;
  moved   int := 0;
  dropped int := 0;
  n       int;
begin
  if p_from = p_into then
    raise exception 'cannot merge union % into itself', p_from;
  end if;
  select * into f from kg_unions where id = p_from for update;
  select * into t from kg_unions where id = p_into for update;
  if f.id is null or t.id is null then
    raise exception 'no union % or %', p_from, p_into;
  end if;
  if f.merged_into is not null then
    raise exception 'union % is already merged into %', p_from, f.merged_into;
  end if;
  if t.merged_into is not null then
    raise exception 'union % was merged into %; merge into that instead', p_into, t.merged_into;
  end if;

  -- members
  update kg_union_members x set review_status = 'approved'
    from kg_union_members m
   where m.union_id = p_from and x.union_id = p_into and x.person_id = m.person_id and x.source_id = m.source_id
     and x.passage_id is not distinct from m.passage_id and m.review_status = 'approved';
  delete from kg_union_members m
   where m.union_id = p_from
     and exists (select 1 from kg_union_members x where x.union_id = p_into and x.person_id = m.person_id
                    and x.source_id = m.source_id and x.passage_id is not distinct from m.passage_id);
  get diagnostics n = row_count; dropped := dropped + n;
  update kg_union_members set union_id = p_into where union_id = p_from;
  get diagnostics n = row_count; moved := moved + n;

  -- children
  update kg_union_children x set review_status = 'approved'
    from kg_union_children m
   where m.union_id = p_from and x.union_id = p_into and x.child_id = m.child_id and x.source_id = m.source_id
     and x.passage_id is not distinct from m.passage_id and m.review_status = 'approved';
  delete from kg_union_children m
   where m.union_id = p_from
     and exists (select 1 from kg_union_children x where x.union_id = p_into and x.child_id = m.child_id
                    and x.source_id = m.source_id and x.passage_id is not distinct from m.passage_id);
  get diagnostics n = row_count; dropped := dropped + n;
  update kg_union_children set union_id = p_into where union_id = p_from;
  get diagnostics n = row_count; moved := moved + n;

  -- dates
  delete from kg_dates m
   where m.union_id = p_from
     and exists (select 1 from kg_dates x where x.union_id = p_into and x.date_key = m.date_key
                    and x.source_id = m.source_id and x.passage_id is not distinct from m.passage_id);
  get diagnostics n = row_count; dropped := dropped + n;
  update kg_dates set union_id = p_into where union_id = p_from;
  get diagnostics n = row_count; moved := moved + n;

  update kg_unions set merged_into = p_into where id = p_from;
  insert into kg_union_merges (from_union, into_union, moved, dropped) values (p_from, p_into, moved, dropped);
  return moved;
end;
$$;

-- ── Time window ───────────────────────────────────────────────────────────────────────────────
-- Everything whose dates overlap [p_from, p_to], in Samvat years: events, people (birth to death)
-- and unions. earliest/latest are what the dates say (null when unknown); solid_from/solid_to the
-- certain part (an exact day, or the middle of a start-to-end span). For filtering only, a life
-- with one end missing is assumed to last at most 110 years. Undated items come back flagged,
-- unless p_include_undated is false.
create or replace function kg_in_window(p_from numeric, p_to numeric, p_include_undated boolean default true)
returns table (kind text, id bigint, slug text, label text, event_type text, earliest numeric, latest numeric,
               solid_from numeric, solid_to numeric, undated boolean, sources int, disputed boolean, date_label text)
language sql stable
set search_path = public
as $$
  with d as (
    select concept_id, union_id,
           min(earliest) as lo, max(latest) as hi,
           case when bool_or(point = 'start') and bool_or(point = 'end')
                then max(latest) filter (where point = 'start') else min(solid_from) end as sf,
           case when bool_or(point = 'start') and bool_or(point = 'end')
                then min(earliest) filter (where point = 'end') else max(solid_to) end as st,
           count(distinct source_id)::int as sources,
           count(distinct date_key) filter (where point = 'when') > 1
             or count(distinct date_key) filter (where point = 'start') > 1
             or count(distinct date_key) filter (where point = 'end') > 1 as disputed
      from kg_dates
     where review_status <> 'rejected'
     group by concept_id, union_id),
  items as (
    select 'event' as kind, c.id, c.slug, c.label, e.event_type, d.lo, d.hi,
           case when d.sf <= d.st then d.sf end as sf, case when d.sf <= d.st then d.st end as st,
           d.lo is null as undated, coalesce(d.sources, 0) as sources, coalesce(d.disputed, false) as disputed,
           d.lo as f_lo, d.hi as f_hi, kg_event_date_label(c.id) as date_label
      from kg_events e join kg_concepts c on c.id = e.concept_id
      left join d on d.concept_id = c.id
     where e.review_status <> 'rejected'
    union all
    select 'person', c.id, c.slug, c.label, null, l.birth_earliest, l.death_latest, l.birth_latest, l.death_earliest,
           l.birth_earliest is null and l.death_latest is null, 0, false,
           coalesce(l.birth_earliest, l.death_earliest - 110),
           coalesce(l.death_latest, l.birth_latest + 110), null
      from kg_concepts c left join kg_person_lifespans l on l.person_id = c.id
     where c.type = 'person' and c.review_status <> 'rejected'
    union all
    select 'union', u.id, coalesce(u.key, 'union-' || u.id),
           coalesce((select string_agg(distinct p.label, ' + ') from kg_union_members m join kg_concepts p on p.id = m.person_id
                      where m.union_id = u.id and m.review_status <> 'rejected'), '?'),
           null, d.lo, d.hi, d.sf, d.st, d.lo is null, coalesce(d.sources, 0), coalesce(d.disputed, false),
           d.lo, d.hi, null
      from kg_unions u left join d on d.union_id = u.id
     where u.merged_into is null)
  select kind, id, slug, label, event_type, lo, hi, sf, st, undated, sources, disputed, date_label
    from items
   where (undated and p_include_undated)
      or (not undated and coalesce(f_lo, -1e9) <= p_to and coalesce(f_hi, 1e9) >= p_from)
   order by coalesce(lo, hi) nulls last, kind, slug;
$$;

-- ── Who's who ─────────────────────────────────────────────────────────────────────────────────
-- A person, their edges one step out (partners and children by union, parents, siblings,
-- associations, events) and the passages that mention them. Edges carry how many sources make
-- them, so a view can say "sources differ". Null for an unknown slug.
create or replace function kg_whos_who(p_slug text) returns jsonb
language plpgsql stable
set search_path = public
as $$
declare
  me kg_concepts;
begin
  select * into me from kg_concepts where slug = p_slug;
  if not found then
    return null;
  end if;
  return jsonb_build_object(
    'person', jsonb_build_object(
      'id', me.id, 'slug', me.slug, 'label', me.label, 'type', me.type, 'notes', me.notes,
      'provenance', me.provenance, 'review_status', me.review_status,
      'labels', (select coalesce(jsonb_agg(jsonb_build_object('label', l.label, 'kind', l.kind, 'variety', l.variety)
                                           order by l.kind, l.label), '[]')
                   from kg_concept_labels l where l.concept_id = me.id)),
    'lifespan', (select jsonb_build_object('earliest', l.birth_earliest, 'birth_latest', l.birth_latest,
                                           'death_earliest', l.death_earliest, 'latest', l.death_latest,
                                           'birth_label', kg_person_life_label(me.id, 'birth'),
                                           'death_label', kg_person_life_label(me.id, 'death'))
                   from kg_person_lifespans l where l.person_id = me.id),
    'unions', (
      select coalesce(jsonb_agg(obj order by ord nulls last, uid), '[]') from (
        select u.id as uid,
               (select min(m.union_order) from kg_union_members m where m.union_id = u.id and m.person_id = me.id) as ord,
               jsonb_build_object(
                 'id', u.id, 'key', u.key, 'is_placeholder', u.is_placeholder,
                 'order', (select min(m.union_order) from kg_union_members m where m.union_id = u.id and m.person_id = me.id),
                 'partners', (select coalesce(jsonb_agg(jsonb_build_object('slug', c.slug, 'label', c.label, 'sources', x.n)
                                                        order by c.slug), '[]')
                                from (select person_id, count(*)::int as n from kg_union_members
                                       where union_id = u.id and person_id <> me.id and review_status <> 'rejected'
                                       group by person_id) x join kg_concepts c on c.id = x.person_id),
                 'children', (select coalesce(jsonb_agg(jsonb_build_object('slug', c.slug, 'label', c.label,
                                                                           'birth_order', x.o, 'sources', x.n)
                                                        order by x.o nulls last, c.slug), '[]')
                                from (select child_id, min(birth_order) as o, count(*)::int as n from kg_union_children
                                       where union_id = u.id and review_status <> 'rejected' group by child_id) x
                                join kg_concepts c on c.id = x.child_id),
                 'dates', (select coalesce(jsonb_agg(jsonb_build_object('point', d.point, 'label', kg_date_label(d), 'as_written', d.as_written,
                                                     'earliest', d.earliest, 'latest', d.latest, 'source_id', d.source_id)
                                                     order by d.earliest), '[]')
                             from kg_dates d where d.union_id = u.id and d.review_status <> 'rejected')) as obj
          from kg_unions u
         where u.merged_into is null
           and exists (select 1 from kg_union_members m where m.union_id = u.id and m.person_id = me.id
                          and m.review_status <> 'rejected')) t),
    'parents', (
      select coalesce(jsonb_agg(obj order by uid), '[]') from (
        select u.id as uid,
               jsonb_build_object(
                 'id', u.id, 'key', u.key, 'is_placeholder', u.is_placeholder,
                 'members', (select coalesce(jsonb_agg(jsonb_build_object('slug', c.slug, 'label', c.label, 'sources', x.n)
                                                       order by c.slug), '[]')
                               from (select person_id, count(*)::int as n from kg_union_members
                                      where union_id = u.id and review_status <> 'rejected' group by person_id) x
                               join kg_concepts c on c.id = x.person_id)) as obj
          from kg_unions u
         where u.merged_into is null
           and exists (select 1 from kg_union_children k where k.union_id = u.id and k.child_id = me.id
                          and k.review_status <> 'rejected')) t),
    'siblings', (select coalesce(jsonb_agg(jsonb_build_object('slug', s.slug, 'label', s.label, 'kind', s.kind)
                                           order by s.slug), '[]')
                   from kg_siblings(p_slug) s),
    'associations', (
      select coalesce(jsonb_agg(jsonb_build_object('slug', c.slug, 'label', c.label, 'concept_type', c.type,
                                                   'type', x.type, 'direction', x.dir, 'sources', x.n,
                                                   'relation', case when x.dir = 'out' then rt.label else rt.inverse_label end,
                                                   'category', rt.category, 'symmetric', rt.is_symmetric,
                                                   'review_status', x.statuses)
                                order by rt.category, x.type, c.slug), '[]')
        from (select r.to_concept as other, r.type, 'out' as dir, count(*)::int as n,
                     array_agg(distinct r.review_status) as statuses
                from kg_relations r where r.from_concept = me.id and r.review_status <> 'rejected'
               group by r.to_concept, r.type
              union all
              select r.from_concept, r.type, 'in', count(*)::int, array_agg(distinct r.review_status)
                from kg_relations r where r.to_concept = me.id and r.review_status <> 'rejected'
               group by r.from_concept, r.type) x
        join kg_concepts c on c.id = x.other
        join kg_relation_types rt on rt.code = x.type),
    'events', (
      select coalesce(jsonb_agg(jsonb_build_object(
                'slug', c.slug, 'label', c.label, 'event_type', e.event_type, 'role', p.role,
                'earliest', w.earliest, 'latest', w.latest, 'date_label', w.label,
                'place', (select jsonb_build_object('slug', pl.slug, 'label', pl.label, 'lat', kp.lat, 'lng', kp.lng)
                            from kg_event_places ep join kg_concepts pl on pl.id = ep.place_id
                            left join kg_places kp on kp.concept_id = pl.id
                           where ep.event_id = c.id and ep.review_status <> 'rejected'
                           order by ep.id limit 1))
             order by w.earliest nulls last, c.slug), '[]')
        from (select distinct on (event_id, role) event_id, role from kg_event_participants
               where person_id = me.id and review_status <> 'rejected' order by event_id, role) p
        join kg_concepts c on c.id = p.event_id
        join kg_events e on e.concept_id = c.id
        left join lateral (select min(d.earliest) as earliest, max(d.latest) as latest,
                                  kg_event_date_label(c.id) as label from kg_dates d
                            where d.concept_id = c.id and d.review_status <> 'rejected') w on true
       where e.review_status <> 'rejected'),
    'passages', (
      select coalesce(jsonb_agg(jsonb_build_object('passage_id', x.passage_id, 'source_id', x.source_id,
                                                   'title', x.title, 'person', x.person, 'text', x.text,
                                                   'locator', x.locator)
                                order by x.source_id, x.ord), '[]')
        from (select distinct p.passage_id, p.source_id, s.title, s.person, p.text, p.locator, p.ord
                from kg_mentions m join kg_passages p on p.passage_id = m.passage_id
                join kg_sources s on s.source_id = p.source_id
               where m.concept_id = me.id and m.review_status <> 'rejected'
               order by p.source_id, p.ord limit 50) x));
end;
$$;

-- ── Everything the views draw ─────────────────────────────────────────────────────────────────
-- People, live unions, places, events and person-to-person relations in one call, for the tree,
-- timeline and map. Rejected claims are left out; unreviewed ones are in, with their status.
create or replace function kg_people_graph() returns jsonb
language sql stable
set search_path = public
as $$
  with win as (select * from kg_in_window(-1e9, 1e9, true) where kind = 'event')
  select jsonb_build_object(
    'people', (
      select coalesce(jsonb_agg(jsonb_build_object(
               'id', c.id, 'slug', c.slug, 'label', c.label, 'review_status', c.review_status,
               'translit', (select l.label from kg_concept_labels l where l.concept_id = c.id and l.kind = 'transliteration'
                             order by l.label limit 1),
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

-- ── Access: curator only ──────────────────────────────────────────────────────────────────────
alter table kg_places             enable row level security;
alter table kg_events             enable row level security;
alter table kg_unions             enable row level security;
alter table kg_union_members      enable row level security;
alter table kg_union_children     enable row level security;
alter table kg_union_merges       enable row level security;
alter table kg_event_participants enable row level security;
alter table kg_event_places       enable row level security;
alter table kg_dates              enable row level security;
alter table kg_relation_types     enable row level security;
revoke all on kg_relation_types, kg_places, kg_events, kg_unions, kg_union_members, kg_union_children, kg_union_merges,
              kg_event_participants, kg_event_places, kg_dates, kg_person_lifespans
  from anon, authenticated;
revoke all on sequence kg_unions_id_seq, kg_union_members_id_seq, kg_union_children_id_seq, kg_union_merges_id_seq,
                       kg_event_participants_id_seq, kg_event_places_id_seq, kg_dates_id_seq
  from anon, authenticated;
revoke execute on function kg_require_type(bigint, text, text), kg_people_check_types(),
                           kg_dates_derive(),
                           kg_samvat_position(int, int, text, int, int, text, text), kg_samvat_approx_position(text),
                           kg_date_label(kg_dates), kg_event_date_label(bigint), kg_person_life_label(bigint, text),
                          
                           kg_edtf_point(text), kg_edtf_bounds(text), kg_edtf_earliest(text), kg_edtf_latest(text),
                           kg_edtf_solid_from(text), kg_edtf_solid_to(text),
                           kg_siblings(text), kg_merge_union(bigint, bigint), kg_in_window(numeric, numeric, boolean),
                           kg_whos_who(text), kg_people_graph()
  from public, anon, authenticated;
grant execute on function kg_require_type(bigint, text, text),
                          kg_samvat_position(int, int, text, int, int, text, text), kg_samvat_approx_position(text),
                           kg_date_label(kg_dates), kg_event_date_label(bigint), kg_person_life_label(bigint, text),
                          kg_edtf_point(text), kg_edtf_bounds(text), kg_edtf_earliest(text), kg_edtf_latest(text),
                          kg_edtf_solid_from(text), kg_edtf_solid_to(text),
                          kg_siblings(text), kg_merge_union(bigint, bigint), kg_in_window(numeric, numeric, boolean),
                          kg_whos_who(text), kg_people_graph()
  to service_role;

notify pgrst, 'reload schema';
