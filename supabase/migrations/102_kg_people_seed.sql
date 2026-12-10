-- 102: a small seed for the people, places and time views (101).
--
-- Guru Ram Das through Guru Har Rai, Guru Hargobind's three unions, Bhai Bidhi Chand and his son,
-- Bhai Gurdas, and six places. It exists so the views have something real-looking to draw while
-- the katha and scan extraction is built.
--
-- NOT VERIFIED. This was drafted from general knowledge, not read from a source. Every claim cites
-- the source curator:seed and is ai_draft and unreviewed: confirm, correct or reject each one in
-- the curator view. Where the draft was unsure, the name or date is left out (a union with no
-- known partner, a person with no name, an event with no place) rather than guessed; the PR that
-- adds this lists what needs checking. Dates are given in EDTF as commonly cited (Gregorian);
-- no Bikrami dates are seeded.
--
-- Safe to re-run: nothing that exists is added again, and nothing reviewed is changed.
insert into kg_sources (source_id, kind, title)
values ('curator:seed', 'curator', 'Curator seed (drafted from memory; unverified)')
on conflict (source_id) do nothing;

-- ── People ────────────────────────────────────────────────────────────────────────────────────
-- guru-ram-das and baba-gurditta exist from 099.
create temp table kg_people_seed (slug text, label text, translit text, english text, notes text) on commit drop;
insert into kg_people_seed values
  ('guru-ram-das',         'ਗੁਰੂ ਰਾਮਦਾਸ',          'Gurū Rāmdās',         'Guru Ram Das',        null),
  ('bibi-bhani',           'ਬੀਬੀ ਭਾਨੀ',            'Bībī Bhānī',          'Bibi Bhani',          null),
  ('prithi-chand',         'ਪ੍ਰਿਥੀ ਚੰਦ',           'Prithī Cand',         'Prithi Chand',        null),
  ('mahadev',              'ਮਹਾਂਦੇਵ',              'Mahāṁdev',            'Mahadev',             null),
  ('guru-arjan-dev',       'ਗੁਰੂ ਅਰਜਨ ਦੇਵ',        'Gurū Arjan Dev',      'Guru Arjan Dev',      null),
  ('mata-ganga',           'ਮਾਤਾ ਗੰਗਾ',            'Mātā Gaṅgā',          'Mata Ganga',          null),
  ('guru-hargobind',       'ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ',       'Gurū Harigobind',     'Guru Hargobind',      null),
  ('mata-damodari',        'ਮਾਤਾ ਦਮੋਦਰੀ',          'Mātā Damodarī',       'Mata Damodari',       null),
  ('mata-nanaki',          'ਮਾਤਾ ਨਾਨਕੀ',           'Mātā Nānakī',         'Mata Nanaki',         null),
  ('mata-marvahi',         'ਮਾਤਾ ਮਰਵਾਹੀ',          'Mātā Maravāhī',       'Mata Marvahi',        'Called Mahadevi in some accounts: check.'),
  ('baba-gurditta',        'ਬਾਬਾ ਗੁਰਦਿੱਤਾ',        'Bābā Gurdittā',       'Baba Gurditta',       null),
  ('guru-tegh-bahadur',    'ਗੁਰੂ ਤੇਗ ਬਹਾਦਰ',       'Gurū Teg Bahādar',    'Guru Tegh Bahadur',   null),
  ('guru-har-rai',         'ਗੁਰੂ ਹਰਿ ਰਾਇ',         'Gurū Hari Rāi',       'Guru Har Rai',        null),
  ('bhai-bidhi-chand',     'ਭਾਈ ਬਿਧੀ ਚੰਦ',         'Bhāī Bidhī Cand',     'Bhai Bidhi Chand',    null),
  ('bhai-bidhi-chand-son', 'ਭਾਈ ਬਿਧੀ ਚੰਦ ਦਾ ਪੁੱਤਰ', null,                  'Son of Bhai Bidhi Chand',
                           'Name not seeded: the draft was unsure of it. Rename from a source.'),
  ('bhai-gurdas',          'ਭਾਈ ਗੁਰਦਾਸ',           'Bhāī Gurdās',         'Bhai Gurdas',         null);

insert into kg_concepts (slug, type, label, tradition, notes, provenance)
select slug, 'person', label, 'sikh', notes, 'ai_draft' from kg_people_seed
on conflict (slug) do nothing;
insert into kg_concept_labels (concept_id, label, variety, kind)
select c.id, s.translit, null, 'transliteration' from kg_people_seed s join kg_concepts c on c.slug = s.slug
 where s.translit is not null
on conflict do nothing;
insert into kg_concept_labels (concept_id, label, variety, kind)
select c.id, s.english, 'english', 'alt' from kg_people_seed s join kg_concepts c on c.slug = s.slug
on conflict do nothing;

-- ── Places ────────────────────────────────────────────────────────────────────────────────────
-- Coordinates are the modern town centre. Kartarpur is the one in Jalandhar district (founded by
-- Guru Arjan), not Kartarpur on the Ravi.
create temp table kg_places_seed (slug text, label text, english text, lat float8, lng float8, modern text,
                                  former text[], notes text) on commit drop;
insert into kg_places_seed values
  ('amritsar',  'ਅੰਮ੍ਰਿਤਸਰ', 'Amritsar',  31.6340, 74.8723, 'Amritsar',        array['ਰਾਮਦਾਸਪੁਰ'], null),
  ('goindwal',  'ਗੋਇੰਦਵਾਲ',  'Goindwal',  31.3713, 75.1478, 'Goindwal Sahib',  array[]::text[], null),
  ('kartarpur', 'ਕਰਤਾਰਪੁਰ',  'Kartarpur', 31.4413, 75.4989, 'Kartarpur (Jalandhar)', array[]::text[],
                'The Doaba Kartarpur, not Kartarpur on the Ravi.'),
  ('kiratpur',  'ਕੀਰਤਪੁਰ',   'Kiratpur',  31.1818, 76.5716, 'Kiratpur Sahib',  array[]::text[], null),
  ('lahore',    'ਲਾਹੌਰ',     'Lahore',    31.5497, 74.3436, 'Lahore',          array[]::text[], null),
  ('gwalior',   'ਗਵਾਲੀਅਰ',   'Gwalior',   26.2183, 78.1828, 'Gwalior',         array[]::text[],
                'The fort is about 2 km north-west of these coordinates.');

insert into kg_concepts (slug, type, label, notes, provenance)
select slug, 'place', label, notes, 'ai_draft' from kg_places_seed
on conflict (slug) do nothing;
insert into kg_places (concept_id, lat, lng, modern_name, precision, provenance)
select c.id, s.lat, s.lng, s.modern, 'settlement', 'ai_draft' from kg_places_seed s join kg_concepts c on c.slug = s.slug
on conflict (concept_id) do nothing;
insert into kg_concept_labels (concept_id, label, variety, kind)
select c.id, s.english, 'english', 'alt' from kg_places_seed s join kg_concepts c on c.slug = s.slug
on conflict do nothing;
insert into kg_concept_labels (concept_id, label, variety, kind)
select c.id, f, null, 'former' from kg_places_seed s join kg_concepts c on c.slug = s.slug, unnest(s.former) f
on conflict do nothing;

-- ── Unions ────────────────────────────────────────────────────────────────────────────────────
-- A union with one member is a partnership whose other partner the draft did not name.
create temp table kg_unions_seed (key text, members text[], children text[], notes text) on commit drop;
insert into kg_unions_seed values
  ('ram-das-bhani',      array['guru-ram-das', 'bibi-bhani'],      array['prithi-chand', 'mahadev', 'guru-arjan-dev'], null),
  ('arjan-ganga',        array['guru-arjan-dev', 'mata-ganga'],    array['guru-hargobind'], null),
  ('hargobind-damodari', array['guru-hargobind', 'mata-damodari'], array['baba-gurditta'],
   'Other children (e.g. Bibi Viro) not seeded: check which union each came from.'),
  ('hargobind-nanaki',   array['guru-hargobind', 'mata-nanaki'],   array['guru-tegh-bahadur'],
   'Other children not seeded: check.'),
  ('hargobind-marvahi',  array['guru-hargobind', 'mata-marvahi'],  array[]::text[],
   'Children not seeded: check.'),
  ('gurditta-wife',      array['baba-gurditta'],                   array['guru-har-rai'],
   'Wife not seeded: the draft was unsure of her name. Add her from a source.'),
  ('bidhi-chand-wife',   array['bhai-bidhi-chand'],                array['bhai-bidhi-chand-son'],
   'Wife unknown.');

insert into kg_unions (key, notes)
select key, notes from kg_unions_seed
on conflict (key) do nothing;
insert into kg_union_members (union_id, person_id, source_id, provenance)
select u.id, c.id, 'curator:seed', 'ai_draft'
  from kg_unions_seed s join kg_unions u on u.key = s.key, unnest(s.members) m join kg_concepts c on c.slug = m
on conflict do nothing;
-- Birth order is seeded only for Guru Ram Das's sons (Prithi Chand eldest, Guru Arjan youngest).
insert into kg_union_children (union_id, child_id, birth_order, source_id, provenance)
select u.id, c.id, case when s.key = 'ram-das-bhani' then k.n::int end, 'curator:seed', 'ai_draft'
  from kg_unions_seed s join kg_unions u on u.key = s.key,
       unnest(s.children) with ordinality k (slug, n) join kg_concepts c on c.slug = k.slug
on conflict do nothing;

-- ── Events and dates ──────────────────────────────────────────────────────────────────────────
create temp table kg_events_seed (slug text, label text, english text, type text, edtf text, place text,
                                  participants text[][], notes text) on commit drop;
insert into kg_events_seed values
  -- births and deaths: the lifespans on the timeline
  ('birth-guru-ram-das',     'ਗੁਰੂ ਰਾਮਦਾਸ ਜੀ ਦਾ ਪ੍ਰਕਾਸ਼',     'Birth of Guru Ram Das',      'birth', '1534-09-24', 'lahore',   array[['guru-ram-das', 'subject']], null),
  ('death-guru-ram-das',     'ਗੁਰੂ ਰਾਮਦਾਸ ਜੀ ਦਾ ਜੋਤੀ ਜੋਤ',    'Death of Guru Ram Das',      'death', '1581-09-01', 'goindwal', array[['guru-ram-das', 'subject']], null),
  ('birth-guru-arjan-dev',   'ਗੁਰੂ ਅਰਜਨ ਦੇਵ ਜੀ ਦਾ ਪ੍ਰਕਾਸ਼',   'Birth of Guru Arjan Dev',    'birth', '1563-04-15', 'goindwal', array[['guru-arjan-dev', 'subject']], null),
  ('death-guru-arjan-dev',   'ਗੁਰੂ ਅਰਜਨ ਦੇਵ ਜੀ ਦੀ ਸ਼ਹੀਦੀ',    'Martyrdom of Guru Arjan Dev','death', '1606-05-30', 'lahore',   array[['guru-arjan-dev', 'subject']], null),
  ('birth-guru-hargobind',   'ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ ਜੀ ਦਾ ਪ੍ਰਕਾਸ਼',  'Birth of Guru Hargobind',    'birth', '1595-06-19', null,       array[['guru-hargobind', 'subject']],
   'Place not seeded (Guru ki Wadali is not among the seeded places).'),
  ('death-guru-hargobind',   'ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ ਜੀ ਦਾ ਜੋਤੀ ਜੋਤ', 'Death of Guru Hargobind',    'death', '1644-03-03', 'kiratpur', array[['guru-hargobind', 'subject']], null),
  ('birth-baba-gurditta',    'ਬਾਬਾ ਗੁਰਦਿੱਤਾ ਜੀ ਦਾ ਜਨਮ',      'Birth of Baba Gurditta',     'birth', '1613~',      null,       array[['baba-gurditta', 'subject']], null),
  ('death-baba-gurditta',    'ਬਾਬਾ ਗੁਰਦਿੱਤਾ ਜੀ ਦਾ ਚਲਾਣਾ',    'Death of Baba Gurditta',     'death', '1638~',      null,       array[['baba-gurditta', 'subject']], null),
  ('birth-guru-tegh-bahadur','ਗੁਰੂ ਤੇਗ ਬਹਾਦਰ ਜੀ ਦਾ ਪ੍ਰਕਾਸ਼',   'Birth of Guru Tegh Bahadur', 'birth', '1621-04-01', 'amritsar', array[['guru-tegh-bahadur', 'subject']], null),
  ('birth-guru-har-rai',     'ਗੁਰੂ ਹਰਿ ਰਾਇ ਜੀ ਦਾ ਪ੍ਰਕਾਸ਼',    'Birth of Guru Har Rai',      'birth', '1630-01-16', 'kiratpur', array[['guru-har-rai', 'subject']], null),
  ('death-guru-har-rai',     'ਗੁਰੂ ਹਰਿ ਰਾਇ ਜੀ ਦਾ ਜੋਤੀ ਜੋਤ',   'Death of Guru Har Rai',      'death', '1661-10-06', 'kiratpur', array[['guru-har-rai', 'subject']], null),
  ('birth-bhai-gurdas',      'ਭਾਈ ਗੁਰਦਾਸ ਜੀ ਦਾ ਜਨਮ',        'Birth of Bhai Gurdas',       'birth', '1551?',      null,       array[['bhai-gurdas', 'subject']], null),
  ('death-bhai-gurdas',      'ਭਾਈ ਗੁਰਦਾਸ ਜੀ ਦਾ ਚਲਾਣਾ',      'Death of Bhai Gurdas',       'death', '[1636,1637]', null,      array[['bhai-gurdas', 'subject']], null),
  -- guruships: the bands on the timeline
  ('guruship-guru-ram-das',   'ਗੁਰੂ ਰਾਮਦਾਸ ਜੀ ਦੀ ਗੁਰਿਆਈ',    'Guruship of Guru Ram Das',   'guruship', '1574/1581', null, array[['guru-ram-das', 'guru']], null),
  ('guruship-guru-arjan-dev', 'ਗੁਰੂ ਅਰਜਨ ਦੇਵ ਜੀ ਦੀ ਗੁਰਿਆਈ',  'Guruship of Guru Arjan Dev', 'guruship', '1581/1606', null, array[['guru-arjan-dev', 'guru']], null),
  ('guruship-guru-hargobind', 'ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ ਜੀ ਦੀ ਗੁਰਿਆਈ', 'Guruship of Guru Hargobind', 'guruship', '1606/1644', null, array[['guru-hargobind', 'guru']], null),
  ('guruship-guru-har-rai',   'ਗੁਰੂ ਹਰਿ ਰਾਇ ਜੀ ਦੀ ਗੁਰਿਆਈ',   'Guruship of Guru Har Rai',   'guruship', '1644/1661', null, array[['guru-har-rai', 'guru']], null),
  -- other events, for the map
  ('founding-ramdaspur',      'ਰਾਮਦਾਸਪੁਰ ਦੀ ਨੀਂਹ',           'Founding of Ramdaspur (Amritsar)', 'founding', '157X', 'amritsar', array[['guru-ram-das', 'founder']], null),
  ('founding-kartarpur',      'ਕਰਤਾਰਪੁਰ ਦੀ ਨੀਂਹ',            'Founding of Kartarpur',      'founding', '159X', 'kartarpur', array[['guru-arjan-dev', 'founder']], null),
  ('compilation-adi-granth',  'ਆਦਿ ਗ੍ਰੰਥ ਦੀ ਸੰਪਾਦਨਾ',          'Compilation of the Adi Granth', 'composition', '1604', 'amritsar',
   array[['guru-arjan-dev', 'compiler'], ['bhai-gurdas', 'scribe']], null),
  ('detention-gwalior',       'ਗਵਾਲੀਅਰ ਦੇ ਕਿਲ੍ਹੇ ਵਿਚ ਨਜ਼ਰਬੰਦੀ',  'Detention at Gwalior Fort',  'imprisonment', '[1609..1619]', 'gwalior',
   array[['guru-hargobind', 'subject']], 'Sources differ on the years (roughly 1609-1612 or 1617-1619): seeded as one wide range.'),
  ('battle-kartarpur',        'ਕਰਤਾਰਪੁਰ ਦੀ ਜੰਗ',              'Battle of Kartarpur',        'battle', '1635', 'kartarpur', array[['guru-hargobind', 'commander']], null);

insert into kg_concepts (slug, type, label, tradition, notes, provenance)
select slug, 'event', label, 'sikh', notes, 'ai_draft' from kg_events_seed
on conflict (slug) do nothing;
insert into kg_concept_labels (concept_id, label, variety, kind)
select c.id, s.english, 'english', 'alt' from kg_events_seed s join kg_concepts c on c.slug = s.slug
on conflict do nothing;
insert into kg_events (concept_id, event_type, provenance)
select c.id, s.type, 'ai_draft' from kg_events_seed s join kg_concepts c on c.slug = s.slug
on conflict (concept_id) do nothing;
insert into kg_dates (concept_id, edtf, source_id, provenance)
select c.id, s.edtf, 'curator:seed', 'ai_draft' from kg_events_seed s join kg_concepts c on c.slug = s.slug
 where not exists (select 1 from kg_dates d where d.concept_id = c.id and d.source_id = 'curator:seed')
on conflict do nothing;
insert into kg_event_places (event_id, place_id, source_id, provenance)
select e.id, p.id, 'curator:seed', 'ai_draft'
  from kg_events_seed s join kg_concepts e on e.slug = s.slug join kg_concepts p on p.slug = s.place
on conflict do nothing;
insert into kg_event_participants (event_id, person_id, role, source_id, provenance)
select e.id, p.id, s.participants[i][2], 'curator:seed', 'ai_draft'
  from kg_events_seed s
  join kg_concepts e on e.slug = s.slug
  cross join lateral generate_subscripts(s.participants, 1) i
  join kg_concepts p on p.slug = s.participants[i][1]
on conflict do nothing;

-- ── Associations ──────────────────────────────────────────────────────────────────────────────
with rel (a, type, b) as (values
  ('bhai-bidhi-chand', 'served',      'guru-arjan-dev'),
  ('bhai-bidhi-chand', 'served',      'guru-hargobind'),
  ('bhai-bidhi-chand', 'fought_with', 'guru-hargobind'),
  ('bhai-gurdas',      'served',      'guru-ram-das'),
  ('bhai-gurdas',      'served',      'guru-arjan-dev'),
  ('bhai-gurdas',      'served',      'guru-hargobind')
)
insert into kg_relations (from_concept, to_concept, type, source_id, provenance)
select a.id, b.id, rel.type, 'curator:seed', 'ai_draft'
  from rel join kg_concepts a on a.slug = rel.a join kg_concepts b on b.slug = rel.b
on conflict do nothing;

notify pgrst, 'reload schema';
