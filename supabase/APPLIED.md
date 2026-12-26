# Applied-migration ledger — the shared production database

Production is the self-hosted Postgres on the Oracle VM (`selfhost/`) since 2026-10-28. Before that
it was the Supabase project `brczghxvpfikezsevbkh` (paused 2026-11-11, #419); entries up to the
cutover were applied there.

Three repos have historically applied migrations to this one database: **gurmukhi-kosh**
(this repo, `supabase/migrations/001..031`), **gurmukhi-search** (`001..007`), and
**gurmukhi-voice-search** (`001`). Their numbering collides and, until this ledger, nothing
recorded what had been applied or in what order. This file plus the server-side ledger fix
that (#101).

## Governance (decided in #101)

1. **gurmukhi-kosh owns the schema.** Every future migration lands in THIS repo's
   `supabase/migrations/` with the next `NNN_` number, even when the motivating feature
   lives in gurmukhi-search or gurmukhi-voice-search. Sibling repos add no new migration
   files.
2. **Apply through the Apply migration workflow** (Actions → Apply migration, or
   `gh workflow run migrate.yml -f migration=NNN_name.sql`; `selfhost/README.md`, Migrations).
   It runs the file from main in one transaction and refuses one this file already records.
   Then add an entry below, quoting psql's output, in a reviewed commit.
3. **This file is the authority on applied order since the cutover.** The workflow doesn't
   write `supabase_migrations.schema_migrations`; that table (still in the database and its
   backups) holds the Supabase-era ledger, which the reconciliation below mirrors.
4. Sibling repos' historical migrations are vendored read-only under
   `supabase/migrations-imported/<repo>/` so CI's RLS gate lints everything that shaped
   this database. They are records of what ran, not scripts to re-run. The UNFILED entries'
   SQL, copied from the server ledger, is under `supabase/migrations-imported/unfiled/`, and
   statements run by hand in the dashboard SQL editor are under
   `supabase/migrations-imported/dashboard/`.
6. **Migrations are tested locally first** (`tests/db/`, #242): `npm test` replays everything
   above into an in-process Postgres in ledger order. Anything applied outside a repo migration
   file (a dashboard statement) is also added to `supabase/migrations-imported/dashboard/` and
   to the replay order in `tests/db/replay.ts`, so the replay keeps matching production.
5. RPC signatures shared with deployed clients change **add-then-remove**, never in
   place (two apps deploy against this schema independently).

## Reconciliation: server ledger vs repo files (as of 2026-09-01)

46 server-ledger entries; 39 repo files. Seven applied migrations have no file in any
repo (marked **UNFILED** — their SQL exists only in the database), and one repo file has
no ledger entry (applied via the dashboard SQL editor, marked below the table).

| # | Applied (ledger version) | Ledger name | Repo file |
|---|---|---|---|
| 1 | 20260521172611 | initial_schema | kosh `001_schema.sql` |
| 2 | 20260521172733 | rls_read_policies | **UNFILED** (early read policies; superseded by `022_rls_lockdown`) |
| 3 | 20260521204516 | add_sources_table | **UNFILED** (later folded into `001_schema.sql` as it stands today) |
| 4 | 20260526175322 | search_functions | search `001_search_functions.sql` |
| 5 | 20260528152334 | word_features | kosh `002_word_features.sql` |
| 6 | 20260603151852 | add_phonetic_ipa_voice_search | voice-search `001_add_phonetic_ipa.sql` |
| 7 | 20260603152332 | bulk_update_phonetic_ipa_fn | **UNFILED** (voice-search) |
| 8 | 20260603181130 | improve_phonetic_search_word_similarity | **UNFILED** (voice-search) |
| 9 | 20260603181237 | fix_phonetic_search_explicit_threshold | **UNFILED** (voice-search) |
| 10 | 20260611031618 | provenance_review | kosh `003_provenance_review.sql` |
| 11 | 20260611031633 | pronunciation_audio | kosh `004_pronunciation_audio.sql` |
| 12 | 20260611031638 | word_sets | kosh `005_word_sets.sql` |
| 13 | 20260622140406 | 006_computed_layers | kosh `006_computed_layers.sql` |
| 14 | 20260622211940 | 007_fix_stem_groups_index | kosh `007_fix_stem_groups_index.sql` |
| 15 | 20260625130346 | word_and_letterset_functions | search `002_word_and_letterset_functions.sql` |
| 16 | 20260626043027 | 008_writer_stats_name | kosh `008_writer_stats_name.sql` |
| 17 | 20260629035219 | optimize_lines_by_word_ids | search `003_optimize_lines_by_word_ids.sql` |
| 18 | 20260629040129 | lines_by_word_ids_dynamic_plan | **UNFILED** (search follow-up to its 003) |
| 19 | 20260629184927 | words_index | search `004_words_index.sql` |
| 20 | 20260630045034 | grammar_rules | kosh `009_grammar_rules.sql` |
| 21 | 20260630052040 | line_translations | kosh `010_line_translations.sql` |
| 22 | 20260630142245 | 011_grammar_padarth | kosh `011_grammar_padarth.sql` |
| 23 | 20260630165703 | 012_verb_form_rules | kosh `012_verb_form_rules.sql` |
| 24 | 20260701030649 | health_stats | kosh `013_health_stats.sql` |
| 25 | 20260701031419 | health_stats_timeout | **UNFILED** (kosh tweak to `013_health_stats.sql`) |
| 26 | 20260701052006 | flags | kosh `014_flags.sql` |
| 27 | 20260701145403 | health_stats_flags | kosh `015_health_stats_flags.sql` |
| 28 | 20260701153722 | flag_heatmap | kosh `016_flag_heatmap.sql` |
| 29 | 20260716135857 | 017_sikhri_source | kosh `017_sikhri_source.sql` |
| 30 | 20260722131028 | 018_shackle_source | kosh `018_shackle_source.sql` |
| 31 | 20260722131423 | 018b_etymology_source_code | **UNFILED** (kosh follow-up to 018) |
| 32 | 20260723044042 | 019_scoped_delete_indexes | kosh `019_scoped_delete_indexes.sql` |
| 33 | 20260723050615 | 020_spelling_candidate | kosh `020_spelling_candidate.sql` |
| 34 | 20260723060735 | 021_spelling_review | kosh `021_spelling_review.sql` |
| 35 | 20260728162542 | rls_lockdown | kosh `022_rls_lockdown.sql` |
| 36 | 20260804000001 | lexeme_form_model | kosh `023_lexeme_form_model.sql` |
| 37 | 20260805212506 | definitions_parsed | kosh `024_definitions_parsed.sql` |
| 38 | 20260811204717 | 026_inflection_desc_direct_rename | kosh `026_inflection_desc_direct_rename.sql` |
| 39 | 20260812175353 | 027_words_search_fold | kosh `027_words_search_fold.sql` |
| 40 | 20260815181910 | 028_word_corpus_stats | kosh `028_word_corpus_stats.sql` |
| 41 | 20260816182316 | 029_dasam_bani_source | kosh `029_dasam_bani_source.sql` |
| 42 | 20260818005344 | 030_refresh_fns_postgrest_safe | kosh `030_refresh_fns_postgrest_safe.sql` |
| 43 | 20260827220032 | lines_corpus_rank | kosh `031_lines_corpus_rank.sql` |
| 44 | 20260827220226 | corpus_ordered_search | search `005_corpus_ordered_search.sql` |
| 45 | 20260828151712 | multi_select_filters | search `006_multi_select_filters.sql` |
| 46 | 20260828152404 | search_rpc_single_value_compat | search `007_single_value_rpc_compat.sql` |
| 47 |  20260917191135 | 032_number_occurrences | kosh `032_number_occurrences.sql` |

`number_occurrences` was populated on 2026-09-20 by a one-time server-side SQL
transliteration of `lib/gurmukhi-numerals.ts` (48,119 rows), verified against that
classifier and then dropped. `npm run ingest:numbers` is the supported rebuild and
replaces those rows wholesale — see `pipeline/numbers/populate.ts`.

| 48 | 20260923123133 | 033_number_search_rpcs | kosh `033_number_search_rpcs.sql` |

Migration 033 adds `list_number_roles` and `search_number_lines`, whose only consumer is
the **gurmukhi-search** shell. It lands here per rule 1 above: kosh owns the schema even
when the motivating feature lives in a sibling repo.

| 49 | 20260923131352 | 034_number_lines_all_offsets | kosh `034_number_lines_all_offsets.sql` |

Migration 034 adds `char_starts`/`char_ends` to `search_number_lines` so a line holding the
same number twice highlights both. The scalar `char_start`/`char_end` stay until search has
shipped against the arrays — rule 5, add-then-remove for signatures a deployed sibling reads.
Migration 036 dropped them.

| 50 | 20260930142606 | 035_pos_mappings_form_labels | kosh `035_pos_mappings_form_labels.sql` |

Migration 035 seeds the five Shackle POS labels 023 left unmapped (#29). Data only; the
table's reader landed in the same change (`lib/grammar-view.ts` `normalizePos`).

| 51 | 20260930143950 | 036_number_lines_drop_scalar_offsets | kosh `036_number_lines_drop_scalar_offsets.sql` |
| 52 | 20261007192220 | 038_sarbloh_sources | kosh `038_sarbloh_sources.sql` |

Kosh `039_merge_sarbloh_sources.sql` (2026-10-07) has no server-ledger entry. Its line move and the stats
rebuild ran through the MCP. The rest of it ran from the dashboard SQL editor, because the MCP holds back
destructive statements for a confirmation: the delete of the emptied avatar source row and the description
update. The file is idempotent.

| 53 | 20261009223201 | 040_word_forms_readings | kosh `040_word_forms_readings.sql` |

Migration 040 drops 002's `(lexeme_id, word_id)` unique index so a membership can carry several
readings and sources (#30 decision 4), ahead of the Shackle form links (#18). `word_forms` was empty
when it ran.

| 54 | 20261010033406 | 041_padarth_glosses | kosh `041_padarth_glosses.sql` |

| 55 | 20261013162934 | 042_aunkar_rule_syncretism | kosh `042_aunkar_rule_syncretism.sql` |

| 56 | 20261013171500 | 043_aunkar_not_a_word_level_rule | kosh `043_aunkar_not_a_word_level_rule.sql` |

Migration 043 follows 042 within the same review (#187). Re-verifying the rest of the Viakaran
findings against the new text layer turned up two more roles for a final aunkar: invariant
adjectives agreeing with feminine and plural nouns (p.356, ਖੁਆਰੁ and ਥਿਰੁ) and ਹੁਕਮੀ ਭਵਿੱਖਤ third
person plural verbs (p.270, -ਨੁ against present -ਨਿ). So 042's remaining "masculine, singular"
claim was still too strong, and the rule is retired as a word-level predictor rather than narrowed
a third time. Registry row only.

| 57 | 20261013232302 | 044_lines_first_letters | kosh `044_lines_first_letters.sql` |

Migration 044 makes first-letter search answer within the anon role's 3s statement timeout: every
query of two or more letters used to time out. It adds `lines.first_letters`, the first code point of
each word in position order, with a `text_pattern_ops` index, and `refresh_line_first_letters()`
(service role only), which the ingest now calls. It also replaces the body of
`search_first_letters(text[], text[], text[], bigint[], int, int, int, int)` with an indexed prefix
match; the signature is unchanged.
- Before applying, ran it in a rolled-back transaction and timed the RPC as anon: 39–721 ms, with line
  counts identical to the old function (ਸਨਕਪ 8, ਸ_ਕ 2,292, ਹ 7,654, ਮਨਮ 30).
- Verified live after applying: 171,880 lines keyed (the 2 lines with no words stay null).
  `search.atthebunga.com/api/search?mode=first_letter` answers in 0.3–0.7 s warm.

Migration 042 corrects AUNKAR_NOM_SG in `grammar_rules` (#187). Sahib Singh states at Gurbani
Viakaran pp.77-78 that final aunkar marks the accusative singular as well as the nominative, and
explains the syncretism historically; the p.62 kaarak table shows the same. The rule had stood
`verified = true` asserting nominative "applied uniformly", because 025 left that call to #27 and
#27 was closed without it. Registry row only: `word_grammar` has held 0 rows for every rule code
since 037. MUKTA_OBL_SG and SIHARI_OBL_SG were re-checked against the same new text layer and are
correct as 025 left them, so they are untouched.

Migration 041 adds `padarth_glosses`, `padarth_gloss_occurrences` and `padarth_case_evidence` for
Sahib Singh's pad-arth split into terms (#165). Applied 2026-10-10 through the MCP; verified after: all
three tables have RLS on and a public read policy, and are empty until
`npm run ingest:padarth:glosses` runs.

Migration 036 is the remove half of 034's add-then-remove: search_number_lines no longer
returns the scalar `char_start`/`char_end`. Verified gurmukhi-search production (f6ec668,
live since 2026-09-23) reads the arrays first; results for value 1 over author/ghar were
identical before and after (713 lines; the double-੧ heading still returns [25, 31]).

**In repo but not in the ledger:** kosh `025_viakaran_rule_corrections.sql` (added
2026-08-06) — applied outside the MCP (dashboard SQL editor), so the server ledger never
recorded it. It IS live (its rule corrections are visible in `grammar_rules`).

Same for kosh `037_archive_inferred_grammar.sql` (applied 2026-10-06 via the dashboard
SQL editor: the MCP's destructive-statement confirmation could not be answered from a
cloud session). Verified live after applying: word_grammar 15,488 rows, all with a
source_code (8,179 mahan_kosh, 7,018 shackle, 291 ss_padarth), 0 rule_derived;
word_grammar_inferred_archive 14,638 (6,459 inherited POS + 8,179 pre-strip snapshots);
word_forms 0 live / 17,715 archived; lexemes 0 live / 5,385 archived; 5,979 automated
doubt flags dismissed. Archive tables have RLS on, no policies, no anon select.

Name-to-file matches above are by name and date and are best-effort for the early
entries; the UNFILED rows' actual SQL would need to be reconstructed from the live
schema if ever required.

## Adding a migration (the loop)

1. Write `supabase/migrations/NNN_name.sql` (next number after the highest here).
2. Apply via MCP `apply_migration` with name `NNN_name`.
3. Append the row above; commit file + ledger row together.
4. If it creates a table: RLS + policies in the same file (CI enforces).

| 58 | 20261014190134 | 045_first_letters_covering_index | kosh `045_first_letters_covering_index.sql` |
| 59 | 20261014201756 | 046_search_order_and_indexes | kosh `046_search_order_and_indexes.sql` |
| 60 | 20261015144521 | 047_fuzzy_search | kosh `047_fuzzy_search.sql` |
| 61 | 20261015145811 | 048_fuzzy_high_letters_only | kosh `048_fuzzy_high_letters_only.sql` |
| 62 | 20261015174022 | 049_definitions_pua_index | kosh `049_definitions_pua_index.sql` |
| 63 | 20261015174347 | 050_definitions_with_pua_definer | kosh `050_definitions_with_pua_definer.sql` |

Migration 045 is a follow-up to 044, which CI caught (PR #193). For a broad query, 044's RPC still
read every matching wide `lines` row from the heap: `ਸ_ਕ` took 5.8 s on a cold cache. 045 adds
`lines_first_letters_cover`, which covers the filter, count and sort columns, and fetches full rows
for the returned page only. The plan is now an index-only scan with 0 heap fetches: `ਹ` (7,654
matches) takes 154 ms cold.
- The first two applies hung, because the MCP holds DROP for a confirmation, as with 037. So the
  file adds the new index and leaves the old one. The old index was dropped from the dashboard SQL
  editor on 2026-10-16 (see below).

Migration 046 reorders the corpora to SGGS, Dasam, Sarbloh, Bhai Gurdas, and adds `lines_gurmukhi_trgm`
(for gurmukhi-search's Contains search) and `words_frequency_rank` (for the Dictionary feed) (PR #195). It
was dry-run against live data in an aborted `DO` block (~12 s to apply) before being applied. After the
apply: ranks are sggs=0, dasam=10, sarbloh=20, bhai_gurdas=30, and as anon, `ਸਤਿਗੁਰ ਪ੍ਰਸਾਦਿ`
(SGGS + Dasam, first 21) takes 5 ms through the trigram index. It used to be a 0.7-4 s full scan.

Migration 047 adds fuzzy search levels for gurmukhi-search: `fuzzy_fold(text, level)`, 7 expression indexes on
the folded `lines.gurmukhi`, `lines.first_letters` and `words.gurmukhi`, and 3 RPCs (`search_lines_fuzzy`,
`search_first_letters_fuzzy`, `search_words_fuzzy`). It is additive only. It was dry-run against live data in an
aborted `DO` block (~20 s to apply), with fold assertions and timings as anon: Low/Medium Contains 8-190 ms,
High Contains 9-246 ms, First Letter 2-76 ms (Low/Medium) and ~800 ms (High), Dictionary 5-272 ms.

Migration 048 fixes 047's High level, whose one-letter wildcard (LIKE `_`) also matched a space or a vowel sign:
ਵਾਹਗੁਰੂ found "ਪਾਵ ਗੁਰੂ" on the live preview. The wildcard is now letter-only (a regex recheck on top of 047's
LIKE candidates). After applying, ਵਾਹਗੁਰੂ at High returns 14 lines with 0 cross-word matches. Timings as anon:
High Contains 0.25-1.2 s, High Dictionary 11-256 ms.

Migration 051 folds vowel carriers in First Letter search (#198): `lines.first_letters` stores ੲ for ਇ ਈ ਏ, ੳ for ਉ ਊ ਓ
and ਅ for ਆ ਐ ਔ, and both RPCs fold the query the same way. It also adds covering versions of 047's fuzzy first-letter
indexes and drops the unreachable multi-code-point branch (#199). It was dry-run against live data in an aborted `DO`
block before being applied: ੲ, ਇ and ਏ each 4,870 lines, ੳ 2,085, ਅ/ਆ 13,644; unchanged ਸਨਕਪ 8, ਸ_ਕ 2,292, ਹ 7,654,
ੴਸਨਕਪ 31; 0 unfolded rows left. Timings as postgres: 7-220 ms exact, 8-25 ms Low/Medium, ~870 ms High.
- The superseded `lines_first_letters_fold1`/`_fold2` were dropped from the dashboard SQL editor on 2026-10-16.

Migration 052 adds gurmukhi-search's count and Dictionary-filter RPCs: `count_number_roles` (role counts scoped to the
filters), `count_lines_fuzzy` (capped fuzzy Contains total), and `word_corpus_writer_stats` +
`search_words_filtered` (#204). The table is named apart from 008's `word_writer_stats` matview, which has no scripture
column. Dry-run in an aborted `DO` block, then applied: 149,302 stats rows summing to all 1,108,716 occurrences;
number ੧ in Dasam only reads author 0, ghar 0, other 2, verse 563 (84 ms); fuzzy counts 75-282 ms; filtered word
lookups 10-103 ms. Checked as anon after applying.

Migration 053 rewrites 052's `count_number_roles` so the facet filters are a per-numeral EXISTS (skipped when no filter
is set) instead of a join the planner served by hashing all of `lines`: unfiltered ੧ went from 2.1 s as anon (a CI
timeout under load, PR #210) to 47 ms, with identical counts. Dry-run in an aborted `DO` block, then applied.

Migration 055 appends `id` to the reading-order sort of the six line-search RPCs (gurmukhi-search#46). `line_no` is the
printed line, so `(corpus_rank, ang, line_no)` tied and offset pages could repeat or skip lines. `(ang, line_no, id)`
matches `verse_id` order for every line of every scripture (0 out of place), and `id` is already in the covering
indexes. The migration edits the deployed definitions in place, touching `order by` clauses only; a first draft also
matched a select list, and the dry run caught it. Dry-run in an aborted `DO` block, then applied: First Letter ਹ, number
੧ (verse markers) and fuzzy ਹਰਿ each return the same 200 lines paged by 20 as in one read, in verse order. Counts unchanged
as anon (ੲ 4,870; ੧ author 624).

Migration 057 adds the `ssk_en` translation source: Dr Sant Singh Khalsa's English, verbatim from BaniDB's
`translation.en.ssk`. `lines.translation_en` is BaniDB's `bdb` revision of it, which differs on ~13% of lines. Applied;
the rows themselves come from `npm run ingest:translations -- --start=1 --end=1430 --sources=ssk_en`, which needs the
service-role key. Ran 2026-10-16: 60,173 rows.

**Done 2026-10-16** from the dashboard SQL editor (the MCP still holds DROP for a confirmation that times out). The
planner uses the covering replacements (checked with EXPLAIN before and after):

```sql
drop index if exists lines_first_letters;        -- 044, superseded by lines_first_letters_cover (045)
drop index if exists lines_first_letters_fold1;  -- 047, superseded by lines_first_letters_fold1_cover (051)
drop index if exists lines_first_letters_fold2;  -- 047, superseded by lines_first_letters_fold2_cover (051)
```
Migration 058 adds `lines.vishraam` (jsonb: per set, word index → `v`/`y`) and `set_lines_vishraam(jsonb)`, the
service-role writer the ingest uses (#217). Applied. The marks come from `npm run ingest:vishraam` (all of SGGS) and
`npm run ingest:vishraam -- --source=dasam_banidb_v2`, which need the service-role key. Ran 2026-10-16: 57,816 SGGS
lines and 215 Dasam lines carry marks (BaniDB has few for Dasam, none for Bhai Gurdas).

Migration 059 adds `banis` and `passages`: each BaniDB bani's paragraphs matched to our lines by page and text (#220).
Applied. Japji (bani 2, 43 passages) is seeded. The rest come from `npm run ingest:passages`, which needs the
service-role key; `-- --dry-run` reports matches without writing. Ran 2026-10-16: 6,664 passages across 104 banis,
4 bani verses unmatched (BaniDB spelling variants).


Migration 060 gives every Sri Sarbloh Granth line a `shabad_id`, one per chhand run or titled section (#233), from
`sarbloh_section_indexes`, the SQL twin of `pipeline/sarbloh/lines.ts` `sectionIndexes`. Applied 2026-10-16: 1,564
sections, ids 900001-901564, each with a `shabads` row (`ang_start` only). `id`, `verse_id`, `line_no` and `ang` are
unchanged (checksum of the 36,000 rows the same before and after); no Sarbloh line has a null `shabad_id`.

Migration 061 attributes every Sri Sarbloh Granth shabad to Guru Gobind Singh Ji (writer_id 47, as Dasam Bani) (#205).
This is an internal decision (maintainer, 2026-10-17), not a sourced attribution. Likewise the Sarbloh shabad ids
(900001+, 060) are assigned internally and could clash with a source loaded later; check the range first. Applied
2026-10-17: 1,564 shabads; `word_writer_stats` refreshed (16,365 → 137,468 rows: it had not been refreshed since the
Dasam and Bhai Gurdas loads) and `word_corpus_writer_stats` rebuilt (no Sarbloh rows left without a writer).

Migration 062 fixes two Sarbloh section rules (#236): a numbered ਬਿਸਨੁਪਦ / ਅਥ heading (ਬਿਸਨੁਪਦ ਛੰਦ ਕਾਲੰਕਾ ਘਰ ॥੧॥)
is a title, and a ਬਿਸਨੁਪਦ heading is matched by its spellings, not by any word starting ਬਿਸਨ (ਬਿਸਨੁ, Vishnu). 1,564
sections became 1,559, renumbered 900001-901559 (maintainer decision: contiguous, as build:sarbloh assigns; cached
Sarbloh shabad_ids are stale). Applied 2026-10-18. The 35,723 moved lines were updated in four batches by line_no
first (one statement over all of them outran the MCP's 60 s), then the migration ran with nothing left to move.
`id`, `verse_id`, `line_no`, `ang` unchanged (same checksum); the rows match the new function exactly.

**Done 2026-10-18** from the dashboard SQL editor (the MCP holds DELETE for a confirmation that times out): removed
the five retired shabads rows, 901560-901564, which no line used. 1,559 Sarbloh shabads remain, one per section:

```sql
delete from shabads sh where sh.id >= 900001
   and not exists (select 1 from lines l where l.shabad_id = sh.id);
```

Migration 063 adds the `nand_lal_ghazals` source (Bhai Nand Lal's Ghazals, `source_fk` 6), 63 `shabads` rows on
BaniDB's ShabadIDs (30000-30062, minus BaniDB's duplicate 30060, plus 910061 for ghazal 61), and reading order 40
(`pipeline/nand-lal/README.md`). Applied 2026-10-18. **Ledger name `061_nand_lal_ghazals_source`**: it was applied
from its branch before main's 061/062 (Sarbloh) were merged in, then renumbered 063 in the repo; the SQL is the
same. The lines were loaded and refreshed the same day: 722 lines, 5,099 occurrences, 1,802 words, checksums
matching the build. The new words' `ipa_display` and `search_fold` were filled from `lib/pronounce` and
`lib/gurmukhi-fold` (what `npm run pronounce` / `npm run searchfold` write), checksum-matched.
**After any `corpus_rank` SET EXPRESSION, run `vacuum (analyze) lines`.** The rewrite resets the visibility map,
so `search_first_letters` falls back from the covering index (045) to heap reads and `ਸ_ਕ` outran the anon 3 s
timeout until the vacuum (run 2026-10-18).

Migration 064 keeps Sarbloh refrains and closing labels with their piece (#236): ॥੧॥ refrain lines closed by a ਰਹਾਉ no
longer start a section (unless the piece opens SGGS-style, ॥੧॥, ਰਹਾਉ, ॥੨॥), and a lone ॥੧॥ label or colophon stays with
the piece it closes. 1,559 sections became 1,425 (36 of the short ones listed for #236, and 98 longer ones a mid-run
refrain had split off), renumbered 900001-901425. Applied 2026-10-18, lines moved in four batches first as for 062; `id`,
`verse_id`, `line_no`, `ang` unchanged (same checksum); the rows match the new function exactly. **Ledger name
`063_sarbloh_refrains`**: it was applied before main's 063 (ghazals, above) was merged in, then renumbered 064 in the
repo; the SQL is the same.

Decisions (maintainer, 2026-10-18), on best judgment and open to revision; either way the effect on readers is small:
fix the refrain and closing-label splits; keep the ਬਿਸਨੁਪਦ ਛੰਤ ਰਾਮਾ pieces of pages 460-470 split at each ਸਲੋਕ and ਛੰਤ, with
each ਰਹਾਉ refrain joined to the ਛੰਤ it closes.

**Done 2026-10-19** from the dashboard SQL editor (the MCP holds DELETE for a confirmation that times out): removed
the 134 retired shabads rows, 901426-901559, which no line used. 1,425 Sarbloh shabads remain, one per section:

```sql
delete from shabads sh where sh.id >= 900001
   and not exists (select 1 from lines l where l.shabad_id = sh.id);
```

| — | 20261019150700 | mk_collation_review_tables | unfiled, now `migrations-imported/unfiled/20261019150700_mk_collation_review_tables.sql` (#253) |
| — | 20261019150740 | mk_pa_entries_and_ingest_rpc | unfiled, now `migrations-imported/unfiled/20261019150740_mk_pa_entries_and_ingest_rpc.sql` (#253; the token hash in `mk_secrets` redacted) |
| — | 20261019150837 | mk_revoke_ingest_rpc | unfiled, now `migrations-imported/unfiled/20261019150837_mk_revoke_ingest_rpc.sql` (#253) |

The three `mk_*` entries are the Mahan Kosh collation staging (2026-10-19): `mk_runs`, `mk_alignments`,
`mk_discrepancies`, `mk_pa_entries` and `mk_secrets`, all RLS on with no policies, and `mk_ingest()`, a SECURITY
DEFINER bulk ingest revoked from every API role 57 s after it was created. Their SQL is filed from the server
ledger and replays before 065 (`tests/db/replay.ts`). Rows 64 and 65 of this table were never numbered; these
three are left unnumbered rather than renumber everything after them.

| 66 | 20261019220132 | 065_data_driven_sources | kosh `065_data_driven_sources.sql` |

Migration 065 makes sources describe themselves (#243): `sources` gains `slug`, `kind`, `tier`, `rank`, `page_unit`,
`searched_by_default`, `author` and `external_refs` (BaniDB SourceID, ShabadOS code); `lines.corpus_rank` drops its
generated CASE and is set from `sources.rank` by trigger (a new source is one insert; changing a rank re-ranks its
lines); `shabads.source_fk` references `sources` instead of `dict_sources`, backfilled from lines (SGGS 5,542,
Bhai Gurdas 911, Dasam 5,422, Sarbloh 1,425, Nand Lal 63). Tested first on the PGlite replay (`tests/db/sources.test.ts`),
dry-run in an aborted `DO` block, then applied 2026-10-19. DROP EXPRESSION rewrote nothing: per-source ranks and
counts unchanged, and 15 ordered-result fingerprints of the search RPCs, counts and feed order (taken before and after)
are identical. Timings as postgres, warm: First Letter ਸ_ਕ 18 ms, Contains 13 ms, fuzzy High ~660 ms, word-ids ਹਰਿ
at offset 2000 50 ms. The triggers were checked live in an aborted `DO` block (a probe source at rank 35 sorted after
Bhai Gurdas, and re-ranked to 5 it sorted after SGGS).

| 67 | 20261021030235 | 066_contains_search | kosh `066_contains_search.sql` |

Migration 066 adds `search_lines_contains` / `count_lines_contains` for gurmukhi-search's exact Contains, matching the
line and the query after `normalize(…, NFD)` (expression trigram index `lines_gurmukhi_nfd_trgm`), so a nukta letter
matches whether stored ready-made or as letter + ਼, and a query with no trigram (਼, ੍, "੍ ") uses strpos instead of a
full trigram index scan that ran past the anon 3 s timeout. Tested first on the PGlite replay
(`tests/db/contains-search.test.ts`), applied 2026-10-21. Checked live as anon: ਼ 7,644 lines, ੍ 45,032, "੍ " 1
(ਜਨਿੰਦ਼੍), ਸ਼ in either form 5,301; plain words unchanged (ਸਤਿ 3,607, ਸਬਦ 3,364, same as the old `like`). Timings, warm:
਼ ~1.0 s rows / 0.9 s count (the slowest), ੍ 0.6 s / 0.4 s, "੍ " 0.3 s, ਸਤਿ 50 ms, ਹਰਿ 130 ms.

| 68 | — | 067_contains_mark_prefilter | kosh `067_contains_mark_prefilter.sql`, first version (prefilter ANDed) |
| 69 | — | 067b_contains_prefilter_case | kosh `067_contains_mark_prefilter.sql`, final version (prefilter in CASE) |

Migration 067 redefines `contains_condition` (066) so a query with no trigram checks the raw text first and only
normalizes lines that pass. It was applied twice on 2026-10-21. The first version ANDed the prefilter, which the
planner evaluated after `normalize()` (its cost estimate rated normalize cheaper), so it saved little. The second,
`067b`, wraps it in CASE to force the order; the repo file is that final version. Both applies returned results
identical to 066 for 9 queries (count and md5 of every matching id: ਼, ੍, "੍ ", ਸ਼ in both forms, ਸ, ਲ਼, ਼ਾ, ਸਤਿ).
Timings as anon, warm: ਼ 1.0 s → 0.17 s rows / 0.9 s → 0.2 s count; ਸ਼ 0.15 / 0.2 s; ੍ count ~0.4 s (45k lines
contain a halant, so the prefilter can't skip much there); ਸਤਿ unchanged at 46 ms. Motivation: four 066 calls
for ਼ passed the anon 3 s timeout during a busy minute after the 066 deploy (17:05 UTC).

**068_sarbloh_doubled_halant** — run 2026-10-21 from the dashboard SQL editor, so there is no ledger row: the MCP's
`apply_migration` holds the DELETE for a confirmation that never reached the maintainer and timed out (three tries,
each rolled back). Kosh `068_sarbloh_doubled_halant.sql`, as in the repo. Four Sarbloh half-lines had a halant typed
twice (lines 169421, 169439, 171115, 173273). Checked after: no line or word holds a doubled halant; ਛਤ੍ਰ (72052)
211 → 212 occurrences (Sarbloh 77 → 78 in both stats tables) and ਸਸਤ੍ਨ (898002) 2 → 3, their misspellings 908120
and 921408 deleted; 925959 renamed ਨ੍ਪਬਰ and 891466 ਪ੍ਸਾਦਿ (fold ਪ੍ਸਾਦ); each line's words read back in order.
`pipeline/sarbloh/lines.ts` cleanText now collapses doubled halants, so a rebuild keeps them fixed.

**070_private_corpora** — run 2026-10-22 from the dashboard SQL editor, so there is no ledger row: the MCP's
`apply_migration` timed out after 60 s and rolled back (nothing applied), as for 068. Kosh `070_private_corpora.sql`, as
in the repo. Checked after: all 172,604 lines `is_public`; the five corpora have public `source_rights` rows; 10 of the
13 line-search functions are now security definer (the other three don't read `lines` themselves); anon can no longer
execute `refresh_computed_stats`.

**071_gur_sobha_source** — applied 2026-10-22 with the MCP's `apply_migration` (ledger row `071_gur_sobha_source`). Kosh
`071_gur_sobha_source.sql`, as in the repo. Checked after: `gur_sobha_iss` is source 7 (pinned; the sequence would have
given 8), curator-only and absent from `public_source_codes`, with its 483 shabads (920001-920483). Its lines are not
loaded yet.

**072_health_stats_fast** — applied 2026-10-22 with the MCP's `apply_migration`, twice (ledger rows `072_health_stats_fast`
and `072b_health_stats_fast`); the repo file is the second version. After 070, `/api/health` returned 500: 070's
`health_stats` filtered on `lines.is_public`, which no index answers, and ran ~29 s (`count(distinct ang)` alone 5.8 s,
an index-only scan on `lines_ang` before). 072 counts over all lines and subtracts the private ones (partial index
`lines_private`). The first version reached the private occurrences and translations through `line_id in (…)`, which
scanned every row; the second starts from `lines`. `analyze lines` was then run by hand: `is_public` had no statistics,
so the planner expected many private lines and merge-joined over all of `lines` (9 s). After: `/api/health` 200, same
totals (172,604 lines, 1,430 angs, 1,113,815 occurrences). The function still takes ~14 s on its other, older parts
(definitions and line_translations scans), inside its 20 s limit.

**Gur Sobha lines (source 7)** — loaded 2026-10-23 with `npm run load:gur-sobha` (REST, service key) from the ISS 2014
PDF on Drive; no migration. The build printed 3,708 lines, 483 shabads, 20 chapters, 23,736 tokens, 4,789 distinct, as
expected. All four refreshes ran in the loader without a timeout; none was run by hand. Checked after: 3,708 lines with
`source_fk = 7`, none `is_public`; 23,736 occurrences over 4,789 distinct words (786 of them new: words 88,972 →
89,758); as anon, 0 lines of source 7. `npm run pronounce` and `npm run searchfold` then ran over all words: no word
lacks `ipa_display`; three lack `search_fold`, all older bare vowel-sign rows (ੀ ੁ ਿ), none from Gur Sobha.

**073_dasam_banidb_corrections** — run 2026-10-23 from the dashboard SQL editor, so there is no ledger row: the MCP's
`apply_migration` and `execute_sql` both held it for a confirmation that never reached the maintainer and timed out
(nothing applied), as for 068. Kosh `073_dasam_banidb_corrections.sql`, as in the repo. Twelve Dasam lines BaniDB
mistyped (verses 80315, 80317, 130072, 130073, 130077, 130080, 130171, 130263, 130265, 130267, 141915, 402922),
checked against the 1912 Sodhak print, the Hazur Sahib larivaar and a 19th-c. Ugardanti pothi
(`pipeline/sggs/corrections.ts`). Checked after: all twelve lines read as corrected, words back in order; 130072 gained
ਨ (5 → 6 occurrences, first letters ਤਹਬਨਕਜ); misspellings ਮੁਿਹ, ਘੇਿਰ, ਤਾਂੈ, ਬੁੱਿਧ, ਜੋਉੂ deleted; frequencies ਭਾਗ
281 → 274, ਭਾਂਗ 2 → 9, ਮੁਹਿ, ਘੇਰਿ, ਤੈਂ, ਨ, ਕਹਾ, ਬੁੱਧਿ, ਜੋਊ +1, ਕਹ −1, both stats tables matching occurrences;
the numerals in 130073 and 130171 still span ੩੬ and ੫੮. `bigrams` and `collocations` catch up on the next
`pipeline/compute` run.

**074_trim_indexes** — run 2026-10-24 from the dashboard SQL editor, so there is no ledger row: the MCP holds any
statement containing DROP for a confirmation that times out (nothing applied), as for 068. Kosh `074_trim_indexes.sql`,
as in the repo (PR #305). Drops `lines_first_letters_cover`, `word_occurrences_word_id`, `line_translations_line_id`,
`words_phonetic_ipa_trgm` and `word_occurrences_position_word`; the PR has the before/after plans (hypopg-hidden, in
rolled-back transactions). Checked after: none of the five remain; `lines_first_letters_cover_public`,
`word_occurrences_unique`, `word_occurrences_line_id`, `line_translations_line_id_source_code_key` and
`words_gurmukhi_fold1`/`_fold2`/`_fold2_trgm` do. Database 927 → 861 MB.

**075_health_stats_cache** — applied 2026-10-24 with the MCP's `apply_migration`, under the name it had then (ledger
row `20261024171652 073_health_stats_cache`). Kosh `075_health_stats_cache.sql`, as in the repo; it was
`073_health_stats_cache.sql` until `073_dasam_banidb_corrections` (#304) and `074_trim_indexes` were found to have taken
073 and 074 first, so the file was renumbered to keep one migration per number. The two don't touch the same objects,
so the replay's order (dasam 073, 074, then this) gives the same schema as production's. `health_stats()` had taken
17.2 s (explain analyze, 2026-10-23); every total only an ingest changes is now computed by `refresh_health_stats()`
into `health_stats_cache`, and `health_stats()` counts only open flags and the source registries live. Checked after:
`health_stats()` 5.6 ms warm (497 ms on its first call); cache totals unchanged at 172,604 lines and 1,430 angs, with
1,113,816 occurrences; anon and authenticated can execute neither `refresh_health_stats` nor `refresh_computed_stats`
and cannot read `health_stats_cache` (RLS on); `/api/health` 200 with "Totals last recomputed: 2 min ago".

**076_dasam_kanna_nasal** — run 2026-10-28 on the self-hosted server (`selfhost/`, production since the cutover)
with `docker compose exec -T db psql -v ON_ERROR_STOP=1 -1 -U postgres -d postgres < 076_dasam_kanna_nasal.sql`, in
one transaction; Supabase, frozen at cutover, still has BaniDB's text. Kosh `076_dasam_kanna_nasal.sql`, as in the
repo (#316). 121 Dasam lines where BaniDB has ਾਂ after a vowel sign, read in the Hazur Sahib print and 39 of them in
the 1912 print (`pipeline/sggs/nasal-corrections.ts`, evidence and decisions on #312); seven more wait on a
tippi-or-bindi review. psql reported 121 lines matched, 63 new words inserted, 826 occurrences rebuilt, 659 word
counts updated. Checked after through the API: all 121 lines and transliterations read as corrected; the 91 corrected
spellings are words with a `search_fold` and a frequency above 0; 89 of the 91 misspellings deleted (ਕਿਨੋ and ਵਜ਼ਾ
stay, used elsewhere); the only Dasam lines left with ਾਂ after a vowel sign are the seven held back (106630, 113536,
118908, 118909, 126247, 126395, 129315). The 63 new words have no `ipa_display` until `npm run pronounce` runs.
`bigrams` and `collocations` catch up on the next `pipeline/compute` run.

**077_dasam_hi_nasal** — run 2026-10-28 on the self-hosted server, the same way as 076 (psql, one transaction).
Kosh `077_dasam_hi_nasal.sql`, as in the repo (#326). Not the only 077: `077_gurdas_singh_vaar_source.sql` (#307, since renumbered 078)
merged the same day under the same number. The two touch different objects, so the replay's order (dasam, then
gurdas) gives the same schema whichever ran first. The last seven Dasam lines of #312, a nasal after ਹਿ (bindi in
106630, 113536, 118908, 118909 and 129315; tippi in 126247 and 126395; `NASAL_HI` in
`pipeline/sggs/nasal-corrections.ts`). psql reported 7 lines matched and 7 new words inserted. Checked after through
the API: all 128 lines from 076 and 077 read as corrected, with their transliterations; the 7 new words have a
`search_fold`, a frequency above 0 and, after `npm run pronounce`, an `ipa_display`; no public line in any corpus has
ਾਂ after a vowel sign.

**078_gurdas_singh_vaar_source** — run 2026-10-28 on the self-hosted server, about an hour after 077, with
`docker compose exec -T db psql -v ON_ERROR_STOP=1 -1 -U postgres -d postgres` in one transaction, together with the
vaar's line load and the five refreshes (`refresh_word_frequencies`, `refresh_word_corpus_stats`,
`refresh_word_corpus_writer_stats`, `refresh_line_first_letters`, `refresh_health_stats`). Merged as #307 under the
number 077, which #326 had also taken; renumbered 078 here, matching the server's order. The lines were built from
Drive `1bK_ozg_3Fy_e4EytWhm65vwuFxLc5pn5` (`pipeline/gurdas-singh-vaar/`): 351 lines, 28 shabads, 2,238 tokens,
1,049 distinct, 0 problems, as in the PR; the combined file was dry-run on the PGlite replay first (same counts,
re-run a no-op). psql read back source 8 `gurdas_singh_vaar_2008`, `curator`, 351 lines, 0 public, 28 shabads,
2,238 occurrences. The corpus is curator-only (`source_rights`), so the public API shows neither the source nor its
lines. `npm run pronounce` and `npm run searchfold` were then run against the server for the new words (the live IPA
check, us-001, failed on 105 words without `ipa_display` until they did). #328 recorded the same run as 077 before
this renumbering.

**079_mark_order** — run 2026-10-29 on the self-hosted server, the same way as 076 (psql, one transaction). Kosh
`079_mark_order.sql`, as in the repo (#332, closing #310). Nasal marks BaniDB stores before the aunkar or dulainkar
(ਨੰੂ for ਨੂੰ) put in Unicode order in every loaded line, by the rule the ingest now applies
(`pipeline/sggs/mark-order.ts`): 17 lines, 13 Dasam and 4 Bhai Gurdas. And ਤੈ → ਤੈਂ in Dasam 130267 (`FOLLOW_UPS` in
`pipeline/sggs/corrections.ts`), which both prints read. Checked after through the API: all 17 lines and their
transliterations match the TypeScript rule; 130267 reads ਤੈਂ (`tai(n)`); no public line still has ੰ or ਂ before ੁ or
ੂ; the 12 corrected spellings have a `search_fold` and a frequency above 0, and the old forms are gone; after
`npm run pronounce`, no word lacks an `ipa_display`.

**080_health_commentary_sggs** — run 2026-10-30 on the self-hosted server, the same way as 078 (psql, one
transaction). Kosh `080_health_commentary_sggs.sql`, as in the repo (#339): `refresh_health_stats()` counts
`lines_with_no_commentary` over Guru Granth Sahib lines only and adds `sggs_lines`, which `lib/health.ts` divides
commentary coverage by. psql reported CREATE FUNCTION, REVOKE, GRANT and the closing `refresh_health_stats()`.
Checked after on /api/health: totals recomputed 15:20 UTC; Guru Granth Sahib lines with zero commentary 28 (was
112,229 across every corpus); coverage 82.9% (ss_padarth) to 99.6% (ssk_en), was 29-35%.

**081_drop_lines_source_id**, **082_revoke_refresh_execute**, **083_drop_legacy_rpc_overloads** — run 2026-11-04 on
the self-hosted server, the same way as 080 (psql, one transaction each), as in the repo (#352, #353, #355).
psql reported ALTER TABLE (081); REVOKE, GRANT, REVOKE, GRANT (082); DROP FUNCTION ×3 and NOTIFY (083). 081 drops
`lines.source_id`, the constant 'G' (#162). 082 leaves `refresh_word_frequencies()` and `refresh_word_corpus_stats()`
to service_role only (#194). 083 drops the single-value `search_lines_regex`, `search_first_letters` and
`search_lines_by_word_ids` overloads (gurmukhi-search#15) and reloads PostgREST's schema cache. Checked after through
the search shell: First Letter ਸਗ (417), Contains ਸਤਿ (1,000+) and Pattern ਸਤ_ (10,032) answer, the word page loads,
and /health is 200.

**084_padarth_picks**, **085_padarth_save_pick** — run 2026-11-06 on the self-hosted server in one transaction, the
same way as 080 (`docker compose exec -T db psql -v ON_ERROR_STOP=1 -1`), followed by `notify pgrst, 'reload schema'`.
Kosh `084_padarth_picks.sql` as merged (#363) and `085_padarth_save_pick.sql` as in #367 (#23): the pad-arth builder's
`padarth_picks`, `padarth_pick_refs` and `padarth_line_notes` (RLS on, no policies, no API-role grants),
`padarth_positions_ok()`, the `updated_at` triggers, `padarth_relink_refs()` and `padarth_save_pick()` (both
service_role only). psql reported CREATE FUNCTION ×4 and CREATE TABLE ×3, the two indexes, triggers, ALTER TABLE ×3,
REVOKE and GRANT, and NOTIFY; the two DROP TRIGGER IF EXISTS notices were expected on a first run. Read back after:
tables `padarth_line_notes, padarth_pick_refs, padarth_picks`; functions `padarth_positions_ok, padarth_relink_refs,
padarth_save_pick`.

**086_padarth_commentary** — run 2026-11-07 on the self-hosted server in one transaction, the same way as 084
(`git show origin/main:… | docker compose exec -T db psql -U postgres -d postgres -v ON_ERROR_STOP=1 -1`), followed by
`notify pgrst, 'reload schema'`. Kosh `086_padarth_commentary.sql` as merged (#375, #23): `padarth_commentary` (an
introduction or a question set before a line; RLS on, no policies, no API-role grants) and its `updated_at` trigger.
psql reported CREATE TABLE, COMMENT, DROP TRIGGER (the IF EXISTS notice was expected on a first run), CREATE TRIGGER,
ALTER TABLE, REVOKE ×2 and NOTIFY. Checked after through the API: the anon key gets `42501 permission denied for table
padarth_commentary` (was `42P01 does not exist`).

**087_shackle_collocations** — run 2026-11-07 on the self-hosted server through the Apply migration workflow (run 5,
`selfhost/scripts/migrate.sh` from main at c66fd53: one transaction, then `notify pgrst, 'reload schema'`). Kosh
`087_shackle_collocations.sql` as merged (#381, #163): `dict_collocations` (Shackle's glossed phrases; RLS on, no policies,
no API-role grants) and a `collocation` ref kind for pad-arth picks, with `padarth_save_pick()` and `padarth_relink_refs()`
extended to it. psql reported CREATE TABLE, COMMENT, CREATE INDEX, ALTER TABLE, REVOKE ×2, ALTER TABLE ×6 (the
`padarth_pick_refs_collocation_check` IF EXISTS notice was expected on a first run), CREATE INDEX, CREATE FUNCTION ×2
with their REVOKE and GRANT, and NOTIFY. Loaded after with `npm run ingest:shackle:collocations`: 1,112 phrases (179
compounds, 933 from usage notes), 687 head words found.

**088_padarth_compound_match** — run 2026-11-07 on the self-hosted server through the Apply migration workflow (run 6,
`selfhost/scripts/migrate.sh` from main at 9f33d03: one transaction, then `notify pgrst, 'reload schema'`). Kosh
`088_padarth_compound_match.sql` as merged (#385, #179 item 4): `padarth_gloss_occurrences.match` also allows
`'compound'`. psql reported ALTER TABLE ×2 and NOTIFY. Followed by `npm run ingest:padarth:glosses`: 124,809 glosses
(124,593 entries, 216 notes), 137,872 links (was 136,989 at #179's first ingest), 24,779 case-evidence rows; entries linked
92.0% (was 91.6%), 102 through a Shackle paradigm; 0 saved pick refs unlinked.

**089_dict_entries** — run 2026-11-10 on the self-hosted server through the Apply migration workflow (run 7,
`selfhost/scripts/migrate.sh` from main at 2b86472: one transaction, then `notify pgrst, 'reload schema'`). Kosh
`089_dict_entries.sql` as merged (#403, #249 Phase 0): `dict_entries` (the raw entry layer, RLS by `source_rights`) and
`dict_entry_links` (unreviewed links curator-only), with the `dict_entries_guard_ref` trigger and `link_dict_entries()`.
psql reported CREATE TABLE ×2, CREATE INDEX ×6, CREATE FUNCTION ×2, CREATE TRIGGER, ALTER TABLE ×2, CREATE POLICY ×2,
GRANT, REVOKE and NOTIFY (the DROP … IF EXISTS notices were expected on a first run). No entries loaded yet.

**090_cologne_mw_source** — run 2026-11-10 on the self-hosted server through the Apply migration workflow (run 8,
`selfhost/scripts/migrate.sh` from main at 8aa6908: one transaction, then `notify pgrst, 'reload schema'`). Kosh
`090_cologne_mw_source.sql` as merged (#407, #249 Phase 1, #273): registers `cologne_mw` (Monier-Williams 1899, Cologne
csl-orig) in `dict_sources`, and in `source_rights` as curator-only, `open`, CC BY-SA 4.0. psql reported INSERT 0 1 ×2 and
NOTIFY. Entries not loaded yet (`npm run load:cologne -- --dict=mw`; csl-orig 776f756 gives n = 286,525, checksum
cfc7fdd338052a34145e864edcd541ea).

**cologne_mw entries** — loaded 2026-11-10 on the self-hosted server (data only, no migration): `npm run load:cologne --
--dict=mw` from main at 2a90073 against csl-orig 776f756, the 290 statements piped to the db container's psql over SSH
(#249 Phase 1, #407). `verify.sql` returned n = 286,525, checksum cfc7fdd338052a34145e864edcd541ea, as expected.
`link_dict_entries('cologne_mw')` proposed 65,041 links, all unreviewed (curator-only). The source stays curator-only
(CC BY-SA 4.0, #273).

**091_cologne_sources** — run 2026-11-10 on the self-hosted server through the Apply migration workflow (run 9,
`selfhost/scripts/migrate.sh` from main at 4134e9e: one transaction, then `notify pgrst, 'reload schema'`). Kosh
`091_cologne_sources.sql` as merged (#410, #249 Phase 1, #273): registers the other 13 Cologne csl-orig dictionaries in
`dict_sources` and `source_rights`, all curator-only, CC BY-SA 4.0; `cologne_ap` and `cologne_bhs` rights pending, the
rest open. psql reported INSERT 0 13 ×2 and NOTIFY. Entries not loaded yet.

**sikhri + 13 Cologne dictionaries, entries** — loaded 2026-11-10 on the self-hosted server (data only, no migration)
with `selfhost/scripts/load-entries.sh` from main at 86ebd1f (#412), which checked each source's n and checksum against
its `expected.txt` and reported all OK (#249 Phases 0-1). Cologne from csl-orig 776f756; each expected.txt was also
matched against an independent run of the loader in a clean checkout.

| Code | n | checksum |
|---|---|---|
| sikhri (Oct 22 crawl, 3,269 EN + 5,213 PA lines; 5,273 links proposed) | 6,569 | 0f34690573e60dfa802a5b942d16f5bc |
| cologne_mw72 | 55,390 | 8586ccb9b0a03081bd60d06036fd8b31 |
| cologne_ap90 | 34,882 | 36527279ee8b908235317fca987910a5 |
| cologne_ap | 90,856 | a211f171392a23acbb3ce0dc136ada6d |
| cologne_md | 20,749 | a0f501b7b5a388330b599fc4182ae14a |
| cologne_ben | 25,062 | 5e028c64129f76e7359930f1829cdc38 |
| cologne_cae | 40,069 | 6ab15b01df009fad9ea302ffcb2efd9a |
| cologne_vei | 3,834 | 059b2f924977c1c679fe00dc29b458d4 |
| cologne_pwg | 123,366 | b0ddaef0efad5f8cf8f31ae624b875cc |
| cologne_gra | 12,785 | d9981b8f2bd3371fda3f46c6de9513b3 |
| cologne_vcp | 50,135 | 78a368fdbc8c028212e3fbad1a25f321 |
| cologne_skd | 42,531 | b1b779fff8a257cdc4ad9f3695d73259 |
| cologne_shs | 47,326 | 77d22baa0257acd9e8c69d1434be8465 |
| cologne_bhs | 17,839 | db0ef34174838527d522d0af379ab422 |

All links are unreviewed (curator-only); all sources remain curator-only (SikhRI pending permission; Cologne CC BY-SA
4.0, #273). With MW 1899 above, dict_entries holds 15 sources, 857,918 entries.

**092_dict_loose_links** — run 2026-11-11 on the self-hosted server through the Apply migration workflow (run 10,
`selfhost/scripts/migrate.sh` from main at cbdc496: one transaction, ~5 min, then `notify pgrst, 'reload schema'`). Kosh
`092_dict_loose_links.sql` as merged (#416, #249): `match_method` gains loose/stem; `dict_loose_key`, `dict_stem_key` and
their three expression indexes; `link_dict_entries` with the two new tiers. psql reported ALTER TABLE ×2, CREATE FUNCTION
×3, CREATE INDEX ×3, then `link_dict_entries()` = 844,854 links added across all loaded sources (all unreviewed,
curator-only), and NOTIFY. A replay on the 14 Cologne dictionaries had predicted loose 733,203 + stem 72,457.

**mk_* catch-up from Supabase** — run 2026-11-11 on the self-hosted server (data only, no migration). `compare.sh`
against Supabase found every table here equal or ahead except the Mahan Kosh collation tables: runs 51-55 (2026-10-28,
after the 10-27 restore) with their 28 alignments and 28 discrepancies existed only on Supabase. They were exported from
Supabase as one transaction (`json_populate_recordset`, `on conflict (id) do nothing`, sequences moved past the max ids)
and piped to the db container's psql: INSERT 0 5, INSERT 0 28, INSERT 0 28, COMMIT. mk_runs / mk_alignments /
mk_discrepancies now 54 / 398 / 401, as on Supabase. Supabase holds nothing the server lacks; it can be paused.

**093_scan_texts** — run 2026-11-21 on the self-hosted server through the Apply migration workflow (run 44921663319,
`selfhost/scripts/migrate.sh` from main at c62352d: one transaction, then `notify pgrst, 'reload schema'`). Kosh
`093_scan_texts.sql` as merged (#427): the `scan_text_layer` source_rights row (curator); `scan_texts`, `scan_pages`,
`scan_lines`, `scan_units`, `scan_unit_lines` with RLS on and all grants revoked from anon/authenticated; two indexes.
psql reported INSERT 0 1, CREATE TABLE ×5, CREATE INDEX ×2, ALTER TABLE ×5, REVOKE, NOTIFY.

**094_line_refs** — run 2026-12-01 on the self-hosted server through the Apply migration workflow (run 46701471990,
`selfhost/scripts/migrate.sh` from main at 44ed76b: one transaction, then `notify pgrst, 'reload schema'`). Kosh
`094_line_refs.sql` as merged (#430): the `line_refs` registry (RLS on, no API access); `lines.ref`, `lines.seq`,
`lines.external_refs`; the unique index on `ref` and the triggers that issue, retire and protect refs. psql reported
UPDATE 176663 (every line given a ref) and ran to NOTIFY. Checked afterwards through the anon API: no public line
without a ref, none badly shaped, `line_refs` refused. The latest nightly backup before it was 2026-12-01 03:30 UTC.

**095_kosh_dimensions** — run 2026-12-04 on the self-hosted server through the Apply migration workflow (run 47258553558,
`selfhost/scripts/migrate.sh` from main at 5537cec: one transaction, then `notify pgrst, 'reload schema'`). Kosh
`095_kosh_dimensions.sql` as merged (#433, ADR 001): `sources.standing` (backfilled, then NOT NULL with its value and
tier checks) and the `sources_keep_standing` trigger; `language_varieties` (16 rows), `language_variety_claims` and
`date_claims` (empty, RLS public read by source visibility); `etymology.lookup_basis`, with the Mahan Kosh pipeline's
`rule_derived` rows attributed to `mahan_kosh`; `paradigm_classes` (empty) and `lexemes.paradigm_class`. psql reported
UPDATE 7 (every source given a standing, so none was left null), INSERT 0 16, UPDATE 2431 (lookup_basis), UPDATE 7620
(source_code) and ran to NOTIFY.

**096_work_language_varieties** — run 2026-12-04 on the self-hosted server through the Apply migration workflow (run
47277289390, `selfhost/scripts/migrate.sh` from main at 935a65f: one transaction, then `notify pgrst, 'reload schema'`).
Kosh `096_work_language_varieties.sql` as merged (#437): the curator's work-level language-variety claims for the seven
corpora, then the Dasam shabad-level claims (Chaṇḍī dī Vār 7738–7740 Old Panjabi; Zafarnāmah 12797 and the Hikayats
12798–12808 Persian). psql reported INSERT 0 12, DO and NOTIFY. The DO block raised no notice, so it took the loaded path
(all 15 named shabads present) rather than skipping, and it raised no exception, so the 15 shabad claims went in.

**097_knowledge_graph** — run 2026-12-05 on the self-hosted server through the Apply migration workflow (run
47535747156, `selfhost/scripts/migrate.sh` from main at 6883b64: one transaction, then `notify pgrst, 'reload schema'`).
Kosh `097_knowledge_graph.sql` as merged (#439): the `knowledge_graph` source_rights row (curator); `kg_concept_types`
(16 rows), `kg_concepts`, `kg_concept_labels`, `kg_lexeme_concepts`, `kg_sources`, `kg_passages`, `kg_passage_history`
(with its trigger), `kg_anchors`, `kg_mentions`, `kg_claims`, `kg_relations`, `kg_claim_links`,
`kg_divergence_judgements`; the `kg_claim_link_date_conflicts` view; `kg_concepts_for_word`, `kg_concept_definitions`,
`kg_concept_neighbours`. RLS on and all grants revoked from anon/authenticated. psql reported INSERT 0 1, CREATE TABLE
×13, INSERT 0 16, CREATE INDEX ×12, CREATE FUNCTION ×4, DROP TRIGGER, CREATE TRIGGER, CREATE VIEW, ALTER TABLE ×13,
REVOKE ×4, GRANT, NOTIFY.

**098_word_graph** — run 2026-12-05 the same way (run 47535959479, main at 6883b64). Kosh `098_word_graph.sql` as merged
(#439): `kg_word_relations`; `kg_concept_words`, `kg_word_neighbours`, `kg_tag_mentions`. psql reported CREATE TABLE,
CREATE INDEX, CREATE FUNCTION ×3, ALTER TABLE, REVOKE ×3, GRANT, NOTIFY.

**099_seed_concepts** — run 2026-12-05 the same way (run 47535992016, main at 6883b64). Kosh `099_seed_concepts.sql` as
merged (#439): 47 starter concepts (ai_draft, unreviewed) with 47 English labels; 102 links to the listed spellings found
in `words`; 285 links to the Mahan Kosh definitions of those spellings (rule_derived); 14 relations. psql reported
INSERT 0 47 ×3 (seed, concepts, labels), SELECT 102, INSERT 0 102, INSERT 0 285, INSERT 0 14, NOTIFY. Checked afterwards
through the anon API: `kg_concepts`, `kg_passages`, `kg_word_relations` and `rpc/kg_word_neighbours` all refused
(permission denied), as intended for curator-only data.

**104_suraj_prakash_source** — run 2026-12-22 on the self-hosted server through the Apply migration workflow (run
51173322195, `selfhost/scripts/migrate.sh` from main at 1f5c4b8). Kosh `104_suraj_prakash_source.sql` as merged (#487):
the `suraj_prakash_rara` source (id 9; curator, pending) and its 1,281 shabads, one per aṇshū (940001–941281). psql
reported INSERT 0 1 ×2, setval 9, INSERT 0 1281, NOTIFY. The corpus was then loaded with `npm run load:suraj-prakash`
(#488): 244,111 lines, 59,196 distinct words, 1,336,325 occurrences, all five refreshes ok, then `pronounce` and
`searchfold` over 124,978 words. Checked after through the anon API: the source, its lines and its shabads all return no
rows; `/api/health` still counts 172,604 lines and 1,113,816 occurrences.

**100_tag_mentions_faster** — run 2026-12-05 on the self-hosted server through the Apply migration workflow (run
47538262384, main at afbf06d). Kosh `100_tag_mentions_faster.sql`: `kg_tag_mentions` rewritten. psql reported CREATE
FUNCTION, REVOKE, GRANT, NOTIFY. Recorded late (2026-12-22) from the run log.

**103_dict_search** — run 2026-12-14 the same way (run 49414124762, main at 133d311). Kosh `103_dict_search.sql`. psql
reported CREATE FUNCTION ×5, REVOKE, GRANT, NOTIFY. Recorded late (2026-12-22) from the run log.

**104_suraj_prakash_source** — run 2026-12-22 the same way (run 51173322195, main at 1f5c4b8). Kosh
`104_suraj_prakash_source.sql` as merged (#487): the `suraj_prakash_rara` source (curator-only), its sequence pinned at 9,
and 1,281 aṇshū shabads. psql reported INSERT 0 1 ×2, setval 9, INSERT 0 1281, NOTIFY. Recorded late (2026-12-22) from
the run log.

**101_kg_people_places_time** — run 2026-12-22 the same way (run 51200868129, main at 33213c3, after #448 merged).
Kosh `101_kg_people_places_time.sql` as merged (#447, with #448's web sources): curator and web sources,
`kg_relation_types` (13 rows), `kg_places`, `kg_events`, `kg_unions`, `kg_union_members`, `kg_union_children`,
`kg_union_merges`, `kg_event_participants`, `kg_event_places`, `kg_dates` with their triggers, the
`kg_person_lifespans` view and the people functions. psql reported ALTER TABLE ×25, CREATE TABLE ×10, INSERT 0 13,
CREATE INDEX ×8, CREATE FUNCTION ×19, CREATE TRIGGER, CREATE VIEW, REVOKE ×3, GRANT, NOTIFY; the NOTICEs were only
"does not exist, skipping" on first creation.

**102_kg_people_seed** — run 2026-12-22 the same way (run 51200970941, main at 33213c3). Kosh `102_kg_people_seed.sql`
as merged (#448): the reviewed people seed (22 people, their unions, events, dates, places and per-source claims,
including web: sources). psql reported CREATE TABLE ×6, a run of INSERTs and UPDATEs (largest INSERT 0 26) and NOTIFY.

**105_kg_extraction** — run 2026-12-22 the same way (run 51201080019, main at 33213c3). Kosh `105_kg_extraction.sql` as
merged (#489): `kg_extraction_runs`, the `kg_flags` domain, run_id and flags on concepts and claim tables, the `group`
concept type, people/animal/group participants, the `stay` event type and event-place manner, five relation types,
`kg_label_claims`, `kg_passage_narratives` with `kg_narrative_rank`, `kg_event_order`, dates on relations, and
`kg_rollback_run`. psql reported DO ×3, ALTER TABLE ×14, INSERT 0 1, INSERT 0 5, CREATE TABLE ×4, CREATE INDEX ×7,
CREATE FUNCTION ×7, DROP TRIGGER ×3, CREATE TRIGGER ×3, REVOKE ×3, GRANT, NOTIFY.

**106_kg_bundle_load** — run 2026-12-23 the same way (run 51382290054, main at f93be94). Kosh `106_kg_bundle_load.sql` as
merged (#492): `kg_event_places.role` (at/from/to/via), the `in_charge_of` relation type, `kg_bundle_concept`,
`kg_bundle_relation_type`, `kg_load_bundle(header, claims)`, and `kg_rollback_run` updated to clear label claims and
empty unions. psql reported ALTER TABLE ×5, CREATE FUNCTION ×4, DO, GRANT, INSERT 0 1, NOTIFY, REVOKE.

**107_kg_merge_and_names** — run 2026-12-24 the same way (run 51507964025, main at 6669002). Kosh `107_kg_merge_and_names.sql`
as merged (#494): `kg_concept_redirects`, `kg_merge_concept`, `kg_set_place_coords`, `kg_bundle_concept` following
redirects, `kg_load_bundle` filing "renamed" names as alternate names, `kg_people_graph` falling back to English names;
merged bhai-jetha → jetha and kavi-/mahakavi-santokh-singh → santokh-singh; refiled "ਜਾਨ ਭਾਈ" as an alternate name.
psql reported CREATE TABLE, ALTER TABLE, CREATE FUNCTION ×5, DO, UPDATE 2, DELETE 0, REVOKE, GRANT, NOTIFY.

**108_kg_fold_unions** — run 2026-12-24 the same way (run 51637654479). Kosh `108_kg_fold_unions.sql` as merged (#497):
`kg_union_live`, `kg_fold_union`, `kg_load_bundle` folding kin claims into existing unions, `uncertain` place precision;
merged gurditta, viro and mata-marwahi into the seed people and folded unions; cleared six first-draft coordinates.
psql reported ALTER TABLE ×2, CREATE FUNCTION ×3, DO, DELETE 6, REVOKE, GRANT, NOTIFY.

**109_kg_place_kinds** — run 2026-12-24 the same way (run 51637718903). Kosh `109_kg_place_kinds.sql` as merged (#498):
`kg_places.kind` and `within`, `kg_set_place_coords` and `kg_people_graph` updated; merged gurdwara-buddha into
buddha-jis-spot. psql reported ALTER TABLE ×4, CREATE FUNCTION ×2, DO, REVOKE, GRANT, NOTIFY. The claims load after
it (run 51637796223) filled 69 places from pipeline/graph/places.json.

**110_kg_text_sources** — run 2026-12-24 the same way (run 51678917637). Kosh `110_kg_text_sources.sql` as merged (#501):
`kg_sources` accepts kind `text` and `text:` ids. psql reported ALTER TABLE ×4, NOTIFY. The claims load after it
(run 51679769972) loaded the eight Suraj Prakash passage files (R7.25–28, verse and Vir Singh) and sp-pilot-001.

**111_kg_posts_and_types** — run 2026-12-25 the same way (run 51878195677). Kosh `111_kg_posts_and_types.sql` as merged
(#505): "officer of", "general of", "employed by", "worked for" map to `served`; 92 `in_charge_of` rows with a person as
object became `served` (0 duplicates deleted); Royal stables and the Shah's stables retyped as places, armies, clans,
the langar and Guru Hargobind's household as groups. psql reported CREATE FUNCTION, UPDATE 92, DELETE 0, DO, REVOKE, NOTIFY.

**112_kg_skip_self_links** — run 2026-12-25 the same way (run 51879063512, main at 6ced0f4). Kosh
`112_kg_skip_self_links.sql` as merged (#508): `kg_load_bundle` skips and lists a claim linking a name to itself instead
of refusing its whole bundle. psql reported CREATE FUNCTION, REVOKE, GRANT, NOTIFY ×2. The claims load after it
(run 51879173984) passed, the first since 2026-12-24.

**113_kg_claim_sources** — run 2026-12-26 the same way (run 51887352849). Kosh `113_kg_claim_sources.sql` as merged (#509):
adds `kg_source_family`, `kg_claims_for` and `kg_curate_claim` (service role only) for the who's-who claims panel. No data
changed. The Chandi Charitar II source (#504, open) has 115.

**114_kg_replace_bundle** — run 2026-12-26 the same way (run 51888810801, main at b8705a2). Kosh
`114_kg_replace_bundle.sql` as merged (#512): `kg_bundle_loads` and `kg_replace_bundle`, which the loader now calls for every
bundle. psql reported CREATE TABLE, ALTER TABLE, CREATE FUNCTION, REVOKE, GRANT, REVOKE, NOTIFY ×2. The claims load after it
(run 51888876144) replaced all 291 bundles rebuilt by kg-extract #14 (names matched on their full Gurmukhi): removed 1,521
relations, 4,534 event participants, 1,328 event places, 355 event orders, 933 union members, 662 union children, 3,190
mentions, 129 label claims and 207 orphaned draft concepts; wrote 1,512, 4,558, 1,331, 358, 989, 668, 3,201 and 95 back. No
reviewed rows were affected.

**116_kg_retry_late_passages** — run 2026-12-26 the same way (run 51981926603, main at 1e09cfc). Kosh
`116_kg_retry_late_passages.sql` as merged (#516): `kg_replace_bundle` marks a bundle loaded only once every passage it
cites is in the graph. psql reported CREATE FUNCTION, REVOKE, GRANT, NOTIFY ×2. No data changed; the claims load after it
(run 51982045267) passed with every bundle unchanged. 115 is reserved for #504 and not applied.
