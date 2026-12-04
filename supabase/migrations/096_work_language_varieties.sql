-- 096: the curator's language varieties for each work (docs/adr/001-one-kosh-tagged-dimensions.md).
--
-- The table proposed in #433, confirmed by the curator on 2026-12-03. These are assertions
-- (provenance 'human_verified'), not citations; a cited claim can sit beside any of them later.
-- Dates: none yet, since each needs a citation.
--
-- Claims are additive. A shabad-level claim is narrower than its work's, and a reader prefers the
-- narrowest scope: Dasam is Braj at work level, with Chaṇḍī dī Vār (Old Panjabi), Zafarnāmah and
-- the Hikayats (Persian) claimed per shabad.
--
-- Shabad ids are BaniDB's (lines.shabad_id), checked against api.banidb.com/v2/angs/<ang>/D:
--   7738, 7739, 7740  Chaṇḍī dī Vār, angs 119–127 (from "ਚੰਡੀ ਦੀ ਵਾਰ ॥" to "ਇਤਿ ਸ੍ਰੀ ਦੁਰਗਾ ਕੀ ਵਾਰ ਸਮਾਪਤੰ");
--                     7737 before it ends Chandi Charitra Ustat, 7741 after it is Gian Prabodh
--   12797             Zafarnāmah, angs 1389–1394
--   12798 – 12808     the Hikayats, angs 1394–1427 (from "ਹਿਕਾਇਤਾ ॥" to "…ਫ਼ਰਾਮੋਸ਼ ਕੁਨ ॥੨੧॥੧੨॥");
--                     555555 after them, ang 1428, is Chhand Chhakā Bhagautī Jū Kā
--
-- Safe to re-run: a claim already present is not added again.

with work_claims (code, variety) as (values
  ('sggs_banidb_v2',         'sant_bhasha'),
  ('sggs_banidb_v2',         'old_panjabi'),
  ('sggs_banidb_v2',         'lahndi'),
  ('sggs_banidb_v2',         'sahaskriti'),
  ('sggs_banidb_v2',         'gatha'),
  ('sggs_banidb_v2',         'persian'),
  ('dasam_banidb_v2',        'braj'),
  ('sarbloh_budha_dal',      'braj'),
  ('bhai_gurdas_banidb_v2',  'old_panjabi'),
  ('gurdas_singh_vaar_2008', 'old_panjabi'),
  ('nand_lal_ghazals',       'persian'),
  ('gur_sobha_iss',          'braj')
)
insert into language_variety_claims (source_fk, scope, variety, provenance, notes)
select s.id, 'work', w.variety, 'human_verified', 'Curator, 2026-12-03 (#433)'
  from work_claims w
  join sources s on s.code = w.code
 where not exists (
   select 1 from language_variety_claims c
    where c.source_fk = s.id and c.scope = 'work' and c.variety = w.variety);

-- Shabad claims need these Dasam shabads loaded. Where none is (a fresh replay, or a test fixture
-- holding a few other Dasam lines), they're skipped; where only some are, nothing is claimed.
do $$
declare
  dasam   bigint := (select id from sources where code = 'dasam_banidb_v2');
  wanted  int[]  := array[7738, 7739, 7740, 12797] || array(select generate_series(12798, 12808));
  present int;
begin
  select count(distinct shabad_id) into present
    from lines where source_fk = dasam and shabad_id = any (wanted);
  if present = 0 then
    raise notice '096: Dasam shabads % not loaded; shabad-level claims skipped', wanted;
    return;
  end if;
  if present <> cardinality(wanted) then
    raise exception '096: expected Dasam shabads % in lines, found % of them', wanted, present;
  end if;

  insert into language_variety_claims (source_fk, scope, shabad_id, variety, provenance, notes)
  select dasam, 'shabad', v.shabad_id, v.variety, 'human_verified', v.notes
    from (values
      (7738,  'old_panjabi', 'Chaṇḍī dī Vār; curator, 2026-12-03 (#433)'),
      (7739,  'old_panjabi', 'Chaṇḍī dī Vār; curator, 2026-12-03 (#433)'),
      (7740,  'old_panjabi', 'Chaṇḍī dī Vār; curator, 2026-12-03 (#433)'),
      (12797, 'persian',     'Zafarnāmah; curator, 2026-12-03 (#433)')
    union all
    select h, 'persian', 'Hikayats; curator, 2026-12-03 (#437)' from generate_series(12798, 12808) h
    ) v(shabad_id, variety, notes)
   where not exists (
     select 1 from language_variety_claims c
      where c.source_fk = dasam and c.scope = 'shabad'
        and c.shabad_id = v.shabad_id and c.variety = v.variety);
end;
$$;
