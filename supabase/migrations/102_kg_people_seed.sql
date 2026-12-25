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
-- The curator reviewed the seed on 11 Dec 2026: the last section applies that review, with the web
-- sources each correction was checked against.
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
  ('mahadev',              'ਮਹਾਂਦੇਵ',              'Mahāṁdev',            'Mahadev',
                           'Spelling to check: ਮਹਾਂਦੇਵ or ਮਹਾਦੇਵ (Mahādev); see Mahan Kosh.'),
  ('guru-arjan-dev',       'ਗੁਰੂ ਅਰਜਨ ਦੇਵ',        'Gurū Arjan Dev',      'Guru Arjan Dev',      null),
  ('mata-ganga',           'ਮਾਤਾ ਗੰਗਾ',            'Mātā Gaṅgā',          'Mata Ganga',          null),
  ('guru-hargobind',       'ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ',       'Gurū Harigobind',     'Guru Hargobind',      null),
  ('mata-damodari',        'ਮਾਤਾ ਦਮੋਦਰੀ',          'Mātā Damodarī',       'Mata Damodari',       null),
  ('mata-nanaki',          'ਮਾਤਾ ਨਾਨਕੀ',           'Mātā Nānakī',         'Mata Nanaki',         null),
  ('mata-marvahi',         'ਮਾਤਾ ਮਰਵਾਹੀ',          'Mātā Marvāhī',        'Mata Marvahi',
                           'Also called Mata Mahadevi. SGPC: Bibi Marwahi Ji (Mata Mahadevi Ji), daughter of Daya Ram and Bhagan of village Mandiali.'),
  ('baba-gurditta',        'ਬਾਬਾ ਗੁਰਦਿੱਤਾ',        'Bābā Gurdittā',       'Baba Gurditta',       null),
  ('guru-tegh-bahadur',    'ਗੁਰੂ ਤੇਗ ਬਹਾਦਰ',       'Gurū Teg Bahādar',    'Guru Tegh Bahadur',   null),
  ('guru-har-rai',         'ਗੁਰੂ ਹਰਿ ਰਾਇ',         'Gurū Hari Rāi',       'Guru Har Rai',        null),
  ('bhai-bidhi-chand',     'ਭਾਈ ਬਿਧੀ ਚੰਦ',         'Bhāī Bidhī Cand',     'Bhai Bidhi Chand',    null),
  ('lal-chand',            'ਲਾਲ ਚੰਦ',              'Lāl Cand',            'Lal Chand',           'Son of Bhai Bidhi Chand.'),
  ('bhai-gurdas',          'ਭਾਈ ਗੁਰਦਾਸ',           'Bhāī Gurdās',         'Bhai Gurdas',         null),
  -- added in the curator's review (11 Dec 2026); English labels until a source gives the Gurmukhi spelling
  ('mata-ananti',          'Mata Ananti',          null,                  'Mata Ananti',
                           'Wife of Baba Gurditta, mother of Guru Har Rai. Also called Natti, Nihalo, Bassi, and later Nihal Kaur. Gurmukhi spelling to check.'),
  ('dhir-mal',             'Dhir Mal',             null,                  'Dhir Mal',            'Elder brother of Guru Har Rai. Gurmukhi spelling to check.'),
  ('bibi-viro',            'Bibi Viro',            null,                  'Bibi Viro',           'Daughter of Guru Hargobind. Gurmukhi spelling to check.'),
  ('suraj-mal',            'Suraj Mal',            null,                  'Suraj Mal',           'Son of Guru Hargobind. Gurmukhi spelling to check.'),
  ('atal-rai',             'Atal Rai',             null,                  'Atal Rai',            'Son of Guru Hargobind. Gurmukhi spelling to check.'),
  ('ani-rai',              'Ani Rai',              null,                  'Ani Rai',             'Son of Guru Hargobind; sources differ on his mother. Gurmukhi spelling to check.');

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

-- Other names and spellings the curator's review recorded.
insert into kg_concept_labels (concept_id, label, variety, kind)
select c.id, v.label, v.variety, 'alt'
  from (values ('guru-ram-das', 'ਗੁਰੂ ਰਾਮ ਦਾਸ', null), ('mata-marvahi', 'Mata Mahadevi', 'english'),
               ('mata-ananti', 'Natti', 'english'), ('mata-ananti', 'Nihalo', 'english'), ('mata-ananti', 'Bassi', 'english'),
               ('mata-ananti', 'Nihal Kaur', 'english')) v (slug, label, variety)
  join kg_concepts c on c.slug = v.slug
on conflict do nothing;

-- ── Places ────────────────────────────────────────────────────────────────────────────────────
-- Coordinates are the modern town centre. Kartarpur is the one in Jalandhar district (founded by
-- Guru Arjan), not Kartarpur on the Ravi.
create temp table kg_places_seed (slug text, label text, english text, lat float8, lng float8, modern text,
                                  former text[], notes text) on commit drop;
insert into kg_places_seed values
  ('amritsar',  'ਅੰਮ੍ਰਿਤਸਰ', 'Amritsar',  31.6340, 74.8723, 'Amritsar',        array['ਰਾਮਦਾਸਪੁਰ', 'ਗੁਰੂ ਕਾ ਚੱਕ', 'ਚੱਕ ਰਾਮਦਾਸ'], null),
  ('goindwal',  'ਗੋਇੰਦਵਾਲ',  'Goindwal',  31.3713, 75.1478, 'Goindwal Sahib',  array[]::text[], null),
  ('kartarpur', 'ਕਰਤਾਰਪੁਰ',  'Kartarpur', 31.4413, 75.4989, 'Kartarpur (Jalandhar)', array[]::text[],
                'The Doaba Kartarpur, not Kartarpur on the Ravi.'),
  ('kiratpur',  'ਕੀਰਤਪੁਰ',   'Kiratpur',  31.1818, 76.5716, 'Kiratpur Sahib',  array[]::text[], null),
  ('lahore',    'ਲਾਹੌਰ',     'Lahore',    31.5497, 74.3436, 'Lahore',          array[]::text[],
                'Gurdwara Dera Sahib, the site of Guru Arjan Dev''s martyrdom, is about 31.588, 74.310.'),
  ('gwalior',   'ਗਵਾਲੀਅਰ',   'Gwalior',   26.2183, 78.1828, 'Gwalior',         array[]::text[],
                'Gwalior Fort itself is about 26.231, 78.169.'),
  ('guru-ki-wadali', 'Guru ki Wadali', 'Guru ki Wadali', null, null, null, array[]::text[],
                'About 7 km west of Amritsar; Gurdwara Chheharta Sahib is about 1 km to its north-west. Gurmukhi spelling to add.');

insert into kg_concepts (slug, type, label, notes, provenance)
select slug, 'place', label, notes, 'ai_draft' from kg_places_seed
on conflict (slug) do nothing;
insert into kg_places (concept_id, lat, lng, modern_name, precision, provenance)
select c.id, s.lat, s.lng, s.modern, 'settlement', 'ai_draft' from kg_places_seed s join kg_concepts c on c.slug = s.slug
 where s.lat is not null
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
  ('arjan-ganga',        array['guru-arjan-dev', 'mata-ganga'],    array['guru-hargobind'],
   'Some accounts mention an earlier wife (Ram Dei); weakly attested.'),
  ('hargobind-damodari', array['guru-hargobind', 'mata-damodari'], array['baba-gurditta'],
   'Most sources give Guru Hargobind three wives; a minority hold he had only one (Mata Nanaki). Wikipedia also lists a Mata Kaula, not in standard accounts.'),
  ('hargobind-nanaki',   array['guru-hargobind', 'mata-nanaki'],   array['guru-tegh-bahadur'],
   'Another account dates this wedding 28 March 1620.'),
  ('hargobind-marvahi',  array['guru-hargobind', 'mata-marvahi'],  array[]::text[],
   'Another account dates this wedding 10 July 1620.'),
  ('gurditta-wife',      array['baba-gurditta'],                   array['guru-har-rai'],
   'His wife was Mata Ananti (see the web: claims). Wedding dated 17 April 1621 or 1624, by source.'),
  ('bidhi-chand-wife',   array['bhai-bidhi-chand'],                array['lal-chand'],
   'Wife not found in the sources checked.');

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
  ('birth-bhai-gurdas',       'when',  null, null, null, null, null, '1608~'),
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

-- ── The curator's review (11 Dec 2026) ────────────────────────────────────────────────────────
-- The seed above was checked row by row. Its verdicts land here: Correct -> approved, Unsure ->
-- needs_work, Fix -> the corrected value. Every claim the curator checked against a source is its
-- own row citing that source (provenance human_verified), beside the seed's row, so sources that
-- disagree stay side by side. Claims the curator added with no source yet cite
-- curator:review-2026-12-11. Statuses are set only on rows still unreviewed, so a re-run never
-- undoes a later review.
insert into kg_sources (source_id, kind, title, tier, url) values
  ('web:basicsofsikhi-guru-hargobind', 'web', 'Basics of Sikhi: Guru Hargobind Sahib Ji', 'commentary', 'https://basicsofsikhi.com/post/guru-hargobind-sahib-ji'),
  ('web:basicsofsikhi-guru-har-rai',   'web', 'Basics of Sikhi: Guru Har Rai Ji', 'commentary', 'https://www.basicsofsikhi.com/post/guru-har-rai-ji'),
  ('web:sikhnet-98036',                'web', 'SikhNet (node 98036)', 'commentary', 'https://sikhnet.com/node/98036'),
  ('web:searchgurbani-guru-hargobind', 'web', 'SearchGurbani: Guru Hargobind', 'commentary', 'https://searchgurbani.com/gurus/guruhargobindi4'),
  ('web:wikipedia-baba-gurditta',      'web', 'Wikipedia: Baba Gurditta', 'commentary', 'https://en.wikipedia.org/wiki/Baba_Gurditta'),
  ('web:wikipedia-mata-nihal-kaur',    'web', 'Wikipedia: Mata Nihal Kaur', 'commentary', 'https://en.wikipedia.org/wiki/Mata_Nihal_Kaur'),
  ('web:wikipedia-bidhi-chand',        'web', 'Wikipedia: Bidhi Chand', 'commentary', 'https://en.wikipedia.org/wiki/Bidhi_Chand'),
  ('web:sgpc-310',                     'web', 'SGPC (page 310): Guru Hargobind', 'commentary', 'https://sgpc.net/?p=310'),
  ('web:sikh-encyclopedia-8531',       'web', 'The Sikh Encyclopedia (entry 8531)', 'commentary', 'https://www.thesikhencyclopedia.com/?p=8531'),
  ('web:allaboutsikhs-10-july',        'web', 'All About Sikhs: Today in Sikh History, 10th July (quoting Mahan Kosh)', 'commentary',
   'https://www.allaboutsikhs.com/today-in-sikh-history-10th-july')
on conflict (source_id) do nothing;
insert into kg_sources (source_id, kind, title)
values ('curator:review-2026-12-11', 'curator', 'Curator''s review of the people seed (11 Dec 2026)')
on conflict (source_id) do nothing;

-- Dates as each source gives them.
create temp table kg_review_dates (slug text, point text, calendar text, samvat int, bk_month int, paksha text, tithi int,
                                   pravishte int, samvat_approx text, as_written text, source_id text, provenance text,
                                   status text, notes text) on commit drop;
insert into kg_review_dates values
  ('birth-guru-hargobind', 'when', 'bikrami_lunar', 1652, 4, 'vadi', 1, null, null, 'Harh Vadi 1, 1652 B',
   'web:basicsofsikhi-guru-hargobind', 'human_verified', 'needs_work', 'Sources disagree (21 Harh, solar, is also cited).'),
  ('birth-guru-har-rai', 'when', 'bikrami_lunar', 1687, 11, 'sudi', 13, null, null, 'Magh Sudi 13 Sammat 1687 Bikrami',
   'web:sikhnet-98036', 'human_verified', 'needs_work', 'The year differs from the seed''s 1686 by reckoning.'),
  ('birth-guru-har-rai', 'when', 'bikrami_lunar', 1687, 11, 'sudi', 14, null, null, 'Magh Sudi 14, 1687 B',
   'web:basicsofsikhi-guru-har-rai', 'human_verified', 'needs_work', null),
  ('death-guru-har-rai', 'when', 'bikrami_lunar', 1718, 8, 'vadi', 9, null, null, 'Kattak Vadi 9, 1718 B',
   'web:basicsofsikhi-guru-har-rai', 'human_verified', 'approved', null),
  ('death-bhai-gurdas', 'when', 'bikrami_lunar', 1686, 6, 'sudi', 5, null, null, 'fifth day of the light half of Bhadon, Sambat 1686',
   'web:searchgurbani-guru-hargobind', 'human_verified', 'needs_work', 'Much earlier than other accounts (Samvat 1693 or 1694).'),
  ('birth-baba-gurditta', 'when', 'bikrami_lunar', 1670, 8, 'sudi', 15, null, null, 'full moon of Katak, 1613 (Gregorian year)',
   'web:wikipedia-baba-gurditta', 'rule_derived', 'unreviewed',
   'The source gives the full moon of Katak in 1613 CE, at Daroli Bhai; the Samvat year is worked out from it (counted from Chet).'),
  ('death-baba-gurditta', 'when', 'bikrami_lunar', null, null, null, null, null, '[1694,1695]', '15 March 1638 (Gregorian)',
   'web:wikipedia-baba-gurditta', 'rule_derived', 'needs_work', 'The source gives a Gregorian date; the Samvat year depends on reckoning.');
insert into kg_dates (concept_id, point, calendar, samvat, bk_month, paksha, tithi, pravishte, samvat_approx, as_written,
                      source_id, provenance, review_status, notes)
select c.id, r.point, r.calendar, r.samvat, r.bk_month, r.paksha, r.tithi, r.pravishte, r.samvat_approx, r.as_written,
       r.source_id, r.provenance, r.status, r.notes
  from kg_review_dates r join kg_concepts c on c.slug = r.slug
on conflict do nothing;

-- Guru Hargobind's weddings, per Mahan Kosh as quoted on allaboutsikhs.com (solar dates).
insert into kg_dates (union_id, calendar, samvat, bk_month, pravishte, as_written, source_id, provenance, review_status, notes)
select u.id, 'bikrami_solar', v.samvat, v.m, v.p, v.w, 'web:allaboutsikhs-10-july', 'human_verified', 'needs_work',
       'Check against Mahan Kosh and Suraj Prakash.'
  from (values ('hargobind-damodari', 1661, 6, 12, 'Bhadon 12, Samvat 1661'),
               ('hargobind-nanaki',   1670, 2,  8, 'Vaisakh 8, Samvat 1670'),
               ('hargobind-marvahi',  1672, 5, 11, 'Sawan 11, Samvat 1672')) v (key, samvat, m, p, w)
  join kg_unions u on u.key = v.key
on conflict do nothing;

-- Partners, with the order of Guru Hargobind's marriages.
insert into kg_union_members (union_id, person_id, union_order, source_id, provenance, review_status)
select u.id, c.id, v.ord, v.src, 'human_verified', v.status
  from (values ('hargobind-damodari', 'guru-hargobind', null::int, 'web:sgpc-310', 'approved'),
               ('hargobind-damodari', 'mata-damodari',  null, 'web:sgpc-310', 'approved'),
               ('hargobind-nanaki',   'guru-hargobind', null, 'web:sgpc-310', 'approved'),
               ('hargobind-nanaki',   'mata-nanaki',    null, 'web:sgpc-310', 'approved'),
               ('hargobind-marvahi',  'guru-hargobind', null, 'web:sgpc-310', 'approved'),
               ('hargobind-marvahi',  'mata-marvahi',   null, 'web:sgpc-310', 'approved'),
               ('hargobind-damodari', 'guru-hargobind', 1, 'web:allaboutsikhs-10-july', 'needs_work'),
               ('hargobind-nanaki',   'guru-hargobind', 2, 'web:allaboutsikhs-10-july', 'needs_work'),
               ('hargobind-marvahi',  'guru-hargobind', 3, 'web:allaboutsikhs-10-july', 'needs_work'),
               ('gurditta-wife',      'baba-gurditta',  null, 'web:wikipedia-baba-gurditta', 'approved'),
               ('gurditta-wife',      'mata-ananti',    null, 'web:wikipedia-baba-gurditta', 'approved')) v (key, person, ord, src, status)
  join kg_unions u on u.key = v.key join kg_concepts c on c.slug = v.person
on conflict do nothing;

-- Children, each with the source that places them.
insert into kg_union_children (union_id, child_id, birth_order, source_id, provenance, review_status, notes)
select u.id, c.id, v.ord, v.src, 'human_verified', v.status, v.notes
  from (values ('arjan-ganga',        'guru-hargobind',    null::int, 'web:basicsofsikhi-guru-hargobind', 'approved', 'Only child.'),
               ('hargobind-damodari', 'baba-gurditta',     null, 'web:basicsofsikhi-guru-hargobind', 'approved', null),
               ('hargobind-nanaki',   'guru-tegh-bahadur', null, 'web:basicsofsikhi-guru-hargobind', 'approved', null),
               ('gurditta-wife',      'guru-har-rai',      2,    'web:wikipedia-mata-nihal-kaur', 'approved', null),
               ('gurditta-wife',      'dhir-mal',          1,    'web:wikipedia-mata-nihal-kaur', 'approved', 'Elder brother of Guru Har Rai.'),
               ('bidhi-chand-wife',   'lal-chand',         null, 'web:wikipedia-bidhi-chand', 'approved', null),
               ('hargobind-nanaki',   'ani-rai',           null, 'web:searchgurbani-guru-hargobind', 'needs_work', 'Sources differ on his mother.'),
               ('hargobind-marvahi',  'ani-rai',           null, 'web:basicsofsikhi-guru-hargobind', 'needs_work', 'Sources differ on his mother.'),
               ('hargobind-damodari', 'bibi-viro',         null, 'curator:review-2026-12-11', 'needs_work', 'Source to cite.'),
               ('hargobind-marvahi',  'suraj-mal',         null, 'curator:review-2026-12-11', 'needs_work', 'Source to cite.'),
               ('hargobind-nanaki',   'atal-rai',          null, 'curator:review-2026-12-11', 'needs_work', 'Source to cite.')) v (key, child, ord, src, status, notes)
  join kg_unions u on u.key = v.key join kg_concepts c on c.slug = v.child
on conflict do nothing;

-- Guru ki Wadali: placed from Gurdwara Chheharta Sahib (31.6222, 74.7945), which lies about
-- 1 km north-west of the village. Approximate until checked.
insert into kg_places (concept_id, lat, lng, modern_name, precision, provenance, review_status)
select c.id, 31.615, 74.8, 'Guru ki Wadali', 'approximate', 'human_verified', 'needs_work'
  from kg_concepts c where c.slug = 'guru-ki-wadali'
on conflict (concept_id) do nothing;

-- Places of events.
insert into kg_event_places (event_id, place_id, source_id, provenance, review_status)
select e.id, p.id, v.src, 'human_verified', 'approved'
  from (values ('birth-guru-hargobind', 'guru-ki-wadali', 'web:basicsofsikhi-guru-hargobind'),
               ('birth-guru-har-rai',   'kiratpur',       'web:sikh-encyclopedia-8531'),
               ('death-guru-har-rai',   'kiratpur',       'web:sikh-encyclopedia-8531')) v (event, place, src)
  join kg_concepts e on e.slug = v.event join kg_concepts p on p.slug = v.place
on conflict do nothing;

-- Associations.
insert into kg_relations (from_concept, to_concept, type, source_id, provenance, review_status)
select a.id, b.id, v.type, 'web:wikipedia-bidhi-chand', 'human_verified', 'approved'
  from (values ('bhai-bidhi-chand', 'served', 'guru-arjan-dev'), ('bhai-bidhi-chand', 'served', 'guru-hargobind'),
               ('bhai-bidhi-chand', 'fought_with', 'guru-hargobind')) v (a, type, b)
  join kg_concepts a on a.slug = v.a join kg_concepts b on b.slug = v.b
on conflict do nothing;

-- Verdicts on the seed's own rows. Unsure: these dates; everything else checked was Correct.
update kg_dates d set review_status = case when c.slug in ('birth-bhai-gurdas', 'birth-guru-hargobind', 'birth-guru-har-rai',
                                                           'death-bhai-gurdas', 'death-baba-gurditta')
                                           then 'needs_work' else 'approved' end
  from kg_concepts c
 where c.id = d.concept_id and d.source_id = 'curator:seed' and d.review_status = 'unreviewed';
update kg_event_places set review_status = 'approved' where source_id = 'curator:seed' and review_status = 'unreviewed';
update kg_union_members set review_status = 'approved' where source_id = 'curator:seed' and review_status = 'unreviewed';
update kg_union_children set review_status = 'approved' where source_id = 'curator:seed' and review_status = 'unreviewed';
update kg_relations set review_status = 'approved' where source_id = 'curator:seed' and review_status = 'unreviewed';
update kg_places p set review_status = 'approved'
  from kg_concepts c where c.id = p.concept_id and p.review_status = 'unreviewed'
   and c.slug in ('amritsar', 'goindwal', 'kartarpur', 'kiratpur', 'lahore', 'gwalior');
update kg_event_participants x set review_status = 'approved'
  from kg_concepts e, kg_concepts p
 where e.id = x.event_id and p.id = x.person_id and x.source_id = 'curator:seed' and x.review_status = 'unreviewed'
   and e.slug = 'compilation-adi-granth' and p.slug = 'bhai-gurdas';

-- The review's notes on events and where they happened.
update kg_concepts c set notes = v.notes
  from (values
    ('birth-guru-hargobind',   'Sources disagree on the date (21 Harh, solar, or Harh vadi 1, Samvat 1652); Gregorian equivalents cited include 6 June, 19 June and 5 July 1595.'),
    ('birth-guru-har-rai',     'Year differs by reckoning (Samvat 1686 or 1687). Most English sources give 16 Jan 1630.'),
    ('founding-ramdaspur',     'Usually Samvat 1631-1634; some date Guru Amar Das''s instruction earlier (c. Samvat 1627).'),
    ('compilation-adi-granth', 'Completed and installed Bhadon sudi 1, Samvat 1661.'),
    ('detention-gwalior',      'Length and years disputed; the range covers both accounts.'),
    ('battle-kartarpur',       'In Vaisakh.'),
    ('death-guru-hargobind',   'Gregorian equivalents cited vary (3 or 19 March 1644).'),
    ('birth-bhai-gurdas',      'Other years are also cited.')) v (slug, notes)
 where c.slug = v.slug and c.notes is null;
update kg_event_places x set notes = v.notes
  from (values ('birth-guru-ram-das', 'Chuna Mandi, Lahore.'), ('compilation-adi-granth', 'Ramsar, Amritsar.'),
               ('birth-guru-tegh-bahadur', 'Guru ke Mahal, Amritsar.'),
               ('death-guru-arjan-dev', 'Gurdwara Dera Sahib marks the site.')) v (slug, notes),
       kg_concepts e
 where e.id = x.event_id and e.slug = v.slug and x.source_id = 'curator:seed' and x.notes is null;

notify pgrst, 'reload schema';
