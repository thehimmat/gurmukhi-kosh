# ADR 001: One kosh, tagged along separate dimensions

**Status:** accepted 2026-11-30 · **Schema:** `supabase/migrations/094_kosh_dimensions.sql`

## Context

The kosh is growing past Gurbani: Bhai Gurdas, the Anandpur darbar's Braj works, other historical
manuscripts, and Panjabi commentary from pre-colonial sṭīks to modern ones. Splitting it into a
"Gurbani kosh" and a "Panjabi kosh" (and a third for Braj) doesn't hold up. Bhai Gurdas wrote his Vārāṅ
in Panjabi and his Kabitt in Braj. Gurbāṇī itself mixes Sahaskritī, Gāthā, Persian and Lahndī. The
Anandpur texts move between languages inside a single work. Which language a given word belongs to is
often unclear, and it can be more than one.

## Decision

**One lexicon.** Every word and lemma lives in one kosh. "Gurbani", "Braj" and "Panjabi" are filters
you view the kosh through, not separate stores.

**Separate dimensions, attached to where a word is found** rather than to the lemma:

| Dimension | Where it lives | Granularity | Filled from |
|---|---|---|---|
| Where found | `lines`, `word_occurrences` | Token | Ingestion (deterministic) |
| Standing | `sources.standing` | Work | Curator policy, once per work |
| Language variety | `language_variety_claims` | Work → shabad → line → occurrence | A cited source, or the curator |
| Date | `date_claims` | Work → shabad | A cited source, or the curator |
| Etymology | `etymology` (one row per claim) | Word | A cited dictionary only |

A lemma's language is whatever its attestations show. Mixed or uncertain cases show up as several
claims, or as none.

**No guessing.** A value comes from a source (provenance `imported`, with a citation) or from the
curator (`human_verified`), or it stays blank. Blank means unknown. The schema enforces this for
the new claims tables: computed, rule-derived and AI-drafted values are refused there. Conflicting
sourced claims are all kept, each with its own citation.

### Standing

`tier` stays as the coarse filter the apps already use. `standing` refines it, and a check constraint
keeps the two in agreement:

| standing | tier | Examples |
|---|---|---|
| `gurbani` | gurbani | SGGS, Dasam Granth, Sarbloh |
| `kirtan_approved` | historical | Bhai Gurdas, Bhai Nand Lal (the compositions the Sikh Rehat Maryada permits in kirtan besides Gurbani) |
| `sikh_literature` | historical | Sri Gur Sobha, Bhai Gurdas Singh, Suraj Prakash, rehatnāme |
| `commentary` | reference | sṭīks, Faridkot ṭīkā, Darpan, modern commentary |
| `lexicon` | reference | Mahan Kosh, older koshes and word lists |
| `reference` | reference | Pronunciation and santhyā guides, prosody, lessons |

Every new source must name its standing. A migration that adds one without it fails.

### Language variety

`language_varieties` is a fixed, extendable vocabulary. "Variety" rather than "language", because
some values are literary idioms or styles rather than separate languages: Sant Bhāshā, Sahaskritī
(Sanskrit-styled, not Sanskrit proper), Gāthā. Set a default per work or section, and override it
on a single line or token only when a source or the curator says so. There's no "uncertain" value:
uncertainty means no claim.

### Etymology

Etymology rows are already one claim per (word, source), with `provenance`, `source_code` and a
`doubtful` flag. The Mahan Kosh pipeline (`pipeline/etymology/ingest.ts`) takes the origin language
and root from Mahan Kosh's printed markers, which counts as sourced. It then looks the root up in a
Sanskrit or Perso-Arabic dictionary to attach a gloss:

- Monier-Williams, by exact headword. Deterministic: `lookup_basis = 'exact_headword'`.
- Steingass or Platts, choosing among homographs by edit distance. A heuristic:
  `lookup_basis = 'heuristic_homograph'`. The chosen gloss is ours, not Mahan Kosh's, and must be
  shown as such.

These rows are now attributed `source_code = 'mahan_kosh'`. No etymology is ever inferred by a model.

### Commentary and the Panjabi dictionary

Commentary is ingested as a corpus of its own (`standing = 'commentary'`), so its vocabulary becomes
part of a Panjabi dictionary alongside the scripture vocabulary. That includes modern Hindi loans and
Panjabified English. Loanwords are Panjabi lemmas with an etymology claim pointing to the origin
language, and only when a source states it. Hindi borrowing vs. a direct Sanskrit tatsama is often
undecidable, so leave those blank unless a source decides.

"Attested only in commentary" isn't stored. It's derived from occurrences by standing, the same way
`word_corpus_stats` already splits counts by source. Gurbani word statistics stay Gurbani-only by
filtering on standing.

This amends the scans model (`pipeline/scans/README.md`, 2026-10-06), where reference material never
counts toward word statistics. It still doesn't count toward Gurbani statistics. Commentary now has
statistics of its own.

### Paradigm layer (reserved, stretch goal)

Inflected forms are generated from paradigms, not entered by hand:

1. `paradigm_classes` holds one row per inflection class, per language variety (Braj and Gurbani
   endings differ). Each class cites its grammar (Shackle, Sahib Singh).
2. The curator assigns a lemma its class (`lexemes.paradigm_class`). That one choice is the only
   manual step.
3. Forms are generated by rule into `words` (`in_corpus = false`) and `word_forms`
   (`provenance = 'rule_derived'`, `rule_code` naming the paradigm). They're predicted until a
   corpus attests them.
4. A newly OCRed token that matches a predicted form becomes a candidate for review.

Where to stop: only lemmas with an assigned class get forms generated. Classes are assigned
gradually. The table and column exist now, empty, so the layer can be added later without a schema
change.

### Out of scope

Dictionary-entry links (`dict_entry_links`, `match_method` loose/stem) are candidate matches for
research, curator-only and unreviewed by design (#249). They are not claims about the words, so the
no-guessing rule doesn't apply to them.

## Consequences

- Language and date claims start empty. Their first values are the curator's to confirm, then load.
- The UI should label `heuristic_homograph` glosses as a suggested match. Until it does, they show
  as Mahan Kosh rows with a rule-derived badge.
- Filtering by language variety needs work-level claims first, then section overrides (e.g. Dasam
  Granth's Zafarnāmah, SGGS's Sahaskritī saloks).
