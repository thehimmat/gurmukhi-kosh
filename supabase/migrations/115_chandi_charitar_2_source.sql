-- 115: Chandi Charitar II, as printed in a Punjabi-translated Sri Dasam Granth (pp. 131-157), as a
-- curator-only corpus: a second witness to Dasam Granth's Chandi Charitar II, for comparing editions.
--
-- See pipeline/chandi-charitar-2/README.md.
-- The file is an extract with no title page or imprint, so who holds rights to its typing is unknown,
-- and the corpus is loaded curator-only (source_rights, 069; corpora, 070) until that is settled.
-- Publishing is one update, then re-run refresh_word_frequencies and refresh_word_corpus_stats, and
-- refresh word_writer_stats:
--   update source_rights set visibility = 'public', rights_status = 'permitted', licence = '…'
--    where code = 'chandi_charitar_2_dg';
--
-- One row per tuk; ang = the printed page. Shabad ids 950001-950064 (one per run of one chhand, or
-- titled section, and per chapter), ours. Ids in use: SGGS 1-5540, Dasam 7402+, Bhai Gurdas 40001+,
-- Sarbloh 900001-901559, Nand Lal 910061, Gur Sobha 920001-920483, Bhai Gurdas Singh 930001-930028,
-- Suraj Prakash 940001-941281. writer_id 47 is BaniDB's Guru Gobind Singh Ji, as for Dasam and Sarbloh.
--
-- The lines themselves are loaded by `npm run load:chandi-charitar-2` (or its build's load SQL), not here.

insert into source_rights (code, visibility, rights_status, notes) values
  ('chandi_charitar_2_dg', 'curator', 'pending',
   'Pages 131-157 of an unidentified Punjabi-translated Sri Dasam Granth (no title page or imprint; PDF made with Acrobat Distiller 3.0): the verse is public domain, the typing and translation''s rights holder is unknown')
on conflict (code) do nothing;

-- id 10 pinned, as 071 pinned 7, 078 8 and 104 9: production and a fresh replay must agree.
insert into sources (id, code, name, version, description, slug, kind, tier, standing, rank, page_unit,
                     searched_by_default, author, external_refs)
values (
  10, 'chandi_charitar_2_dg',
  'Chandi Charitar II (Punjabi-translated Dasam Granth, pp. 131-157)',
  'dg-pp131-157',
  'Chandi Charitar II, 8 chapters, 262 verses, one row per tuk, from "Chandi_Charitar_Part_2.pdf", pages 131-157 of a Punjabi-translated Sri Dasam Granth with no imprint, its verse read from the text layer (a Joy-like font). The translation is not loaded. A few typing slips repaired, misprints kept. Curator-only until its rights are settled.',
  'chandi-charitar-2', 'scripture', 'gurbani', 'gurbani', 15, 'Page',
  false, 'Guru Gobind Singh Ji', '{"banidb": "D"}'::jsonb
)
on conflict (code) do nothing;
select setval('sources_id_seq', (select max(id) from sources));

insert into shabads (id, writer_english, writer_id, ang_start, source_fk)
select v.id, 'Guru Gobind Singh Ji', 47, v.ang, (select id from sources where code = 'chandi_charitar_2_dg')
  from (values
(950001, 131), (950002, 131), (950003, 132), (950004, 132), (950005, 132), (950006, 132), (950007, 133), (950008, 133), (950009, 133), (950010, 134),
(950011, 135), (950012, 135), (950013, 135), (950014, 135), (950015, 135), (950016, 135), (950017, 136), (950018, 136), (950019, 136), (950020, 137),
(950021, 137), (950022, 137), (950023, 137), (950024, 139), (950025, 139), (950026, 139), (950027, 139), (950028, 140), (950029, 141), (950030, 141),
(950031, 142), (950032, 142), (950033, 143), (950034, 143), (950035, 143), (950036, 143), (950037, 144), (950038, 144), (950039, 144), (950040, 145),
(950041, 145), (950042, 145), (950043, 145), (950044, 146), (950045, 147), (950046, 147), (950047, 147), (950048, 147), (950049, 148), (950050, 149),
(950051, 149), (950052, 149), (950053, 149), (950054, 149), (950055, 150), (950056, 150), (950057, 150), (950058, 151), (950059, 151), (950060, 152),
(950061, 152), (950062, 152), (950063, 157), (950064, 157)
  ) v(id, ang)
on conflict (id) do nothing;
