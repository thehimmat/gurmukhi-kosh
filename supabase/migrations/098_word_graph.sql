-- 098: the word graph and the mention tagger (design: "Theme Knowledge Graph: Design Plan",
-- lexical layer and ingestion steps 6-7).
--
-- The word graph is read live from what the Kosh already holds, so it works today across all
-- 89,000-odd words and grows as the Kosh does:
--
--   spelling         words whose search_fold (027) is the same: ਹੁਕਮੁ, ਹੁਕਮਿ, ਹੁਕਮੈ
--   same_root        words whose etymology names the same root in the same language
--   collocate        words found together (collocations, window 3) with a PMI of at least 1
--   <curated type>   kg_word_relations: synonym, antonym, derived_from… each naming who says so
--   same_concept     other words linked to a concept this word is linked to
--   related_concept  words linked to a concept one relation away
--
-- Word edges are kept apart from concept relations on purpose: a shared root or a shared spelling
-- fold says nothing about shared meaning, and mixing them would let a traversal treat word
-- relatives as idea relatives. kg_word_relations is word-level, not lexeme-level, because few
-- lexemes are loaded; lexeme_relations (023) keeps its grammatical relations.
--
-- kg_tag_mentions(source_id) is the first enrichment step: every concept whose linked word, or
-- whose own Gurmukhi label, occurs as a token in a source's original or commentary passages is
-- recorded as a mention (lemma_rule, rule_derived, unreviewed). Safe to re-run; it never touches a
-- mention that exists, so the curator's decisions stand.
--
-- Curator-only, like 097.
create table if not exists kg_word_relations (
  id            bigserial primary key,
  from_word     bigint not null references words (id) on delete cascade,
  to_word       bigint not null references words (id) on delete cascade,
  type          text not null check (type in
                  ('spelling_variant_of', 'derived_from', 'cognate_of', 'compound_of', 'from_root',
                   'synonym', 'antonym', 'see_also')),
  source_code   text not null,             -- who asserts it: a dict_sources code, 'curator', …
  notes         text,
  provenance    text not null
                  check (provenance in ('scraped', 'imported', 'rule_derived', 'computed', 'ai_draft', 'human_verified')),
  review_status text not null default 'unreviewed'
                  check (review_status in ('unreviewed', 'approved', 'needs_work', 'rejected')),
  check (from_word <> to_word),
  unique (from_word, to_word, type, source_code)
);
create index if not exists kg_word_relations_to_idx on kg_word_relations (to_word);

-- Words linked to a concept, by any of the bridge's three paths.
create or replace function kg_concept_words(concept bigint)
returns setof bigint
language sql stable
set search_path = public
as $$
  select lc.word_id from kg_lexeme_concepts lc
   where lc.concept_id = concept and lc.word_id is not null and lc.review_status <> 'rejected'
  union
  select l.root_word_id from kg_lexeme_concepts lc join lexemes l on l.id = lc.lexeme_id
   where lc.concept_id = concept and lc.review_status <> 'rejected'
  union
  select f.word_id from kg_lexeme_concepts lc join word_forms f on f.lexeme_id = lc.lexeme_id
   where lc.concept_id = concept and lc.review_status <> 'rejected'
  union
  select d.word_id from kg_lexeme_concepts lc join definitions d on d.id = lc.definition_id
   where lc.concept_id = concept and lc.review_status <> 'rejected';
$$;

create or replace function kg_word_neighbours(p_word text, per_relation int default 25)
returns table (word text, relation text, basis text, weight float8)
language sql stable
set search_path = public
as $$
  with me as (select id, gurmukhi, search_fold from words where gurmukhi = p_word),
  my_concepts as (select c.id, c.slug from kg_concepts_for_word(p_word) c),
  found as (
    select w.gurmukhi, 'spelling'::text as relation, 'search fold ' || me.search_fold as basis, null::float8 as weight
      from me join words w on w.search_fold = me.search_fold and w.id <> me.id
     where me.search_fold is not null and me.search_fold <> ''
    union
    select w.gurmukhi, 'same_root', e2.origin_language || ' ' || e2.root_form, null
      from me
      join etymology e1 on e1.word_id = me.id
      join etymology e2 on e2.root_form = e1.root_form and e2.origin_language = e1.origin_language
                       and e2.word_id <> me.id
      join words w on w.id = e2.word_id
     where e1.root_form is not null and e1.root_form <> ''
    union
    select w.gurmukhi, 'collocate', co.pair_count || ' times within ' || co.window_size || ' words', co.pmi
      from me
      join collocations co on me.id in (co.word_a_id, co.word_b_id) and co.pmi >= 1
      join words w on w.id = case when co.word_a_id = me.id then co.word_b_id else co.word_a_id end
    union
    select w.gurmukhi, r.type, r.source_code, null
      from me
      join kg_word_relations r on me.id in (r.from_word, r.to_word) and r.review_status <> 'rejected'
      join words w on w.id = case when r.from_word = me.id then r.to_word else r.from_word end
    union
    select w.gurmukhi, 'same_concept', mc.slug, null
      from me, my_concepts mc
      join lateral kg_concept_words(mc.id) cw(word_id) on true
      join words w on w.id = cw.word_id
     where w.id <> me.id
    union
    select w.gurmukhi, 'related_concept', a.slug || ' ' || r.type || ' ' || b.slug, null
      from me, my_concepts mc
      join kg_relations r on mc.id in (r.from_concept, r.to_concept) and r.review_status <> 'rejected'
      join kg_concepts a on a.id = r.from_concept
      join kg_concepts b on b.id = r.to_concept
      join lateral kg_concept_words(case when r.from_concept = mc.id then r.to_concept else r.from_concept end) cw(word_id) on true
      join words w on w.id = cw.word_id
     where w.id <> me.id
  ),
  ranked as (
    select f.*, row_number() over (partition by f.relation order by f.weight desc nulls last, f.gurmukhi) as n
      from found f
  )
  select gurmukhi, relation, basis, weight from ranked
   where n <= per_relation
   order by relation, weight desc nulls last, gurmukhi;
$$;

create or replace function kg_tag_mentions(p_source_id text)
returns int
language plpgsql
set search_path = public
as $$
declare
  added int;
begin
  with tokens as (
    select distinct p.passage_id, t.token
      from kg_passages p,
           regexp_split_to_table(p.text, '[^਀-੿]+') as t(token)
     where p.source_id = p_source_id and p.tier in ('original', 'commentary') and t.token <> ''
  ),
  by_word as (
    select tk.passage_id, c.id as concept_id
      from tokens tk
      join words w on w.gurmukhi = tk.token
      join lateral kg_concepts_for_word(w.gurmukhi) c on true
  ),
  by_label as (
    select tk.passage_id, c.id
      from tokens tk join kg_concepts c on c.label = tk.token
    union
    select tk.passage_id, l.concept_id
      from tokens tk join kg_concept_labels l on l.label = tk.token
     where l.variety is distinct from 'english'
  ),
  wanted as (
    select passage_id, concept_id from by_word
    union
    select passage_id, id from by_label
  ),
  inserted as (
    insert into kg_mentions (passage_id, concept_id, tagger, provenance)
    select w.passage_id, w.concept_id, 'lemma_rule', 'rule_derived'
      from wanted w
     where not exists (select 1 from kg_mentions m
                        where m.passage_id = w.passage_id and m.concept_id = w.concept_id)
    on conflict do nothing
    returning 1
  )
  select count(*) into added from inserted;
  return added;
end;
$$;

alter table kg_word_relations enable row level security;
revoke all on kg_word_relations from anon, authenticated;
revoke all on sequence kg_word_relations_id_seq from anon, authenticated;
revoke execute on function kg_concept_words(bigint), kg_word_neighbours(text, int), kg_tag_mentions(text)
  from public, anon, authenticated;
grant execute on function kg_concept_words(bigint), kg_word_neighbours(text, int), kg_tag_mentions(text)
  to service_role;
