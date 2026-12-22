# ਗੁਰਬਾਣੀ ਖੋਜ ਕੋਸ਼ — Gurbani Search Dictionary

The dictionary half of the site at [search.atthebunga.com](https://search.atthebunga.com) (repo name: `gurmukhi-kosh`).

A dictionary of Sri Guru Granth Sahib: an entry for every unique word in the text, with grammar,
etymology, definitions, and a link to every place the word occurs in scripture. The aim is a
word-by-word reference that makes Gurbani readable for learners, not just searchable.

## What's inside

- **Every word**: unique Gurmukhi word forms across all 1430 angs, with occurrence counts.
- **Definitions**: multiple senses per word, drawn from classical Gurmukhi lexicography.
- **Grammar**: part of speech, gender, number, and case where a source states them. Inflected
  forms are grouped under their headword where Shackle's glossary lists them (about 1,900 words);
  nothing is inferred from spelling.
- **Etymology**: origin chains for each word.
- **Concordance**: every line a word appears in, with its position.

## Stack

Next.js (App Router), TypeScript, Tailwind CSS, backed by a Postgres (Supabase) database. An
ingestion pipeline builds the corpus and dictionary tables from public Gurbani data sources.

Claude can search the dictionaries through an MCP server at `/mcp/<token>`. See [docs/mcp.md](docs/mcp.md).

## Local setup

Install and run everything from this repo's folder, whether it is cloned on its own or sits inside
the Gurmukhi suite folder:

```bash
npm ci --workspaces=false     # exact versions from package-lock.json, the same tree CI builds
cp env.example .env.local     # then fill in the values, see below
npm run lint
npx tsc --noEmit
npx vitest run                # the whole suite, including tests/db
```

In `.env.local`, the two `NEXT_PUBLIC_*` values are enough for lint, typecheck and tests. The
public ones for the live database are in the `tests` job of `.github/workflows/ci.yml`. Delete the
other placeholder lines unless you have real values. `npm run dev` then serves
http://localhost:3004.

`tests/db/` needs no credentials: it replays every migration into an in-process Postgres (PGlite),
see `tests/db/README.md`. Other tests query the live database, so they need the network. CI runs
Node 22; newer odd-numbered releases such as 23 print `EBADENGINE` warnings during install.

Inside the suite folder:

- `--workspaces=false` keeps the install to this repo's `node_modules`. The suite's `node_modules`
  and lockfile are not touched, and `@atthebunga/gurmukhi-input` comes from the registry at the
  pinned version, so local edits to `shared/gurmukhi-input` show up only after publishing and
  bumping the pin.
- An `npm install` at the suite root rearranges this folder's `node_modules` with versions that can
  differ from the lockfile. Run `npm ci --workspaces=false` here again afterwards.
- `Cannot read properties of null (reading 'edgesOut')` from a suite-root install is a bug in npm
  before 11.6.0. Check `npm -v`; `which -a npm` shows whether an older copy comes first.

After changing dependencies in `package.json`, run `npm run lockfile:refresh`.

### Private tests

Tests whose fixtures quote rights-pending sources (Sahib Singh's Darpan pad-arth, Sri Gur Sobha
ISS 2014, SikhRI, Shackle's glossary) are kept out of this repo while permission is pending. They
live in the private repo `thehimmat/gurmukhi-kosh-private`, mirroring this repo's paths:

```bash
git clone git@github.com:thehimmat/gurmukhi-kosh-private.git private   # gitignored
npm run test:private                                                   # skips if private/ is absent
python3 private/pipeline/gur-sobha/test_extract.py
```

Public CI does not run them, so run them locally before merging changes to the pad-arth parser,
the Gur Sobha or SikhRI pipelines, or the Shackle transliterator and form links.

---

One of a suite of Gurmukhi and Gurbani tools. More at [thehimmat.com](https://thehimmat.com).
