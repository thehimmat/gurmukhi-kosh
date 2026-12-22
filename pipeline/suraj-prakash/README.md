# Suraj Prakash (Kavi Santokh Singh)

Corpus `suraj_prakash_rara`: the Nanak Prakash (1824) and the Gur Pratap Suraj Granth (1843), 1,281 aṇshū,
from the text Bhai Baljinder Singh (Rara Sahib, ik13.com) typed from Bhai Vir Singh's edition. The PDF is
archive.org's `sri-gur-pratap-suraj-granth`, `Suraj Granth.pdf` (11,874 pages).

## Rights

The poem is public domain. The typed text is not ours: the PDF's notice allows personal use only, and forbids
using the file in any project, decoded forms included, without Bhai Baljinder Singh's written permission.

- The source is `curator`, `pending` (migration 104), so only the curator sees it.
- **The text is never committed.** The scripts read and write it at paths outside the repo, and the tests use
  made-up lines.

## What the corpus holds

- **The poem only:** verse, chhand labels, invocations, colophons, and the Gurbani and Bhai Gurdas passages the
  poet quotes. Quotations sit between verses under their own `ਸ੍ਰੀ ਮੁਖਵਾਕ` heading.
- **Left out:** Bhai Vir Singh's commentary, variant readings and aṇshū titles.
- **Also left out:** verses 47–54 of Ayan 2, aṇshū 14, which he judges a later hand's (his note on PDF p. 11690
  says why), and his own closing verses after the last colophon (p. 11873).
- **Rows** follow Gur Sobha: one tuk per row, ending in ` ॥` or its verse number; a label is a row of its own.
- **`ang` is the PDF page.** `verse_id = line_no` is the running row number.
- **One shabad per aṇshū**, 940001–941281 in the work's order. Gur Sobha has one per run of a chhand, but the
  aṇshū is how this work is cited ("Rās 5, aṇshū 11"), by the podcast, the katha recordings and the knowledge
  graph alike. `shabadId("R5", 11)` gives the id.

Section keys: `NP1`, `NP2` (Nanak Prakash, two halves), `R1`–`R12` (Rās), `T1`–`T6` (Rut), `A1`, `A2` (Ayan).
`structure.json` holds the page each aṇshū starts on.

## How text and commentary are told apart

By type, not by wording. The edition sets verse in 16 pt black, labels in red, titles and colophons in maroon,
quoted Gurbani in navy, and commentary in green or 14 pt black. Where a gloss runs on from a verse on one line,
the size still splits them.

One exception: some numbered verses are set as quotations (the sākhī verses in Rut 5, aṇshū 3–5, for example).
Where the verse count skips and a quotation carries the missing numbers, `rescue()` puts it back in the text.

## Checks

- 1,281 aṇshū, 61,443 numbered verses: 51,727 in the Suraj Granth proper (reference works give 51,820) and 9,716
  in the Nanak Prakash (9,700).
- 55,977 verses have exactly four tuks and 5,284 have two; 189 have another count.
- Of 1.3 million words, 10 are malformed (typing slips in the source).
- `report.json` lists 224 misprinted verse numbers (shown corrected). It also lists 57 jumps in the printed count,
  most of them the same misprints (16, 27, 18), so a verse the typist dropped would show there.
- About 1,900 tuks had no closing danda in print and were split at the line end.
- Nanak Prakash, second half, aṇshū 49 has no colophon in the extract.

The typist's spellings are kept, with two repairs: marks go in Unicode order, and two vowel signs typed on one
letter become one (87 cases).

## Build and load

1. `python3 pipeline/suraj-prakash/extract.py "<Suraj Granth.pdf>" <outdir>` (needs pymupdf; about a minute).
2. `npm run build:suraj-prakash -- <outdir>/master.jsonl <outdir>/lines.json` prints 244,111 lines, 1,281 aṇshū,
   61,443 verses, 1,336,325 words (59,196 distinct).
3. Apply migration 104, then `npm run load:suraj-prakash -- <outdir>/lines.json` with
   `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` set. It refreshes the word stats itself.
4. `npm run pronounce` and `npm run searchfold` for the new words.

### With the commentary

`extract.py` also writes every page, verse and commentary both, in scan-text-layer's format, so the curator's
scan viewer (`/admin/scans`) can show it. Commentary lines have type `footnote`:

    npm run load:scan-text -- <outdir> suraj-prakash-teeka "Suraj Prakash with Bhai Vir Singh's commentary"

That is 9,187 pages and about 260,000 lines. Page images are optional (`pipeline/scans/text-layer/README.md`).

## Tests

`tests/suraj-prakash.test.ts`, `tests/db/suraj-prakash-source.test.ts`, and
`python3 pipeline/suraj-prakash/test_font.py`.
