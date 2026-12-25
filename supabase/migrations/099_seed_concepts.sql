-- 099: starter concepts for the knowledge graph, grounded in Mahan Kosh.
--
-- The curator chose (2026-11-28) to seed concepts from Mahan Kosh and grow from there. Not every
-- headword is a concept, so this seeds a starter set: the doctrines, practices, vices and virtues,
-- names of the divine, titles, institutions, people and places the acceptance questions (1A-1E)
-- and everyday katha keep returning to. For each one:
--
--   - the concept, labelled in Gurmukhi, with an English label
--   - a link to each listed spelling that exists in words (so kg_tag_mentions finds it in passages)
--   - a link to each Mahan Kosh definition whose headword is one of those spellings (the meaning
--     the concept starts from)
--
-- Everything here is unreviewed: the concepts and relations are ai_draft, the word links ai_draft,
-- the Mahan Kosh links rule_derived. Spellings shared with another sense (ਮੋਹ, ਹਰੀ, ਗੋਬਿੰਦ) are
-- included on purpose and left for review, rather than guessed away; ਕਾਮ ("work") and ਸਤੁ are left
-- out because their other sense is the common one. People, multi-word names and ambiguous names
-- get no word links.
--
-- Safe to re-run: nothing that exists is added again, and nothing reviewed is changed.
create temp table kg_seed (slug text, type text, label text, english text, spellings text[]) on commit drop;
insert into kg_seed (slug, type, label, english, spellings) values
  ('naam',          'doctrine',    'ਨਾਮੁ',          'Naam',                  array['ਨਾਮੁ', 'ਨਾਮਿ', 'ਨਾਮੈ', 'ਨਾਉ', 'ਨਾਇ', 'ਨਾਵੈ', 'ਨਾਮ']),
  ('hukam',         'doctrine',    'ਹੁਕਮੁ',         'Hukam',                 array['ਹੁਕਮੁ', 'ਹੁਕਮਿ', 'ਹੁਕਮੈ', 'ਹੁਕਮ']),
  ('bhana',         'doctrine',    'ਭਾਣਾ',          'Bhana (the Will)',      array['ਭਾਣਾ', 'ਭਾਣੈ', 'ਭਾਣੇ']),
  ('haumai',        'doctrine',    'ਹਉਮੈ',          'Haumai',                array['ਹਉਮੈ']),
  ('maya',          'doctrine',    'ਮਾਇਆ',          'Maya',                  array['ਮਾਇਆ']),
  ('shabad',        'doctrine',    'ਸਬਦੁ',          'Shabad',                array['ਸਬਦੁ', 'ਸਬਦਿ', 'ਸਬਦੈ', 'ਸਬਦ', 'ਸ਼ਬਦ']),
  ('gurmukh',       'doctrine',    'ਗੁਰਮੁਖਿ',       'Gurmukh',               array['ਗੁਰਮੁਖਿ', 'ਗੁਰਮੁਖੁ', 'ਗੁਰਮੁਖ']),
  ('manmukh',       'doctrine',    'ਮਨਮੁਖੁ',        'Manmukh',               array['ਮਨਮੁਖੁ', 'ਮਨਮੁਖਿ', 'ਮਨਮੁਖ']),
  ('nadar',         'doctrine',    'ਨਦਰਿ',          'Nadar (grace)',         array['ਨਦਰਿ', 'ਨਦਰੀ', 'ਨਦਰ']),
  ('sahaj',         'doctrine',    'ਸਹਜੁ',          'Sahaj',                 array['ਸਹਜੁ', 'ਸਹਜਿ', 'ਸਹਜ']),
  ('mukti',         'doctrine',    'ਮੁਕਤਿ',         'Mukti',                 array['ਮੁਕਤਿ', 'ਮੁਕਤੀ']),
  ('jot',           'doctrine',    'ਜੋਤਿ',          'Jot (divine light)',    array['ਜੋਤਿ', 'ਜੋਤੀ']),
  ('dargah',        'doctrine',    'ਦਰਗਹ',          'Dargah (the divine court)', array['ਦਰਗਹ']),
  ('sach',          'doctrine',    'ਸਚੁ',           'Sach (Truth)',          array['ਸਚੁ', 'ਸਚਿ', 'ਸਾਚੁ']),
  ('amrit',         'doctrine',    'ਅੰਮ੍ਰਿਤੁ',      'Amrit',                 array['ਅੰਮ੍ਰਿਤੁ', 'ਅੰਮ੍ਰਿਤ']),
  ('dharam',        'doctrine',    'ਧਰਮੁ',          'Dharam',                array['ਧਰਮੁ', 'ਧਰਮਿ', 'ਧਰਮ']),
  ('panj-chor',     'doctrine',    'ਪੰਜ ਚੋਰ',       'The five thieves',      array[]::text[]),
  ('simran',        'practice',    'ਸਿਮਰਨੁ',        'Simran',                array['ਸਿਮਰਨੁ', 'ਸਿਮਰਨ', 'ਸਿਮਰਣੁ', 'ਸਿਮਰਣ']),
  ('kirtan',        'practice',    'ਕੀਰਤਨੁ',        'Kirtan',                array['ਕੀਰਤਨੁ', 'ਕੀਰਤਨ']),
  ('seva',          'practice',    'ਸੇਵਾ',          'Seva',                  array['ਸੇਵਾ']),
  ('ardas',         'practice',    'ਅਰਦਾਸਿ',        'Ardas',                 array['ਅਰਦਾਸਿ', 'ਅਰਦਾਸ']),
  ('dhyan',         'practice',    'ਧਿਆਨੁ',         'Dhyan (meditation)',    array['ਧਿਆਨੁ', 'ਧਿਆਨਿ', 'ਧਿਆਨ']),
  ('kaam',          'vice',        'ਕਾਮੁ',          'Kaam (lust)',           array['ਕਾਮੁ']),
  ('krodh',         'vice',        'ਕ੍ਰੋਧੁ',        'Krodh (anger)',         array['ਕ੍ਰੋਧੁ', 'ਕ੍ਰੋਧਿ', 'ਕ੍ਰੋਧ']),
  ('lobh',          'vice',        'ਲੋਭੁ',          'Lobh (greed)',          array['ਲੋਭੁ', 'ਲੋਭਿ', 'ਲੋਭ']),
  ('moh',           'vice',        'ਮੋਹੁ',          'Moh (attachment)',      array['ਮੋਹੁ', 'ਮੋਹਿ', 'ਮੋਹ']),
  ('ahankar',       'vice',        'ਅਹੰਕਾਰੁ',       'Ahankar (pride)',       array['ਅਹੰਕਾਰੁ', 'ਅਹੰਕਾਰਿ', 'ਅਹੰਕਾਰ']),
  ('santokh',       'virtue',      'ਸੰਤੋਖੁ',        'Santokh (contentment)', array['ਸੰਤੋਖੁ', 'ਸੰਤੋਖਿ', 'ਸੰਤੋਖ']),
  ('daya',          'virtue',      'ਦਇਆ',           'Daya (compassion)',     array['ਦਇਆ']),
  ('khima',         'virtue',      'ਖਿਮਾ',          'Khima (forgiveness)',   array['ਖਿਮਾ']),
  ('halemi',        'virtue',      'ਹਲੇਮੀ',         'Halemi (humility)',     array['ਹਲੇਮੀ']),
  ('dhiraj',        'virtue',      'ਧੀਰਜੁ',         'Dhiraj (patience)',     array['ਧੀਰਜੁ', 'ਧੀਰਜ']),
  ('prem',          'virtue',      'ਪ੍ਰੇਮੁ',        'Prem (love)',           array['ਪ੍ਰੇਮੁ', 'ਪ੍ਰੇਮਿ', 'ਪ੍ਰੇਮ']),
  ('vahiguru',      'epithet',     'ਵਾਹਿਗੁਰੂ',      'Vahiguru',              array['ਵਾਹਿਗੁਰੂ', 'ਵਾਹਗੁਰੂ']),
  ('akal-purakh',   'epithet',     'ਅਕਾਲ ਪੁਰਖ',     'Akal Purakh',           array[]::text[]),
  ('hari',          'epithet',     'ਹਰਿ',           'Hari',                  array['ਹਰਿ', 'ਹਰੀ']),
  ('ram',           'epithet',     'ਰਾਮੁ',          'Ram (the all-pervading)', array['ਰਾਮੁ', 'ਰਾਮ']),
  ('prabh',         'epithet',     'ਪ੍ਰਭੁ',         'Prabh',                 array['ਪ੍ਰਭੁ', 'ਪ੍ਰਭਿ', 'ਪ੍ਰਭ']),
  ('kartar',        'epithet',     'ਕਰਤਾਰੁ',        'Kartar',                array['ਕਰਤਾਰੁ', 'ਕਰਤਾਰ']),
  ('gobind',        'epithet',     'ਗੋਬਿੰਦੁ',       'Gobind',                array['ਗੋਬਿੰਦੁ', 'ਗੋਬਿੰਦ', 'ਗੋਵਿੰਦ']),
  ('baba',          'title',       'ਬਾਬਾ',          'Baba',                  array['ਬਾਬਾ']),
  ('langar',        'institution', 'ਲੰਗਰੁ',         'Langar',                array['ਲੰਗਰੁ', 'ਲੰਗਰ']),
  ('sangat',        'institution', 'ਸੰਗਤਿ',         'Sangat',                array['ਸੰਗਤਿ', 'ਸੰਗਤ']),
  ('sadh-sangat',   'institution', 'ਸਾਧਸੰਗਤਿ',      'Sadh sangat',           array['ਸਾਧਸੰਗਤਿ', 'ਸਾਧਸੰਗਿ']),
  ('harmandar',     'place',       'ਹਰਿਮੰਦਰੁ',      'Harmandar',             array['ਹਰਿਮੰਦਰੁ', 'ਹਰਿਮੰਦਰ']),
  ('guru-ram-das',  'person',      'ਗੁਰੂ ਰਾਮਦਾਸ',   'Guru Ram Das',          array[]::text[]),
  ('baba-gurditta', 'person',      'ਬਾਬਾ ਗੁਰਦਿੱਤਾ', 'Baba Gurditta',         array[]::text[]);

insert into kg_concepts (slug, type, label, tradition, provenance, notes)
select slug, type, label, 'sikh', 'ai_draft',
       case slug when 'ram' then 'Ram as Gurbani uses it, the all-pervading; not the Puranic Rama, who would be a separate concept'
                 when 'dharam' then 'Not Dharamraj, who would be a separate concept'
       end
  from kg_seed
on conflict (slug) do nothing;

insert into kg_concept_labels (concept_id, label, variety, kind)
select c.id, s.english, 'english', 'alt'
  from kg_seed s join kg_concepts c on c.slug = s.slug
on conflict (concept_id, label) do nothing;

create temp table kg_seed_words on commit drop as
select c.id as concept_id, w.id as word_id
  from kg_seed s
  join kg_concepts c on c.slug = s.slug
  join words w on w.gurmukhi = any (s.spellings);

insert into kg_lexeme_concepts (word_id, concept_id, provenance)
select word_id, concept_id, 'ai_draft' from kg_seed_words
on conflict do nothing;

insert into kg_lexeme_concepts (definition_id, concept_id, provenance)
select d.id, sw.concept_id, 'rule_derived'
  from kg_seed_words sw
  join definitions d on d.word_id = sw.word_id
  join dict_sources ds on ds.id = d.dict_source_id and ds.code = 'mahan_kosh'
on conflict do nothing;

-- A first web of relations among them, all ai_draft for the curator to confirm or reject.
with rel (a, type, b) as (values
  ('kaam',          'part_of',      'panj-chor'),
  ('krodh',         'part_of',      'panj-chor'),
  ('lobh',          'part_of',      'panj-chor'),
  ('moh',           'part_of',      'panj-chor'),
  ('ahankar',       'part_of',      'panj-chor'),
  ('santokh',       'opposite_of',  'lobh'),
  ('khima',         'opposite_of',  'krodh'),
  ('halemi',        'opposite_of',  'ahankar'),
  ('gurmukh',       'opposite_of',  'manmukh'),
  ('haumai',        'close_to',     'ahankar'),
  ('hukam',         'close_to',     'bhana'),
  ('naam',          'practised_by', 'simran'),
  ('sadh-sangat',   'part_of',      'sangat'),
  ('baba-gurditta', 'holds_title',  'baba')
)
insert into kg_relations (from_concept, to_concept, type, provenance)
select a.id, b.id, rel.type, 'ai_draft'
  from rel
  join kg_concepts a on a.slug = rel.a
  join kg_concepts b on b.slug = rel.b
on conflict do nothing;
