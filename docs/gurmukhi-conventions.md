# Gurmukhi conventions across the projects

These rules hold in every repo that handles Gurmukhi text: gurmukhi-kosh, kg-extract, katha-transcripts,
scan-text-layer and the rest of the ecosystem. They come from what went wrong, which is listed at the end.
When a repo's own notes disagree with this page, this page wins. Fix the repo, or add the exception here.

## 1. The Gurmukhi is the source of truth

- A person, place, group or thing is identified by its **Gurmukhi spelling**. English spellings ("Bidhi
  Chand", "Bidhichand", "Bhai Bidhi Chand Ji") only record how a speaker or writer said the name, and never
  decide who is meant.
- The canonical Gurmukhi comes from the primary text where it has been checked (the Suraj Prakash,
  aṇshū by aṇshū; see the knowledge-graph design doc, "Spelling reference for names"). Transcript and
  edition spellings are kept as alternate labels, with their source.
- **Different Gurmukhi means a different name**, unless a source or the curator says the two are one
  person. Then one spelling becomes an alias of the other. No rule merges them by itself.
- **The same Gurmukhi can name more than one thing**, so a matching key alone doesn't settle identity:
  - A place and a person are never one entity: the village ਭਾਈ ਰੂਪਾ and the man, the river ਗੰਗਾ and ਮਾਤਾ ਗੰਗਾ.
    Compare the type as well as the key.
  - Two people can share a name: ਮਿਹਰ ਚੰਦ the Bedi and ਮਿਹਰ ਚੰਦ of the battle of Kartarpur. The second takes a
    qualifier ("Bedi"), stored beside the name and never inside it.
- **A slug belongs to one concept of one type.** `bhana` is the doctrine ਭਾਣਾ (migration 099), so Bhai Bhana
  is `bhana-3c5f`.
- **Text that says when something happened is not a name**, even in Gurmukhi (ਘਟਿਕਾ ਚਤਰ ਜਾਮਨੀ ਰਹੇ).
- Brackets after an English name, as in `English (ਗੁਰਮੁਖੀ)`, hold the whole name in Gurmukhi or nothing.
  "Brahmins of Kashi (ਬ੍ਰਾਹਮਣ)" is a description with a fragment, not a name. Latin text inside the
  brackets is not Gurmukhi.

## 2. Latin letters: ISO 15919

Every Latin form of a Gurmukhi name or term that we write ourselves is ISO 15919, made by code from the
Gurmukhi, never typed by hand. The reference implementation is `kg_extract/iso15919.py` in kg-extract,
and its tests are the specification.

| Rule | Example |
| --- | --- |
| Letter for letter; long vowels and ē, ō marked | ਗੁਰੂ ਗੋਬਿੰਦ → gurū gōbind |
| Inherent a written inside a word, dropped only at its end | ਅਰਜਨ → arajan, ਕਰਤਾਰਪੁਰ → karatārapur |
| Tippi or bindi before a stop or nasal takes that letter's nasal | ਸਿੰਘ → siṅgh, ਅਨੰਦਪੁਰ → anandapur |
| Tippi elsewhere is ṁ; bindi on a vowel is m̐ | ਹੰਸ → haṁs, ਕੌਲਾਂ → kaulām̐ |
| Addak doubles the first letter of the next consonant | ਸਿੱਖ → sikkh, ਮੱਲ → mall |
| Nukta letters | ਸ਼ ś · ਖ਼ k͟h · ਗ਼ ġ · ਜ਼ z · ਫ਼ f · ਲ਼ ḷ |
| Names: each word capitalised | ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ → Gurū Harigōbind |

These forms keep their own schemes:

- **Slugs** are ASCII made from the ISO form (`sri-cand`). Slugs that already exist never change: the
  Kosh knows concepts by them.
- **Imported text keeps its source's own scheme.** BaniDB's `transliteration_en` and Shackle's
  romanisation are shown as their sources wrote them, not converted.
- **Sanskrit** is IAST or SLP1, as Cologne gives it. That is a different script and a different standard.

## 3. Identity keys and search keys

Code that compares Gurmukhi uses one of two kinds of key. Never use one for the other's job.

| | Identity key ("is this the same name?") | Search key ("show near matches") |
| --- | --- | --- |
| Keeps | every letter, vowel sign, halant | as little as recall needs |
| May drop | nukta, addak, spacing, punctuation; tippi = bindi; honorifics where they stand | vowel length, nasals, final short vowels, dental/retroflex pairs |
| Used for | merging entities, aliases, dedupe, claim ids | search boxes, OCR collation, suggestions |
| Examples | kg-extract `names.name_key` | Kosh `lib/gurmukhi-fold.ts`, `fuzzy_fold` (047), `dict_loose_key` (092), `editionFold` |

**Test cases every identity matcher must pass:**

- ਚੰਦੂ ≠ ਸ੍ਰੀ ਚੰਦ
- ਮਾਨ ਸਿੰਘ ≠ ਮਨੀ ਸਿੰਘ
- ਰਾਮਾ ≠ ਰਾਮੋ
- ਕਾਲੂ ≠ ਕੌਲਾਂ
- ਸਾਹਿਬ ਸਿੰਘ ≠ ਸਿੰਘ
- ਖ਼ਾਨ = ਖਾਨ
- ਅਟੱਲ = ਅਟਲ
- ਬਿਧੀ ਚੰਦ = ਬਿਧੀਚੰਦ
- ਭਾਈ ਜੇਠਾ = ਜੇਠਾ
- ਮਾਤਾ ਗੁਜਰੀ = ਗੁਜਰੀ

## 4. Pitfalls in code

Gurmukhi vowel signs (U+0A3E–0A4C), tippi (U+0A70), bindi (U+0A02), addak (U+0A71), halant (U+0A4D),
nukta (U+0A3C) and udaat (U+0A51) are **combining marks**. Most "word character" tools treat them as
punctuation and delete them without any error.

- **Python:** `\W`, `\w+`, `[^\w]` and `str.isalnum()` / `isalpha()` drop marks. Keep them explicitly
  (kg-extract `name_key` keeps `isalnum()` characters plus the Gurmukhi sign range). `.lower()` does
  nothing to Gurmukhi.
- **JavaScript:** `\w` and `\b` are ASCII-only without `u` and `\p{…}`. Use `\p{L}\p{M}\p{N}`.
- **Postgres:** `\W`, `[[:alnum:]]` and pg_trgm's word splitting depend on locale and drop or split on
  ਼ and ੍. `similarity()` ignores them.
- **NFKD + ASCII encode** (`unaccent`, slugify) turns Gurmukhi into nothing. Transliterate first.
- **Nukta letters in character classes:** in NFD, ਖ਼ is ਖ followed by ਼. So a class written
  `[…ਖ਼…]` also matches a bare ਖ. Work in NFD and list the nukta itself.
- **ZWJ/ZWNJ (U+200D/C)** can split tokens. Strip them before keying.
- **Honorifics are stripped by position:**
  - Before a name: Bhai, Bibi, Baba, Mata, Kavi, Mahakavi.
  - After a name: Ji, Sahib, Dev, Patshah, Maharaj.
  - ਸ੍ਰੀ only before ਗੁਰੂ. ਸ੍ਰੀ ਚੰਦ and ਸਾਹਿਬ ਸਿੰਘ are whole names.

## 5. Known disagreements to settle

- **Kosh seed labels.** The `translit` column in migration 102 uses a practical style, "Gurū Arjan Dev",
  where ISO 15919 gives "Gurū Arajan Dēv". Migration 101 calls these ISO 15919. They need regenerating
  with the reference implementation.
- **Empty ISO columns.** `words.roman_iso15919` and `roman_practical` (004) are shown as ISO 15919 on the
  word page, but nothing in this repo fills them.
- **`word_stem_groups` (006).** Its trailing-mark class lists nukta letters precomposed, so it also strips
  ਕ ਖ ਗ ਜ ਡ ਢ ਫ at a word's end (ਲੋਕ → ਲੋ). This is the nukta pitfall above.
- **Line keys disagree on udaat (U+0A51).** gurmukhi-kosh `pipeline/graph/line-refs.ts` drops it, while
  katha-transcripts `tools/passages/canon.py` rewrites ੑ as ੍ਹ.
- **Glossary vs seed spelling.** katha-transcripts `suraj_glossary.md` gives ਤੇਗ਼ and ਹਰਿਰਾਇ where the
  Kosh seed has ਤੇਗ and ਹਰਿ ਰਾਇ. Identity keys treat these as equal, but displayed labels differ.
- **English in transcripts.** The transcripts use the speaker's English ("Guru Tegh Bahadur"). That is
  correct for transcript text, which records what was said. Only the data layer uses Gurmukhi identity
  and ISO 15919.

## 6. What went wrong (26 December 2026)

kg-extract keyed names with `re.sub(r"[\s\W_]+", "", s)`, which removed every vowel sign, tippi and halant.
That left names matched on bare consonants, so ਚੰਦੂ and ਸ੍ਰੀ ਚੰਦ became one person. Each wrong match was
then saved as an alias, so every later episode repeated it.

- **Scale:** 735 links in 159 bundles. The worst was Kaulan (ਕੌਲਾਂ) on Guru Nanak's father Kalu (ਕਾਲੂ),
  with 49 links.
- **Fixes:**
  - kg-extract #14: Gurmukhi-only identity, ISO 15919, and a rebuild of every bundle.
  - Kosh migration 114: a rebuilt bundle replaces its unreviewed rows.
  - kg-extract: bundle dedupe tells vowel-sign variants apart.
- **Lesson:** a lossy key is fine for search, but a lossy key used for identity spreads its errors to
  everything built on it.
