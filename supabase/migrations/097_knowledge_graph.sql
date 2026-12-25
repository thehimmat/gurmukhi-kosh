-- 097: the knowledge graph (design: "Theme Knowledge Graph: Design Plan",
-- https://claude.ai/artifact/QSrqziyerhkJUASgUnPMEo).
--
-- Themes and entities across Sikhi, Gurbani and Indic thought, built from the katha and scan
-- pipelines. Four layers:
--
--   sources, passages  what was said or written, where: one row per recording or scanned work, and
--                      per passage, loaded from the pipelines' passage files
--                      (katha-transcripts tools/passages/SPEC.md, scan-text-layer docs/PASSAGES.md).
--                      Ids are the files' own, so a reload is an upsert.
--   concepts           typed things and ideas, labelled in every script. A concept is anchored in
--                      the original term; English is a label, never the definition.
--   mentions, claims   a passage mentions a concept; a passage makes a claim about a concept or a
--                      shabad (definition first; account, origin, purpose later).
--   relations, links   concept to concept, and claim to claim (who is informed by whom), each
--                      attributed and graded.
--
-- Joined to the lexical Kosh only through kg_lexeme_concepts: a word is not a concept. ਨਾਮੁ and ਨਾਉ
-- are separate lexemes that point at one concept; Vedantic nāma-japa is a separate concept joined
-- by close_to, never merged.
--
-- Rules carried from the design: nothing is guessed (unknown is null); every mention, claim,
-- relation and link carries the Kosh's provenance and review_status, so machine output starts
-- unreviewed; whether a divergence is a school or a distortion is the curator's alone, and the
-- table refuses anything else.
--
-- Named kg_* because passages and sources already exist (bani passages, 059; corpora, 001).
-- Curator-only like the scan tables (093): no grants, no policies; the curator reads through the
-- service role. The functions are the curator's query surface for the acceptance questions.
insert into source_rights (code, visibility, rights_status, notes) values
  ('knowledge_graph', 'curator', 'own',
   'Our knowledge graph over katha transcripts and scanned commentaries; the recordings and scans are not ours to publish')
on conflict (code) do nothing;

-- ── Concepts ──────────────────────────────────────────────────────────────────────────────────
create table if not exists kg_concept_types (
  code   text primary key check (code ~ '^[a-z][a-z_]*$'),
  parent text references kg_concept_types (code),
  name   text not null
);
insert into kg_concept_types (code, parent, name) values
  ('entity',      null,     'Entity'),
  ('idea',        null,     'Idea'),
  ('event',       null,     'Event'),
  ('person',      'entity', 'Person'),
  ('place',       'entity', 'Place'),
  ('animal',      'entity', 'Animal'),
  ('plant',       'entity', 'Plant'),
  ('object',      'entity', 'Object'),
  ('text',        'entity', 'Text'),
  ('institution', 'entity', 'Institution'),
  ('doctrine',    'idea',   'Doctrine'),
  ('practice',    'idea',   'Practice'),
  ('virtue',      'idea',   'Value or virtue'),
  ('vice',        'idea',   'Vice'),
  ('title',       'idea',   'Title or honorific'),
  ('epithet',     'idea',   'Name or epithet of the divine')
on conflict (code) do nothing;

create table if not exists kg_concepts (
  id                bigserial primary key,
  slug              text not null unique check (slug ~ '^[a-z0-9][a-z0-9-]*$'),
  type              text not null references kg_concept_types (code),
  label             text not null,          -- the original term, in its own script
  tradition         text check (tradition in
                      ('sikh', 'vedantic', 'yogic', 'puranic', 'bhakti', 'sufi', 'islamic', 'buddhist', 'jain', 'nath')),
  mahan_kosh_entry  bigint references dict_entries (id) on delete set null,  -- the seed, when seeded
  notes             text,
  provenance        text not null default 'human_verified'
                      check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status     text not null default 'unreviewed'
                      check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  created_at        timestamptz not null default now()
);
create index if not exists kg_concepts_type_idx on kg_concepts (type);

create table if not exists kg_concept_labels (
  concept_id bigint not null references kg_concepts (id) on delete cascade,
  label      text not null,
  variety    text references language_varieties (code),
  kind       text not null default 'alt' check (kind in ('preferred', 'alt', 'epithet')),
  primary key (concept_id, label)
);
create index if not exists kg_concept_labels_label_idx on kg_concept_labels (label);

-- The bridge from the lexical Kosh: a word (one spelling), a lexeme, or one dictionary sense
-- expresses a concept. Words are the common case: few lexemes are loaded today.
create table if not exists kg_lexeme_concepts (
  id            bigserial primary key,
  word_id       bigint references words (id) on delete cascade,
  lexeme_id     bigint references lexemes (id) on delete cascade,
  definition_id bigint references definitions (id) on delete cascade,
  concept_id    bigint not null references kg_concepts (id) on delete cascade,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  check (num_nonnulls(word_id, lexeme_id, definition_id) = 1),
  unique nulls not distinct (word_id, lexeme_id, definition_id, concept_id)
);
create index if not exists kg_lexeme_concepts_concept_idx on kg_lexeme_concepts (concept_id);

-- ── Sources and passages ──────────────────────────────────────────────────────────────────────
create table if not exists kg_sources (
  source_id       text primary key check (source_id ~ '^(katha|scan):[a-z0-9][a-z0-9_-]*$'),
  kind            text not null check (kind in ('katha', 'scan')),
  person          text,                    -- speaker (katha) or author (scan), as the file names them
  speaker_concept bigint references kg_concepts (id) on delete set null,  -- the person, for lineage
  work            text,
  title           text not null,
  date            date,                    -- when said or composed; never guessed
  date_basis      text,
  edition         text,                    -- printed edition, for scans
  school          text,
  language        text references language_varieties (code),
  tier            text not null check (tier in ('original', 'commentary')),
  raw             jsonb not null default '{}',
  pipeline        jsonb not null default '{}',
  loaded_at       timestamptz not null default now(),
  check (split_part(source_id, ':', 1) = kind),
  check ((date is null) = (date_basis is null))
);

create table if not exists kg_passages (
  passage_id     text primary key,
  source_id      text not null references kg_sources (source_id) on delete cascade,
  ord            int not null check (ord >= 0),
  tier           text not null check (tier in ('original', 'commentary', 'translation')),
  language       text references language_varieties (code),
  label          text,
  locator        jsonb not null,
  text           text not null check (text <> ''),
  text_hash      text not null check (text_hash ~ '^[0-9a-f]{12}$'),
  translation_of text,
  notes          jsonb not null default '[]',
  confidence     jsonb not null default '{}',
  sentences      jsonb not null default '[]',
  apparatus      jsonb,                    -- a scan translation's literal, context, nuances, doubts, terms
  loaded_at      timestamptz not null default now(),
  unique (source_id, passage_id),
  -- a translation names a passage of its own source, and only a translation names one
  foreign key (source_id, translation_of) references kg_passages (source_id, passage_id) on delete cascade,
  check ((tier = 'translation') = (translation_of is not null)),
  check (left(passage_id, length(source_id) + 1) = source_id || '#')
);
create index if not exists kg_passages_source_idx on kg_passages (source_id, tier, ord);
create index if not exists kg_passages_translation_idx on kg_passages (translation_of) where translation_of is not null;

-- A corrected passage keeps its id; the wording it had is kept here.
create table if not exists kg_passage_history (
  id            bigserial primary key,
  passage_id    text not null references kg_passages (passage_id) on delete cascade,
  text          text not null,
  text_hash     text not null,
  superseded_at timestamptz not null default now()
);
create index if not exists kg_passage_history_passage_idx on kg_passage_history (passage_id);

create or replace function kg_passages_keep_history() returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.text_hash is distinct from old.text_hash then
    insert into kg_passage_history (passage_id, text, text_hash) values (old.passage_id, old.text, old.text_hash);
  end if;
  return new;
end;
$$;
drop trigger if exists kg_passages_keep_history on kg_passages;
create trigger kg_passages_keep_history
  before update on kg_passages
  for each row execute function kg_passages_keep_history();
revoke execute on function kg_passages_keep_history() from public, anon, authenticated;

-- One row per target of a quote, in the order quoted (part); an unlinked quote is one row with
-- neither id. external_id is the id the file gave (shabados:<line id>); line_ref is the Kosh line
-- it was matched to. line_refs, not lines, so a reload of the corpus never breaks a link.
create table if not exists kg_anchors (
  id          bigserial primary key,
  passage_id  text not null references kg_passages (passage_id) on delete cascade,
  ord         int not null check (ord >= 0),
  part        int not null default 0 check (part >= 0),
  relation    text not null check (relation in ('quotes', 'explains')),
  kind        text not null check (kind in ('gurbani', 'other')),
  text        text not null,
  citation    text,
  external_id text check (external_id ~ '^[a-z_]+:.+$'),
  line_ref    text references line_refs (ref),
  match       jsonb,
  unique (passage_id, ord, part)
);
create index if not exists kg_anchors_line_idx on kg_anchors (line_ref) where line_ref is not null;

-- ── Mentions and claims ───────────────────────────────────────────────────────────────────────
create table if not exists kg_mentions (
  id            bigserial primary key,
  passage_id    text not null references kg_passages (passage_id) on delete cascade,
  concept_id    bigint not null references kg_concepts (id) on delete cascade,
  span_start    int,                       -- character offsets in the passage text, when known
  span_end      int,
  tagger        text not null check (tagger in ('lemma_rule', 'model', 'curator')),
  confidence    real,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  check (span_start is null or (span_end is not null and 0 <= span_start and span_start < span_end)),
  unique nulls not distinct (passage_id, concept_id, span_start)
);
create index if not exists kg_mentions_concept_idx on kg_mentions (concept_id);

-- "Source S says X about subject C, at this passage." The source is the passage's.
create table if not exists kg_claims (
  id              bigserial primary key,
  passage_id      text not null references kg_passages (passage_id) on delete cascade,
  kind            text not null check (kind in ('definition', 'account', 'origin', 'purpose')),
  subject_concept bigint references kg_concepts (id) on delete cascade,
  subject_shabad  int references shabads (id),
  statement       text not null check (btrim(statement) <> ''),   -- in English, close to the source
  span_start      int,
  span_end        int,
  provenance      text not null
                    check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status   text not null default 'unreviewed'
                    check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  created_at      timestamptz not null default now(),
  check (num_nonnulls(subject_concept, subject_shabad) = 1)
);
create index if not exists kg_claims_concept_idx on kg_claims (subject_concept, kind);
create index if not exists kg_claims_passage_idx on kg_claims (passage_id);

-- ── Relations, influence and divergence ───────────────────────────────────────────────────────
-- Relations are attributed claims, not facts: source_id/passage_id say who makes the link.
create table if not exists kg_relations (
  id            bigserial primary key,
  from_concept  bigint not null references kg_concepts (id) on delete cascade,
  to_concept    bigint not null references kg_concepts (id) on delete cascade,
  type          text not null check (type in
                  ('broader', 'same_as', 'close_to', 'opposite_of', 'part_of', 'aspect_of',
                   'teacher_of', 'practised_by', 'holds_title')),
  source_id     text references kg_sources (source_id) on delete cascade,
  passage_id    text references kg_passages (passage_id) on delete cascade,
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  check (from_concept <> to_concept),
  unique nulls not distinct (from_concept, to_concept, type, source_id)
);
create index if not exists kg_relations_to_idx on kg_relations (to_concept);

-- Who is informed by whom, graded by what shows it: an explicit citation, verbatim reuse, lineage
-- plus similar wording, or similarity alone (a candidate, nothing more).
create table if not exists kg_claim_links (
  id            bigserial primary key,
  from_claim    bigint not null references kg_claims (id) on delete cascade,
  to_claim      bigint not null references kg_claims (id) on delete cascade,
  type          text not null check (type in ('derives_from', 'quotes', 'extends', 'narrows', 'contradicts')),
  evidence      text not null check (evidence in ('citation', 'verbatim', 'lineage', 'similarity')),
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  check (from_claim <> to_claim),
  unique (from_claim, to_claim, type)
);
create index if not exists kg_claim_links_to_idx on kg_claim_links (to_claim);

-- Dates are the hard check on influence: a claim cannot derive from one made later. Dates are
-- often unknown, so this is a list to review rather than a constraint.
create or replace view kg_claim_link_date_conflicts with (security_invoker = on) as
select l.id, l.from_claim, l.to_claim, l.type, fs.date as from_date, ts.date as to_date
  from kg_claim_links l
  join kg_claims fc on fc.id = l.from_claim
  join kg_passages fp on fp.passage_id = fc.passage_id
  join kg_sources fs on fs.source_id = fp.source_id
  join kg_claims tc on tc.id = l.to_claim
  join kg_passages tp on tp.passage_id = tc.passage_id
  join kg_sources ts on ts.source_id = tp.source_id
 where l.type in ('derives_from', 'quotes', 'extends', 'narrows')
   and fs.date < ts.date;

-- Whether a source's divergence on a concept is a school of thought or a distortion. The machine
-- may measure divergence; only the curator judges it, and says why.
create table if not exists kg_divergence_judgements (
  id         bigserial primary key,
  concept_id bigint not null references kg_concepts (id) on delete cascade,
  source_id  text not null references kg_sources (source_id) on delete cascade,
  judgement  text not null check (judgement in ('school', 'distortion', 'undecided')),
  reasoning  text not null check (btrim(reasoning) <> ''),
  provenance text not null check (provenance = 'human_verified'),
  decided_at timestamptz not null default now(),
  unique (concept_id, source_id)
);

-- ── The curator's queries ─────────────────────────────────────────────────────────────────────
-- The concepts a word expresses: directly, through its lexeme (as root or inflected form), or
-- through a dictionary sense of it.
create or replace function kg_concepts_for_word(word text)
returns setof kg_concepts
language sql stable
set search_path = public
as $$
  select c.*
    from kg_concepts c
   where c.id in (
     select lc.concept_id
       from kg_lexeme_concepts lc
       join words w on w.gurmukhi = word
      where lc.word_id = w.id
         or lc.lexeme_id in (select l.id from lexemes l where l.root_word_id = w.id
                             union select f.lexeme_id from word_forms f where f.word_id = w.id)
         or lc.definition_id in (select d.id from definitions d where d.word_id = w.id))
   order by c.slug;
$$;

-- Every source's definition of a concept, with where to read it and its English, if any.
create or replace function kg_concept_definitions(concept_slug text)
returns table (claim_id bigint, source_id text, person text, title text, date date, kind text,
               statement text, passage_id text, locator jsonb, text text, translation text,
               provenance text, review_status text)
language sql stable
set search_path = public
as $$
  select cl.id, s.source_id, s.person, s.title, s.date, s.kind, cl.statement, p.passage_id, p.locator,
         p.text,
         (select t.text from kg_passages t where t.translation_of = p.passage_id order by t.passage_id limit 1),
         cl.provenance, cl.review_status
    from kg_claims cl
    join kg_concepts c on c.id = cl.subject_concept and c.slug = concept_slug
    join kg_passages p on p.passage_id = cl.passage_id
    join kg_sources s on s.source_id = p.source_id
   where cl.kind = 'definition' and cl.review_status <> 'rejected'
   order by s.date nulls last, s.source_id, p.ord;
$$;

-- The concepts one step away, in either direction.
create or replace function kg_concept_neighbours(concept_slug text)
returns table (slug text, label text, concept_type text, type text, tradition text, direction text,
               source_id text, review_status text)
language sql stable
set search_path = public
as $$
  with me as (select id from kg_concepts where slug = concept_slug)
  select o.slug, o.label, o.type, r.type, o.tradition, 'out', r.source_id, r.review_status
    from kg_relations r join me on r.from_concept = me.id join kg_concepts o on o.id = r.to_concept
   where r.review_status <> 'rejected'
  union all
  select o.slug, o.label, o.type, r.type, o.tradition, 'in', r.source_id, r.review_status
    from kg_relations r join me on r.to_concept = me.id join kg_concepts o on o.id = r.from_concept
   where r.review_status <> 'rejected';
$$;

-- ── Access: curator only ──────────────────────────────────────────────────────────────────────
alter table kg_concept_types         enable row level security;
alter table kg_concepts              enable row level security;
alter table kg_concept_labels        enable row level security;
alter table kg_lexeme_concepts       enable row level security;
alter table kg_sources               enable row level security;
alter table kg_passages              enable row level security;
alter table kg_passage_history       enable row level security;
alter table kg_anchors               enable row level security;
alter table kg_mentions              enable row level security;
alter table kg_claims                enable row level security;
alter table kg_relations             enable row level security;
alter table kg_claim_links           enable row level security;
alter table kg_divergence_judgements enable row level security;
revoke all on kg_concept_types, kg_concepts, kg_concept_labels, kg_lexeme_concepts, kg_sources, kg_passages,
              kg_passage_history, kg_anchors, kg_mentions, kg_claims, kg_relations, kg_claim_links,
              kg_divergence_judgements, kg_claim_link_date_conflicts
  from anon, authenticated;
revoke all on sequence kg_concepts_id_seq, kg_lexeme_concepts_id_seq, kg_passage_history_id_seq, kg_anchors_id_seq,
                       kg_mentions_id_seq, kg_claims_id_seq, kg_relations_id_seq, kg_claim_links_id_seq,
                       kg_divergence_judgements_id_seq
  from anon, authenticated;
revoke execute on function kg_concepts_for_word(text), kg_concept_definitions(text), kg_concept_neighbours(text)
  from public, anon, authenticated;
grant execute on function kg_concepts_for_word(text), kg_concept_definitions(text), kg_concept_neighbours(text)
  to service_role;
