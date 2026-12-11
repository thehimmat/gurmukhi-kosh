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
-- adds this lists what needs checking. Dates are Bikrami only (101): commonly cited values,
-- drafted from memory, not converted from or to any other calendar.
--
-- Labels: English is the working language and Gurmukhi the reference to the source. A concept's
-- label is in Gurmukhi only when it is a real name whose spelling a source gives (people, places);
-- a placeholder ("Bhai Bidhi Chand's son") and an event title ("Birth of Guru Hargobind") are in
-- English, with no Gurmukhi made up for them.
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
  ('bhai-bidhi-chand-son', 'Bhai Bidhi Chand''s son', null,             'Bhai Bidhi Chand''s son',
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
create temp table kg_events_seed (slug text, label text, type text, place text, participants text[][], notes text) on commit drop;
insert into kg_events_seed values
  -- births and deaths: the lifespans on the timeline
  ('birth-guru-ram-das',      'Birth of Guru Ram Das',       'birth', 'lahore',   array[['guru-ram-das', 'subject']], null),
  ('death-guru-ram-das',      'Death of Guru Ram Das',       'death', 'goindwal', array[['guru-ram-das', 'subject']], null),
  ('birth-guru-arjan-dev',    'Birth of Guru Arjan Dev',     'birth', 'goindwal', array[['guru-arjan-dev', 'subject']], null),
  ('death-guru-arjan-dev',    'Martyrdom of Guru Arjan Dev', 'death', 'lahore',   array[['guru-arjan-dev', 'subject']], null),
  ('birth-guru-hargobind',    'Birth of Guru Hargobind',     'birth', null,       array[['guru-hargobind', 'subject']],
   'Place not seeded (Guru ki Wadali is not among the seeded places).'),
  ('death-guru-hargobind',    'Death of Guru Hargobind',     'death', 'kiratpur', array[['guru-hargobind', 'subject']], null),
  ('birth-baba-gurditta',     'Birth of Baba Gurditta',      'birth', null,       array[['baba-gurditta', 'subject']], null),
  ('death-baba-gurditta',     'Death of Baba Gurditta',      'death', null,       array[['baba-gurditta', 'subject']], null),
  ('birth-guru-tegh-bahadur', 'Birth of Guru Tegh Bahadur',  'birth', 'amritsar', array[['guru-tegh-bahadur', 'subject']], null),
  ('birth-guru-har-rai',      'Birth of Guru Har Rai',       'birth', 'kiratpur', array[['guru-har-rai', 'subject']], null),
  ('death-guru-har-rai',      'Death of Guru Har Rai',       'death', 'kiratpur', array[['guru-har-rai', 'subject']], null),
  ('birth-bhai-gurdas',       'Birth of Bhai Gurdas',        'birth', null,       array[['bhai-gurdas', 'subject']], null),
  ('death-bhai-gurdas',       'Death of Bhai Gurdas',        'death', null,       array[['bhai-gurdas', 'subject']], null),
  -- guruships: the bands on the timeline
  ('guruship-guru-ram-das',   'Guruship of Guru Ram Das',    'guruship', null, array[['guru-ram-das', 'guru']], null),
  ('guruship-guru-arjan-dev', 'Guruship of Guru Arjan Dev',  'guruship', null, array[['guru-arjan-dev', 'guru']], null),
  ('guruship-guru-hargobind', 'Guruship of Guru Hargobind',  'guruship', null, array[['guru-hargobind', 'guru']], null),
  ('guruship-guru-har-rai',   'Guruship of Guru Har Rai',    'guruship', null, array[['guru-har-rai', 'guru']], null),
  -- other events, for the map
  ('founding-ramdaspur',      'Founding of Ramdaspur (Amritsar)', 'founding', 'amritsar', array[['guru-ram-das', 'founder']], null),
  ('founding-kartarpur',      'Founding of Kartarpur',       'founding', 'kartarpur', array[['guru-arjan-dev', 'founder']], null),
  ('compilation-adi-granth',  'Compilation of the Adi Granth', 'composition', 'amritsar',
   array[['guru-arjan-dev', 'compiler'], ['bhai-gurdas', 'scribe']], null),
  ('detention-gwalior',       'Detention at Gwalior Fort',   'imprisonment', 'gwalior', array[['guru-hargobind', 'subject']],
   'Sources differ on the years: seeded as one wide range.'),
  ('battle-kartarpur',        'Battle of Kartarpur',         'battle', 'kartarpur', array[['guru-hargobind', 'commander']], null);

-- The dates, in Bikrami: commonly cited values, drafted from memory, every one to be checked
-- against a source. Year start and month system are left unknown: no source sets them here.
-- A structured date has a month (1 Chet ... 12 Phaggan) and sudi/vadi + tithi, or a solar
-- pravishte; samvat_approx is a year-level expression (1670~ about, [1693,1694] one of, ...).
create temp table kg_dates_seed (slug text, point text, samvat int, bk_month int, paksha text, tithi int,
                                 pravishte int, samvat_approx text) on commit drop;
insert into kg_dates_seed values
  ('birth-guru-ram-das',      'when',  1591,  8, 'vadi',  2, null, null),     -- Katak vadi 2
  ('death-guru-ram-das',      'when',  1638,  6, 'sudi',  3, null, null),     -- Bhadon sudi 3
  ('birth-guru-arjan-dev',    'when',  1620,  2, 'vadi',  7, null, null),     -- Vaisakh vadi 7
  ('death-guru-arjan-dev',    'when',  1663,  3, 'sudi',  4, null, null),     -- Jeth sudi 4
  ('birth-guru-hargobind',    'when',  1652,  4, null, null,   21, null),     -- 21 Harh (solar)
  ('death-guru-hargobind',    'when',  1701,  1, 'sudi',  5, null, null),     -- Chet sudi 5
  ('birth-baba-gurditta',     'when',  null, null, null, null, null, '1670~'),
  ('death-baba-gurditta',     'when',  null, null, null, null, null, '1695~'),
  ('birth-guru-tegh-bahadur', 'when',  1678,  2, 'vadi',  5, null, null),     -- Vaisakh vadi 5
  ('birth-guru-har-rai',      'when',  1686, 11, 'sudi', 13, null, null),     -- Magh sudi 13
  ('death-guru-har-rai',      'when',  1718,  8, 'vadi',  9, null, null),     -- Katak vadi 9
  ('birth-bhai-gurdas',       'when',  null, null, null, null, null, '1608?'),
  ('death-bhai-gurdas',       'when',  null, null, null, null, null, '[1693,1694]'),
  ('guruship-guru-ram-das',   'start', null, null, null, null, null, '1631'),
  ('guruship-guru-ram-das',   'end',   null, null, null, null, null, '1638'),
  ('guruship-guru-arjan-dev', 'start', null, null, null, null, null, '1638'),
  ('guruship-guru-arjan-dev', 'end',   null, null, null, null, null, '1663'),
  ('guruship-guru-hargobind', 'start', null, null, null, null, null, '1663'),
  ('guruship-guru-hargobind', 'end',   null, null, null, null, null, '1701'),
  ('guruship-guru-har-rai',   'start', null, null, null, null, null, '1701'),
  ('guruship-guru-har-rai',   'end',   null, null, null, null, null, '1718'),
  ('founding-ramdaspur',      'when',  null, null, null, null, null, '163X'),
  ('founding-kartarpur',      'when',  null, null, null, null, null, '165X'),
  ('compilation-adi-granth',  'when',  null, null, null, null, null, '1661'),
  ('detention-gwalior',       'when',  null, null, null, null, null, '[1666..1676]'),
  ('battle-kartarpur',        'when',  null, null, null, null, null, '1692');

insert into kg_concepts (slug, type, label, tradition, notes, provenance)
select slug, 'event', label, 'sikh', notes, 'ai_draft' from kg_events_seed
on conflict (slug) do nothing;
-- the English title is also the concept's English label, so search finds events like everything else
insert into kg_concept_labels (concept_id, label, variety, kind)
select c.id, s.label, 'english', 'alt' from kg_events_seed s join kg_concepts c on c.slug = s.slug
on conflict do nothing;
insert into kg_events (concept_id, event_type, provenance)
select c.id, s.type, 'ai_draft' from kg_events_seed s join kg_concepts c on c.slug = s.slug
on conflict (concept_id) do nothing;
insert into kg_dates (concept_id, point, calendar, samvat, bk_month, paksha, tithi, pravishte, samvat_approx,
                      source_id, provenance)
select c.id, s.point, case when s.pravishte is not null then 'bikrami_solar' else 'bikrami_lunar' end,
       s.samvat, s.bk_month, s.paksha, s.tithi, s.pravishte, s.samvat_approx, 'curator:seed', 'ai_draft'
  from kg_dates_seed s join kg_concepts c on c.slug = s.slug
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
