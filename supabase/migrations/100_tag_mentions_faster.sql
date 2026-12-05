-- 100: kg_tag_mentions in one pass.
--
-- 098's tagger called kg_concepts_for_word once per distinct token in every passage. On the first
-- real load (graph-refresh run 47537524808) that passed the API's 8-second statement timeout
-- (selfhost/sql/roles.sql) on the 18th katha recording. This version gathers every
-- (spelling, concept) pair once, from the same paths kg_concepts_for_word follows (a word, its
-- lexeme as root or inflected form, a dictionary sense of it, or the concept's own Gurmukhi label),
-- then joins the source's tokens to that small set. Same results; the 098 tests cover them.
create or replace function kg_tag_mentions(p_source_id text)
returns int
language plpgsql
set search_path = public
as $$
declare
  added int;
begin
  with spellings as (
    select w.gurmukhi as token, lc.concept_id
      from kg_lexeme_concepts lc join words w on w.id = lc.word_id
     where lc.review_status <> 'rejected'
    union
    select w.gurmukhi, lc.concept_id
      from kg_lexeme_concepts lc join lexemes l on l.id = lc.lexeme_id join words w on w.id = l.root_word_id
     where lc.review_status <> 'rejected'
    union
    select w.gurmukhi, lc.concept_id
      from kg_lexeme_concepts lc join word_forms f on f.lexeme_id = lc.lexeme_id join words w on w.id = f.word_id
     where lc.review_status <> 'rejected'
    union
    select w.gurmukhi, lc.concept_id
      from kg_lexeme_concepts lc join definitions d on d.id = lc.definition_id join words w on w.id = d.word_id
     where lc.review_status <> 'rejected'
    union
    select c.label, c.id from kg_concepts c
    union
    select l.label, l.concept_id from kg_concept_labels l where l.variety is distinct from 'english'
  ),
  tokens as (
    select distinct p.passage_id, t.token
      from kg_passages p,
           regexp_split_to_table(p.text, '[^਀-੿]+') as t(token)
     where p.source_id = p_source_id and p.tier in ('original', 'commentary') and t.token <> ''
  ),
  wanted as (
    select distinct tk.passage_id, s.concept_id
      from tokens tk join spellings s on s.token = tk.token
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

revoke execute on function kg_tag_mentions(text) from public, anon, authenticated;
grant execute on function kg_tag_mentions(text) to service_role;
