-- 110: written texts as sources: the Suraj Prakash verse and Bhai Vir Singh's commentary on it.
--
-- The next extraction pass drafts claims from the Suraj Prakash itself. Each aṇshū is two sources:
--   text:sp-r7-025     Kavi Santokh Singh's verse, tier original, one passage per numbered verse
--   text:sp-vs-r7-025  Bhai Vir Singh's commentary, tier commentary, his glosses per verse
-- (kg-extract kg_extract/sp.py writes them in the passage-file format; pipeline/graph/load.ts loads
-- them like any other passage file). The typed edition is curator-only, like everything in kg_.

alter table kg_sources drop constraint if exists kg_sources_source_id_check;
alter table kg_sources add constraint kg_sources_source_id_check
  check (source_id ~ '^(katha|scan|curator|web|text):[a-z0-9][a-z0-9_-]*$');
alter table kg_sources drop constraint if exists kg_sources_kind_check;
alter table kg_sources add constraint kg_sources_kind_check check (kind in ('katha', 'scan', 'curator', 'web', 'text'));

notify pgrst, 'reload schema';
