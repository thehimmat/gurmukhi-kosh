-- 095: one kosh, tagged along separate dimensions (docs/adr/001-one-kosh-tagged-dimensions.md).
--
-- Every word lives in one kosh. Instead of splitting it into "Gurbani" / "Panjabi" / "Braj" kosh,
-- each attestation is described along dimensions that are filled only from a source or a curator's
-- assertion, never guessed:
--
--   where found      lines / word_occurrences (unchanged)
--   standing         sources.standing (new): the text's place in the tradition, finer than tier
--   language variety language_variety_claims (new), at work / shabad / line / occurrence scope
--   date             date_claims (new), at work / shabad scope
--   etymology        etymology (unchanged table): rows already carry provenance; this attributes
--                    the Mahan Kosh pipeline's rows to Mahan Kosh and marks heuristic gloss lookups
--
-- And reserves the paradigm layer (stretch goal): paradigm_classes, lexemes.paradigm_class.
--
-- Retroactive: standing for the seven existing corpora; etymology source_code/lookup_basis for the
-- existing rule_derived rows. Language and date claims start EMPTY: their first values are the
-- curator's to confirm (the PR lists proposals), loaded in a later migration.

-- ── Standing ────────────────────────────────────────────────────────────────────────────────────
-- tier stays as the coarse filter the apps already use; standing refines it and must agree with it:
--   gurbani                              ⇔ tier gurbani
--   kirtan_approved, sikh_literature     ⇔ tier historical
--   commentary, lexicon, reference       ⇔ tier reference
-- kirtan_approved: the compositions the Sikh Rehat Maryada permits in kirtan besides Gurbani
-- (Bhai Gurdas, Bhai Nand Lal). Every new source must name its standing.

alter table sources add column if not exists standing text;

update sources s set standing = v.standing
from (values
  ('sggs_banidb_v2',         'gurbani'),
  ('dasam_banidb_v2',        'gurbani'),
  ('sarbloh_budha_dal',      'gurbani'),
  ('bhai_gurdas_banidb_v2',  'kirtan_approved'),
  ('nand_lal_ghazals',       'kirtan_approved'),
  ('gurdas_singh_vaar_2008', 'sikh_literature'),
  ('gur_sobha_iss',          'sikh_literature')
) v(code, standing)
where s.code = v.code and s.standing is null;

alter table sources drop constraint if exists sources_standing_check;
alter table sources drop constraint if exists sources_standing_tier_check;
alter table sources
  alter column standing set not null,
  add constraint sources_standing_check check (standing in
    ('gurbani', 'kirtan_approved', 'sikh_literature', 'commentary', 'lexicon', 'reference')),
  add constraint sources_standing_tier_check check (
       (tier = 'gurbani'    and standing = 'gurbani')
    or (tier = 'historical' and standing in ('kirtan_approved', 'sikh_literature'))
    or (tier = 'reference'  and standing in ('commentary', 'lexicon', 'reference')));

-- Older source migrations (071, 078) insert with "on conflict (code) do nothing" and no standing;
-- Postgres checks NOT NULL before the conflict, so re-running one would fail. An insert that names
-- an existing code takes that row's standing; a new source with none still fails.
create or replace function sources_keep_standing()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.standing is null then
    new.standing := (select standing from sources where code = new.code);
  end if;
  return new;
end;
$$;

drop trigger if exists sources_keep_standing on sources;
create trigger sources_keep_standing
  before insert on sources
  for each row execute function sources_keep_standing();

revoke execute on function sources_keep_standing() from public, anon, authenticated;

-- ── Language varieties (controlled vocabulary) ──────────────────────────────────────────────────
-- "Variety" rather than "language": several of these are registers or literary idioms (Sant Bhasha,
-- Sahaskriti, Gatha), not separate languages. Absence of a claim means unknown; there is no
-- 'uncertain' value. Add rows as new material needs them.

create table if not exists language_varieties (
  code  text primary key check (code ~ '^[a-z][a-z_]*$'),
  name  text not null,
  notes text
);

insert into language_varieties (code, name, notes) values
  ('old_panjabi',    'Old Panjabi',    null),
  ('lahndi',         'Lahndi',         'Western Panjabi'),
  ('sant_bhasha',    'Sant Bhasha',    'The shared north Indian devotional idiom'),
  ('braj',           'Braj',           null),
  ('sahaskriti',     'Sahaskriti',     'Sanskrit-styled verse, not Sanskrit proper'),
  ('gatha',          'Gatha',          null),
  ('persian',        'Persian',        null),
  ('arabic',         'Arabic',         null),
  ('sanskrit',       'Sanskrit',       null),
  ('prakrit',        'Prakrit',        null),
  ('apabhramsha',    'Apabhramsha',    null),
  ('hindustani',     'Hindustani',     null),
  ('hindi',          'Hindi',          null),
  ('urdu',           'Urdu',           null),
  ('modern_panjabi', 'Modern Panjabi', null),
  ('english',        'English',        null)
on conflict (code) do nothing;

alter table language_varieties enable row level security;
drop policy if exists "public read language_varieties" on language_varieties;
create policy "public read language_varieties" on language_varieties for select using (true);

-- ── Claims ──────────────────────────────────────────────────────────────────────────────────────
-- A claim is either cited (provenance 'imported', citation given) or asserted by the curator
-- (provenance 'human_verified', citation optional). Nothing computed, rule-derived or AI-drafted.
-- Several claims may cover one scope (a mixed text; or sources that disagree): both are kept.

create table if not exists language_variety_claims (
  id            bigserial primary key,
  source_fk     bigint not null references sources (id) on delete cascade,
  scope         text   not null check (scope in ('work', 'shabad', 'line', 'occurrence')),
  shabad_id     int    references shabads (id) on delete cascade,
  line_id       bigint references lines (id) on delete cascade,
  occurrence_id bigint references word_occurrences (id) on delete cascade,
  variety       text   not null references language_varieties (code),
  provenance    text   not null check (provenance in ('imported', 'human_verified')),
  citation      text,
  notes         text,
  created_at    timestamptz not null default now(),
  check (provenance = 'human_verified' or citation is not null),
  check (
       (scope = 'work'       and shabad_id is null     and line_id is null     and occurrence_id is null)
    or (scope = 'shabad'     and shabad_id is not null and line_id is null     and occurrence_id is null)
    or (scope = 'line'       and line_id is not null   and occurrence_id is null)
    or (scope = 'occurrence' and occurrence_id is not null))
);

create index if not exists language_variety_claims_source on language_variety_claims (source_fk);
create index if not exists language_variety_claims_shabad on language_variety_claims (shabad_id) where shabad_id is not null;
create index if not exists language_variety_claims_line   on language_variety_claims (line_id)   where line_id is not null;
create index if not exists language_variety_claims_occ    on language_variety_claims (occurrence_id) where occurrence_id is not null;

create table if not exists date_claims (
  id          bigserial primary key,
  source_fk   bigint not null references sources (id) on delete cascade,
  scope       text   not null check (scope in ('work', 'shabad')),
  shabad_id   int    references shabads (id) on delete cascade,
  year_from   int    not null,             -- CE; a single year is year_from = year_to
  year_to     int    not null,
  event       text   not null default 'composition'
              check (event in ('composition', 'compilation', 'manuscript', 'edition')),
  provenance  text   not null check (provenance in ('imported', 'human_verified')),
  citation    text,
  notes       text,
  created_at  timestamptz not null default now(),
  check (year_from <= year_to),
  check (provenance = 'human_verified' or citation is not null),
  check ((scope = 'work' and shabad_id is null) or (scope = 'shabad' and shabad_id is not null))
);

create index if not exists date_claims_source on date_claims (source_fk);

alter table language_variety_claims enable row level security;
alter table date_claims enable row level security;
drop policy if exists "public read language_variety_claims" on language_variety_claims;
create policy "public read language_variety_claims" on language_variety_claims
  for select using (source_code_is_public(source_fk));
drop policy if exists "public read date_claims" on date_claims;
create policy "public read date_claims" on date_claims
  for select using (source_code_is_public(source_fk));

-- ── Etymology: attribute and mark what the Mahan Kosh pipeline wrote ────────────────────────────
-- pipeline/etymology/ingest.ts reads origin language and root from Mahan Kosh's printed markers
-- (sourced), then looks the root up: Monier-Williams by exact headword, Steingass/Platts by choosing
-- among homographs by edit distance (a heuristic). The origin claim is Mahan Kosh's; the chosen
-- gloss is ours, and only the exact lookup is deterministic.

alter table etymology add column if not exists lookup_basis text;
alter table etymology drop constraint if exists etymology_lookup_basis_check;
alter table etymology add constraint etymology_lookup_basis_check
  check (lookup_basis in ('exact_headword', 'heuristic_homograph'));

update etymology set lookup_basis = case
    when derivation_note like 'Monier-Williams:%' then 'exact_headword'
    when derivation_note like 'Steingass:%' or derivation_note like 'Platts:%' then 'heuristic_homograph'
  end
 where provenance = 'rule_derived' and lookup_basis is null and derivation_note is not null;

update etymology set source_code = 'mahan_kosh'
 where provenance = 'rule_derived' and source_code is null;

-- ── Paradigm layer (reserved; stretch goal) ─────────────────────────────────────────────────────
-- A lemma assigned a class can have its forms generated by rule into words (in_corpus = false) and
-- word_forms (provenance 'rule_derived', rule_code naming the paradigm). Classes are per variety,
-- since Braj and Gurbani endings differ, and each cites its grammar (Shackle, Sahib Singh).

create table if not exists paradigm_classes (
  code     text primary key check (code ~ '^[a-z0-9_]+$'),
  variety  text not null references language_varieties (code),
  title    text not null,
  citation text not null,
  notes    text
);

alter table paradigm_classes enable row level security;
drop policy if exists "public read paradigm_classes" on paradigm_classes;
create policy "public read paradigm_classes" on paradigm_classes for select using (true);

alter table lexemes add column if not exists paradigm_class text;
alter table lexemes drop constraint if exists lexemes_paradigm_class_fkey;
alter table lexemes add constraint lexemes_paradigm_class_fkey
  foreign key (paradigm_class) references paradigm_classes (code);

notify pgrst, 'reload schema';
