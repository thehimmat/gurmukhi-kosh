# Knowledge graph loader (katha-transcripts, scan-text-layer → migrations 097-099)

Design: "Theme Knowledge Graph: Design Plan" (https://claude.ai/artifact/QSrqziyerhkJUASgUnPMEo).

The two pipelines each write a **passage file** per recording or scanned work: `source.json` and
`passages.jsonl` (katha-transcripts `tools/passages/SPEC.md`, scan-text-layer `docs/PASSAGES.md`).
This loader puts them into the `kg_` tables and then tags concept mentions in them.

    npm run load:graph -- <dir> [<dir> ...] [--canon canon_lines.jsonl] [--dry-run]

Each `<dir>` is one passage file or a folder of them (`../katha-transcripts/passages`).

## What a load does, per source

1. Upserts the source and its passages by their own ids. A corrected passage keeps its id; the
   wording it had goes to `kg_passage_history`.
2. Reports passages that have left the file, and **keeps them**: mentions and claims on them may
   have been reviewed. Retiring them is a curator decision.
3. Replaces the source's anchors (derived data). With `--canon`, each quoted ShabadOS line is placed
   on a Kosh line by its permanent ref (`line-refs.ts`): same corpus, same ang, same text ignoring
   spacing, vishraams, numerals and how the half-ha is typed; or the one line on the ang that
   contains it, where the Kosh holds a tuk pair as one line. Nothing ambiguous is placed.
4. Runs `kg_tag_mentions(source)`: every seeded or curated concept whose word or Gurmukhi label
   occurs in an original or commentary passage gets a mention (`rule_derived`, `unreviewed`).

## Keeping it current

`.github/workflows/graph-refresh.yml` runs nightly and on demand. It checks out both pipelines and
the ShabadOS database, exports the canonical lines, builds every passage file, and loads them. It
needs two repository secrets, `GRAPH_SOURCES_TOKEN` and `KOSH_SERVICE_ROLE_KEY` (see the workflow).

## Placement on real data (2026-12-04)

Built from 438 katha recordings and two steeks: 15,786 passages. Quoted lines, distinct:

| | Lines |
| --- | --- |
| SGGS, placed on a Kosh line | 1,912 |
| Dasam, placed | 71 |
| SGGS or Dasam, not placed (spelling differs between BaniDB and ShabadOS) | 66 |
| No Kosh corpus to look in (Bhai Gurdas has no page in ShabadOS; Nand Lal, Gur Sobha and others) | 167 |
