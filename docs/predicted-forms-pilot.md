# Predicted forms: SLS rules table and pilot report (#460, step 1)

Status: proposal for review. Nothing here is built into the app. The rules below are
Shackle, *An Introduction to the Sacred Language of the Sikhs* (SLS, SOAS 1983). Section
numbers (§) and book page numbers are Shackle's. Pilot words: ਹੋਇ (verb), ਸਭੁ
(pronominal adjective), ਮਨੁ (noun).

## How this was produced

- Rules were read from a page-by-page transcription of SLS (Drive: "An Introduction to the
  Sacred Language of the Sikhs - C. Shackle (SOAS, 1983, transcription).md"; each page is
  labelled PDF page and book page). Tables there are flattened row by row, so a column
  assignment is an inference. The `gurbani-grammar-shackle` skill's synthesis was used as a
  second reading and agrees everywhere; it was not used as a source.
- **Not verified against page images.** The scan PDF (21 MB) is over the Drive connector
  limit and is not on this machine, so no page image was rendered. Four spots are worth a
  human look at the page: pp. 43-44 (§051-052), pp. 47-48 (§060), pp. 88-90 (§141-142) and
  p. 105 (§163, the ਸਭੁ row).
- Attestation: each predicted spelling is matched to `words.gurmukhi` and counted per
  corpus from `word_corpus_stats` (built from `lines.source_fk`: 1 SGGS, 2 Bhai Gurdas,
  3 Dasam, 4 Sarbloh). Matching ignores nasal signs (bindi, final tippi) and treats ਨ੍ਹ as ਨ
  (corpus writes ਹੋਵਨਿ for SLS ਹੋਵਨ੍ਹਿ). It keeps ਣ and ਨ apart, because folding them merged
  ਮਨ with ਮਣ 'weight' and ਮੰਨ 'believe'; the rules list both spellings where SLS does.
- Not done: cross-check against Gurbani Viakaran (#24). Sahib Singh's framework (kaarak,
  purakh) is a different cut and the extraction is not built. No SLS/Viakaran conflict has
  been found because none has been looked for yet.

## Reading the attestation numbers

Attestation is by spelling, not by function. ਹੋਇ is at once the absolutive, the 3s present
and the short 2s imperative; ਹੋਈ is 1s short, 3s extended and the feminine past participle;
ਹੋਹਿ is 2s and 3p. A spelling's count is the same in every cell it can fill, and says only
that the spelling exists, never that a given line uses that cell. Overlaps are shown in every
cell the rules give, not resolved.

## Rules table (pilot scope)

Classes needed by the pilot: **vowel-stem verb**, **noun m. I**, **pronominal adjective PII**.

| Rule | Cell | Endings (stem ਹੋ- short, ਹੋਵ- long) | SLS source |
|---|---|---|---|
| V-PR-1S-LONG | present 1s | -vāṁ ਹੋਵਾ, -vīṁ ਹੋਵੀ, -vauṁ ਹੋਵਉ | §051 p.43 |
| V-PR-1S-SHORT | present 1s | -īṁ ਹੋਈ, -uṁ ਹੋਉ (no short form of -vāṁ) | §060 p.47 |
| V-PR-2S-LONG / SHORT | present 2s | -vaṁhi ਹੋਵਹਿ / -ṁhi ਹੋਹਿ | §051 p.43; §060 p.47 |
| V-PR-3S-LONG | present 3s | -vai ਹੋਵੈ (the only long form) | §051 p.43 |
| V-PR-3S-LONG-EXT | present 3s | -vaī ਹੋਵਈ | §052 p.44 |
| V-PR-3S-SHORT | present 3s | -e ਹੋਏ, -i ਹੋਇ (end-of-verse) | §060 p.47 |
| V-PR-3S-SHORT-EXT | present 3s | -ī ਹੋਈ | §060 p.48 |
| V-PR-1P-LONG / SHORT | present 1p | -vaṁha ਹੋਵਹ / -ṁha ਹੋਹ | §051 p.43; §060 p.47 |
| V-PR-2P-LONG / SHORT | present 2p | -vahu ਹੋਵਹੁ / -hu ਹੋਹੁ | §051 p.43; §060 p.47 |
| V-PR-3P-LONG / SHORT | present 3p | -vanhi ਹੋਵਨ੍ਹਿ, -vaṁhi ਹੋਵਹਿ / -nhi ਹੋਨ੍ਹਿ, -ṁhi ਹੋਹਿ | §051 p.43; §060 p.47 |
| V-PR-3P-*-EXT | present 3p | long: -vanhī, -vaṁhī (ਹੋਵਨ੍ਹੀ ਹੋਵਹੀ), §052 p.44. Short: -ṁhī ਹੋਹੀ, §060 p.48. Short -nhī ਹੋਨ੍ਹੀ is **by analogy**: p.48 lists only ਹੋਈ and ਹੋਹੀ | §052 p.44; §060 p.48 |
| V-IMP-2P | imperative 2p | ਹੋਹੁ (given for ਹੋਇ), ਹੋਵਹੁ (vowel-stem rule) | §112 pp.73-74 |
| V-IMP-2S | imperative 2s | ਹੋਉ, ਹੋਇ **by analogy** with ਆਉ/ਪਾਇ; ਹੋਇ's own 2s is not listed | §112 p.74 |
| V-FUT-S-1S..3P | S-future | -sāṁ -saṁhi -sī -saṁha -sahu -sanhi/-saṁhi added directly to ਹੋ- (ਹੋਸਾ ਹੋਸਹਿ ਹੋਸੀ ਹੋਸਹ ਹੋਸਹੁ ਹੋਸਨ੍ਹਿ/ਹੋਸਹਿ) | §130 p.83 |
| V-FUT-G-* | G-future | -auṁgā/ī, -aṁhigā/ī, -aigā/ī, -ahuge, -aṁhige on long or short present (1p and f. 2p/3p "not normally used"); special 3s ਹੋਗੁ m, ਹੋਗਿ f | §131 p.84 |
| V-PP-MSD | past participle msd | ਹੋਇਆ = ਹੂਆ = ਭਇਆ | §190 p.121; §191 p.122 |
| V-PP-O | pp msd -o | ਹੋਇਓ ਭਇਓ ਹੂਓ | §210 p.133 |
| V-PP-INFL | pp mpd, fsd, fpd | ਹੋਏ ਹੋਈ ਹੋਈਆ (AII pattern as ਆਇਆ ਆਏ ਆਈ ਆਈਆ) | §190 p.121 |
| V-PP-IRR-INFL | pp of ਭਇਆ, ਹੂਆ | ਭਏ ਭਈ ਭਈਆ, ਹੂਏ ਹੂਈ ਹੂਈਆ **by analogy**; SLS tables the msd only | §191 p.122 |
| V-PTC-T | present participle T | ਹੋਤਾ ਹੋਤੁ ਹੋਤੋ ਹੋਤਉ (short forms only for these vowel-stems), f. ਹੋਤੀ, mp. ਹੋਤੇ | §220 pp.139-140 |
| V-PTC-D | present participle D | vowel-stem + -ṁdā ਹੋਂਦਾ (corpus also ਹੋਦਾ), ਹੋਂਦੀ ਹੋਂਦੇ | §221 p.140 |
| V-PTC-ADV / V-PP-ADV | adverbial participles | -te -tiāṁ -ta -de -diāṁ; pp -e -iāṁ | §231 pp.145-146; §232 p.147 |
| V-INF / V-GER | infinitive, gerundive | vowel-stems -vaṇu or -ṇu (ਹੋਵਣੁ ਹੋਣੁ; ਹੋਵਣਾ ਹੋਣਾ), o. -aṇa, l. -aṇi; ਣ and ਨ spellings both listed | §180 pp.115-116 |
| N1-SD | m. I sd. | ਮਨੁ, lengthened ਮਨੋ | §141 p.88; §011 |
| N1-SO | m. I so. | ਮਨ = ਮਨੈ | §090 p.62; §141 p.88 |
| N1-SL | m. I sl. | ਮਨਿ = ਮਨੇ = ਮਨੀ | §141 p.88 |
| N1-SV | m. I sv. | ਮਨ = ਮਨਾ ("sv. in -a is commoner") | §110 p.72 |
| N1-SA | m. I sa. | ਮਨਹੁ | §120 p.78 |
| N1-PD | m. I pd. | ਮਨ | §090 p.62 |
| N1-PO | m. I po. | ਮਨਾ (ਮਨਾਂ) | §090 p.62; §141 p.88 |
| N1-PL | m. I pl. | ਮਨੀ (ਮਨੀਂ) | §141 p.88 |
| (none) | m. I pv. | no form: "pv. forms hardly occur" | §110 p.72 |
| P2-MSD | PII msd | ਸਭੁ, emphatic ਸਭੋ | §022 p.27; §163 p.105 |
| P2-FSD | PII fsd | ਸਭ, emphatic ਸਭਾ | §032 p.32; §163 p.105 |
| P2-SO / SL | PII so. / sl. | ਸਭ = ਸਭਸੁ / ਸਭ = ਸਭਸੈ (sl. is read two ways: ਸਭਸੈ off the scan, moderate confidence, and ਸਭਤੈ in the page transcription, the skill's lesson text and Shackle's Glossary, which records ਸਭਤੈ as sl.; both are predicted and flagged, not resolved); "no special form for sl.(ag.)" | §163 p.105 |
| P2-PD | PII pd. | ਸਭ = ਸਭਿ, emphatic ਸਭੇ | §022 p.27; §163 p.105 |
| P2-PO / PL | PII po. / pl. | ਸਭ = ਸਭਨਾ / ਸਭ = ਸਭਨੀ | §163 p.105 |

Not predicted, on purpose: extended -e- rhyme forms (SLS gives them for ਕਰਿ only), present
passive (§170, a transitive-verb form), ablative and vocative plural of ਮਨੁ, any form SLS
calls "not normally used".

## Pilot results

Per-cell attestation, then per-rule hit rate. "Shackle records this spelling" means the
spelling is already a Shackle-tagged form (`word_forms`) of the lexeme, so a prediction
there fills nothing new.


### ਹੋਇ

| Cell | Predicted form | Rule | SGGS | BG | Dasam | Sarbloh | Shackle records this spelling |
|---|---|---|---|---|---|---|---|
| pres 1s | ਹੋਵਾ | V-PR-1S-LONG | 18 | 0 | 0 | 0 | no |
| pres 1s | ਹੋਵੀ | V-PR-1S-LONG | 22 | 1 | 0 | 0 | no |
| pres 1s | ਹੋਵਉ | V-PR-1S-LONG | 2 | 0 | 0 | 0 | no |
| pres 1s | ਹੋਈ | V-PR-1S-SHORT | 443 | 35 | 56 | 8 | yes |
| pres 1s | ਹੋਉ | V-PR-1S-SHORT | 0 | 1 | 0 | 0 | no |
| pres 2s | ਹੋਵਹਿ | V-PR-2S-LONG | 69 | 0 | 3 | 2 | yes |
| pres 2s | ਹੋਹਿ | V-PR-2S-SHORT | 59 | 4 | 25 | 11 | yes |
| pres 3s | ਹੋਵੈ | V-PR-3S-LONG | 476 | 40 | 8 | 11 | yes |
| pres 3s | ਹੋਵਈ | V-PR-3S-LONG-EXT | 53 | 11 | 0 | 2 | yes |
| pres 3s | ਹੋਏ | V-PR-3S-SHORT | 99 | 17 | 10 | 2 | no |
| pres 3s | ਹੋਇ | V-PR-3S-SHORT | 1504 | 511 | 273 | 184 | yes |
| pres 3s | ਹੋਈ | V-PR-3S-SHORT-EXT | 443 | 35 | 56 | 8 | yes |
| pres 1p | ਹੋਵਹ | V-PR-1P-LONG | 2 | 0 | 0 | 0 | no |
| pres 1p | ਹੋਹ | V-PR-1P-SHORT | 0 | 0 | 0 | 2 | no |
| pres 2p | ਹੋਵਹੁ | V-PR-2P-LONG | 11 | 0 | 2 | 2 | no |
| pres 2p | ਹੋਹੁ | V-PR-2P-SHORT | 47 | 0 | 12 | 100 | no |
| pres 3p | ਹੋਵਨ੍ਹਿ (corpus spelling ਹੋਵਨਿ) | V-PR-3P-LONG | 6 | 13 | 0 | 1 | yes |
| pres 3p | ਹੋਵਹਿ | V-PR-3P-LONG | 69 | 0 | 3 | 2 | yes |
| pres 3p | ਹੋਵਨ੍ਹੀ (corpus spelling ਹੋਵਨੀ) | V-PR-3P-LONG-EXT | 2 | 0 | 0 | 0 | yes |
| pres 3p | ਹੋਵਹੀ | V-PR-3P-LONG-EXT | 0 | 1 | 0 | 0 | yes |
| pres 3p | ਹੋਨ੍ਹਿ (corpus spelling ਹੋਨਿ) | V-PR-3P-SHORT | 3 | 5 | 1 | 2 | no |
| pres 3p | ਹੋਹਿ | V-PR-3P-SHORT | 59 | 4 | 25 | 11 | yes |
| pres 3p | ਹੋਨ੍ਹੀ (corpus spelling ਹੋਨੀ) | V-PR-3P-SHORT-EXT | 1 | 0 | 0 | 0 | no |
| pres 3p | ਹੋਹੀ | V-PR-3P-SHORT-EXT | 2 | 0 | 2 | 0 | yes |
| imper 2p | ਹੋਹੁ | V-IMP-2P | 47 | 0 | 12 | 100 | no |
| imper 2p | ਹੋਵਹੁ | V-IMP-2P | 11 | 0 | 2 | 2 | no |
| imper 2s | ਹੋਉ (by analogy) | V-IMP-2S | 0 | 1 | 0 | 0 | no |
| imper 2s | ਹੋਇ (by analogy) | V-IMP-2S | 1504 | 511 | 273 | 184 | yes |
| fut 1s | ਹੋਸਾ | V-FUT-S-1S | 1 | 0 | 0 | 0 | no |
| fut 1s | ਹੋਵਉਗਾ | V-FUT-G-1S | 0 | 0 | 0 | 0 | no |
| fut 1s | ਹੋਉਗਾ | V-FUT-G-1S | 0 | 0 | 0 | 0 | no |
| fut 1s | ਹੋਵਉਗੀ | V-FUT-G-1S | 0 | 0 | 0 | 0 | no |
| fut 1s | ਹੋਉਗੀ | V-FUT-G-1S | 0 | 0 | 0 | 0 | no |
| fut 2s | ਹੋਸਹਿ | V-FUT-S-2S | 0 | 0 | 0 | 0 | no |
| fut 2s | ਹੋਵਹਿਗਾ | V-FUT-G-2S | 0 | 0 | 0 | 0 | no |
| fut 2s | ਹੋਹਿਗਾ | V-FUT-G-2S | 0 | 0 | 0 | 0 | no |
| fut 2s | ਹੋਵਹਿਗੀ | V-FUT-G-2S | 0 | 0 | 0 | 0 | no |
| fut 2s | ਹੋਹਿਗੀ | V-FUT-G-2S | 0 | 0 | 0 | 0 | no |
| fut 3s | ਹੋਸੀ | V-FUT-S-3S | 31 | 2 | 21 | 2 | yes |
| fut 3s | ਹੋਵੈਗਾ | V-FUT-G-3S | 0 | 0 | 0 | 0 | no |
| fut 3s | ਹੋਇਗਾ | V-FUT-G-3S | 10 | 0 | 0 | 0 | yes |
| fut 3s | ਹੋਵੈਗੀ | V-FUT-G-3S | 0 | 0 | 0 | 1 | no |
| fut 3s | ਹੋਇਗੀ | V-FUT-G-3S | 1 | 0 | 1 | 0 | no |
| fut 3s | ਹੋਗੁ | V-FUT-G-3S | 21 | 1 | 0 | 1 | yes |
| fut 3s | ਹੋਗਿ | V-FUT-G-3S | 0 | 0 | 1 | 1 | no |
| fut 1p | ਹੋਸਹ | V-FUT-S-1P | 0 | 0 | 0 | 0 | no |
| fut 2p | ਹੋਸਹੁ | V-FUT-S-2P | 0 | 0 | 0 | 0 | no |
| fut 2p | ਹੋਵਹੁਗੇ | V-FUT-G-2P | 0 | 0 | 0 | 0 | no |
| fut 2p | ਹੋਹੁਗੇ | V-FUT-G-2P | 0 | 0 | 0 | 0 | no |
| fut 3p | ਹੋਸਨ੍ਹਿ | V-FUT-S-3P | 0 | 0 | 0 | 0 | no |
| fut 3p | ਹੋਸਹਿ | V-FUT-S-3P | 0 | 0 | 0 | 0 | no |
| fut 3p | ਹੋਵਹਿਗੇ | V-FUT-G-3P | 0 | 0 | 0 | 0 | no |
| fut 3p | ਹੋਹਿਗੇ | V-FUT-G-3P | 1 | 0 | 6 | 4 | no |
| pp msd | ਹੋਇਆ | V-PP-MSD | 34 | 6 | 1 | 0 | yes |
| pp msd | ਹੂਆ | V-PP-MSD | 31 | 0 | 6 | 0 | yes |
| pp msd | ਭਇਆ | V-PP-MSD | 286 | 2 | 3 | 0 | no |
| pp mpd/fsd/fpd | ਹੋਏ (by analogy) | V-PP-INFL | 99 | 17 | 10 | 2 | no |
| pp mpd/fsd/fpd | ਹੋਈ (by analogy) | V-PP-INFL | 443 | 35 | 56 | 8 | yes |
| pp mpd/fsd/fpd | ਹੋਈਆ (by analogy) | V-PP-INFL | 3 | 0 | 4 | 1 | no |
| pres ptc T | ਹੋਤਾ | V-PTC-T | 18 | 0 | 2 | 1 | no |
| pres ptc T | ਹੋਤੁ | V-PTC-T | 6 | 0 | 2 | 54 | no |
| pres ptc T | ਹੋਤੋ | V-PTC-T | 3 | 0 | 2 | 0 | yes |
| pres ptc T | ਹੋਤਉ | V-PTC-T | 1 | 0 | 0 | 0 | yes |
| pres ptc T | ਹੋਤੀ | V-PTC-T | 15 | 0 | 1 | 2 | no |
| pres ptc T | ਹੋਤੇ | V-PTC-T | 13 | 0 | 0 | 3 | no |
| pres ptc D | ਹੋਂਦਾ | V-PTC-D | 4 | 2 | 0 | 0 | yes |
| pres ptc D | ਹੋਦਾ | V-PTC-D | 4 | 2 | 0 | 0 | yes |
| pres ptc D | ਹੋਂਦੀ | V-PTC-D | 5 | 7 | 0 | 0 | no |
| pres ptc D | ਹੋਂਦੇ | V-PTC-D | 2 | 4 | 0 | 0 | no |
| infinitive | ਹੋਵਣੁ | V-INF | 0 | 0 | 0 | 0 | no |
| infinitive | ਹੋਣੁ | V-INF | 0 | 1 | 0 | 0 | no |
| infinitive | ਹੋਵਨੁ | V-INF | 3 | 0 | 0 | 1 | no |
| infinitive | ਹੋਨੁ | V-INF | 1 | 0 | 0 | 1 | no |
| infinitive | ਹੋਵਣ | V-INF | 0 | 0 | 0 | 0 | no |
| infinitive | ਹੋਣ | V-INF | 0 | 1 | 0 | 0 | no |
| infinitive | ਹੋਵਨ | V-INF | 0 | 0 | 2 | 2 | no |
| infinitive | ਹੋਨ | V-INF | 1 | 2 | 12 | 10 | no |
| infinitive | ਹੋਵਣਿ | V-INF | 0 | 0 | 0 | 0 | no |
| infinitive | ਹੋਣਿ | V-INF | 0 | 0 | 0 | 0 | no |
| infinitive | ਹੋਵਨਿ | V-INF | 6 | 13 | 0 | 1 | yes |
| infinitive | ਹੋਨਿ | V-INF | 3 | 5 | 1 | 2 | no |
| pp msd [-o] | ਹੋਇਓ | V-PP-O | 11 | 0 | 0 | 0 | no |
| pp msd [-o] | ਭਇਓ | V-PP-O | 120 | 0 | 62 | 2 | no |
| pp msd [-o] | ਹੂਓ | V-PP-O | 0 | 0 | 2 | 1 | no |
| adverbial pres ptc | ਹੋਤੇ | V-PTC-ADV | 13 | 0 | 0 | 3 | no |
| adverbial pres ptc | ਹੋਤਿਆ | V-PTC-ADV | 0 | 0 | 0 | 0 | no |
| adverbial pres ptc | ਹੋਤ | V-PTC-ADV | 83 | 0 | 493 | 186 | no |
| adverbial pres ptc | ਹੋਦੇ | V-PTC-ADV | 2 | 4 | 0 | 0 | no |
| adverbial pres ptc | ਹੋਦਿਆ (corpus spelling ਹੋਦਿਆਂ) | V-PTC-ADV | 1 | 0 | 0 | 0 | no |
| adverbial pp | ਹੋਏ | V-PP-ADV | 99 | 17 | 10 | 2 | no |
| adverbial pp | ਹੋਇਆ | V-PP-ADV | 34 | 6 | 1 | 0 | yes |
| adverbial pp | ਹੂਏ | V-PP-ADV | 11 | 0 | 7 | 6 | no |
| pp (bhaiaa, hooaa) inflected | ਭਏ (by analogy) | V-PP-IRR-INFL | 479 | 3 | 819 | 442 | no |
| pp (bhaiaa, hooaa) inflected | ਭਈ (by analogy) | V-PP-IRR-INFL | 187 | 3 | 857 | 331 | no |
| pp (bhaiaa, hooaa) inflected | ਭਈਆ (by analogy) | V-PP-IRR-INFL | 9 | 1 | 4 | 1 | yes |
| pp (bhaiaa, hooaa) inflected | ਹੂਏ (by analogy) | V-PP-IRR-INFL | 11 | 0 | 7 | 6 | no |
| pp (bhaiaa, hooaa) inflected | ਹੂਈ (by analogy) | V-PP-IRR-INFL | 1 | 0 | 1 | 0 | no |
| pp (bhaiaa, hooaa) inflected | ਹੂਈਆ (by analogy) | V-PP-IRR-INFL | 0 | 0 | 1 | 0 | no |
| gerundive | ਹੋਵਣਾ | V-GER | 1 | 1 | 0 | 0 | no |
| gerundive | ਹੋਣਾ | V-GER | 2 | 1 | 0 | 0 | no |
| gerundive | ਹੋਵਨਾ | V-GER | 3 | 0 | 0 | 0 | no |
| gerundive | ਹੋਨਾ | V-GER | 3 | 0 | 0 | 0 | no |

Predicted spellings: 88; attested: 67; unattested: ਹੋਸਹਿ ਹੋਸਹ ਹੋਸਹੁ ਹੋਸਨ੍ਹਿ ਹੋਵਉਗਾ ਹੋਉਗਾ ਹੋਵਉਗੀ ਹੋਉਗੀ ਹੋਵਹਿਗਾ ਹੋਹਿਗਾ ਹੋਵਹਿਗੀ ਹੋਹਿਗੀ ਹੋਵੈਗਾ ਹੋਵਹੁਗੇ ਹੋਹੁਗੇ ਹੋਵਹਿਗੇ ਹੋਵਣੁ ਹੋਵਣ ਹੋਵਣਿ ਹੋਣਿ ਹੋਤਿਆ.
Shackle-recorded spellings not predicted by these rules: ਹੋਆ (pp., 236); ਹੋਵਸਿ (pres. 3s., 1); ਹੋਵਸੀ (pres. 3s., 1); ਹੋਇਸੀ (fut. 3s., 4); ਹੋਇਬਾ (fut. 3s., 1); ਹੋਗ (fut. 3s. f., 3); ਹੋਵਗਿ (fut. 3s. f., 2).

### ਮਨੁ

| Cell | Predicted form | Rule | SGGS | BG | Dasam | Sarbloh | Shackle records this spelling |
|---|---|---|---|---|---|---|---|
| sd | ਮਨੁ | N1-SD | 1513 | 30 | 64 | 52 | yes |
| sd | ਮਨੋ | N1-SD | 10 | 0 | 403 | 10 | yes |
| so | ਮਨ | N1-SO | 1430 | 52 | 1188 | 364 | yes |
| so | ਮਨੈ | N1-SO | 21 | 1 | 43 | 3 | yes |
| sl | ਮਨਿ | N1-SL | 1430 | 53 | 200 | 275 | yes |
| sl | ਮਨੇ | N1-SL | 5 | 1 | 3 | 0 | no |
| sl | ਮਨੀ | N1-SL | 4 | 0 | 11 | 31 | no |
| sv | ਮਨ | N1-SV | 1430 | 52 | 1188 | 364 | yes |
| sv | ਮਨਾ | N1-SV | 91 | 0 | 5 | 6 | yes |
| sa | ਮਨਹੁ | N1-SA | 69 | 5 | 4 | 19 | yes |
| pd | ਮਨ | N1-PD | 1430 | 52 | 1188 | 364 | yes |
| po | ਮਨਾ | N1-PO | 91 | 0 | 5 | 6 | yes |
| po | ਮਨਾਂ | N1-PO | 91 | 0 | 5 | 6 | yes |
| pl | ਮਨੀ | N1-PL | 4 | 0 | 11 | 31 | no |
| pl | ਮਨੀਂ (corpus spelling ਮਨਂੀ/ਮਨੀ) | N1-PL | 4 | 0 | 11 | 31 | no |

Predicted spellings: 11; attested: 11; unattested: none.
Shackle-recorded spellings not predicted by these rules: ਮੰਨ (so., 18); ਮੰਨਿ (sl., 174); ਮਨਹਿ (sl., 98).

### ਸਭੁ

| Cell | Predicted form | Rule | SGGS | BG | Dasam | Sarbloh | Shackle records this spelling |
|---|---|---|---|---|---|---|---|
| msd | ਸਭੁ | P2-MSD | 990 | 19 | 8 | 68 | yes |
| msd | ਸਭੋ | P2-MSD | 28 | 2 | 42 | 1 | yes |
| fsd | ਸਭ | P2-FSD | 1241 | 111 | 1879 | 207 | yes |
| fsd | ਸਭਾ | P2-FSD | 47 | 11 | 98 | 66 | yes |
| so | ਸਭ | P2-SO | 1241 | 111 | 1879 | 207 | yes |
| so | ਸਭਸੁ | P2-SO | 5 | 0 | 0 | 0 | yes |
| sl | ਸਭ | P2-SL | 1241 | 111 | 1879 | 207 | yes |
| sl | ਸਭਤੈ | P2-SL | 2 | 0 | 0 | 0 | yes |
| pd | ਸਭ | P2-PD | 1241 | 111 | 1879 | 207 | yes |
| pd | ਸਭਿ | P2-PD | 738 | 28 | 7 | 816 | yes |
| pd | ਸਭੇ | P2-PD | 71 | 18 | 34 | 5 | yes |
| po | ਸਭ | P2-PO | 1241 | 111 | 1879 | 207 | yes |
| po | ਸਭਨਾ | P2-PO | 150 | 24 | 1 | 0 | yes |
| pl | ਸਭ | P2-PL | 1241 | 111 | 1879 | 207 | yes |
| pl | ਸਭਨੀ | P2-PL | 32 | 1 | 4 | 0 | yes |

Predicted spellings: 10; attested: 10; unattested: none.
Shackle-recorded spellings not predicted by these rules: ਸਭਸੈ (pr. so., 28); ਸਭਸੈ (pr. so., 28); ਸਭਨਾਹ (po. ext., 2).

### Hit rate per rule (a form counts as attested if its spelling occurs in any corpus)

| Rule | Cell | Predicted forms | Forms attested | Corpus tokens (all four corpora) |
|---|---|---|---|---|
| V-PR-1S-LONG | pres 1s | ਹੋਵਾ ਹੋਵੀ ਹੋਵਉ | 3/3 | 43 |
| V-PR-1S-SHORT | pres 1s | ਹੋਈ ਹੋਉ | 2/2 | 543 |
| V-PR-2S-LONG | pres 2s | ਹੋਵਹਿ | 1/1 | 74 |
| V-PR-2S-SHORT | pres 2s | ਹੋਹਿ | 1/1 | 99 |
| V-PR-3S-LONG | pres 3s | ਹੋਵੈ | 1/1 | 535 |
| V-PR-3S-LONG-EXT | pres 3s | ਹੋਵਈ | 1/1 | 66 |
| V-PR-3S-SHORT | pres 3s | ਹੋਏ ਹੋਇ | 2/2 | 2600 |
| V-PR-3S-SHORT-EXT | pres 3s | ਹੋਈ | 1/1 | 542 |
| V-PR-1P-LONG | pres 1p | ਹੋਵਹ | 1/1 | 2 |
| V-PR-1P-SHORT | pres 1p | ਹੋਹ | 1/1 | 2 |
| V-PR-2P-LONG | pres 2p | ਹੋਵਹੁ | 1/1 | 15 |
| V-PR-2P-SHORT | pres 2p | ਹੋਹੁ | 1/1 | 159 |
| V-PR-3P-LONG | pres 3p | ਹੋਵਨ੍ਹਿ ਹੋਵਹਿ | 2/2 | 94 |
| V-PR-3P-LONG-EXT | pres 3p | ਹੋਵਨ੍ਹੀ ਹੋਵਹੀ | 2/2 | 3 |
| V-PR-3P-SHORT | pres 3p | ਹੋਨ੍ਹਿ ਹੋਹਿ | 2/2 | 110 |
| V-PR-3P-SHORT-EXT | pres 3p | ਹੋਨ੍ਹੀ ਹੋਹੀ | 2/2 | 5 |
| V-IMP-2P | imper 2p | ਹੋਹੁ ਹੋਵਹੁ | 2/2 | 174 |
| V-IMP-2S | imper 2s | ਹੋਉ ਹੋਇ | 2/2 | 2473 |
| V-FUT-S-1S | fut 1s | ਹੋਸਾ | 1/1 | 1 |
| V-FUT-S-2S | fut 2s | ਹੋਸਹਿ | 0/1 | 0 |
| V-FUT-S-3S | fut 3s | ਹੋਸੀ | 1/1 | 56 |
| V-FUT-S-1P | fut 1p | ਹੋਸਹ | 0/1 | 0 |
| V-FUT-S-2P | fut 2p | ਹੋਸਹੁ | 0/1 | 0 |
| V-FUT-S-3P | fut 3p | ਹੋਸਨ੍ਹਿ ਹੋਸਹਿ | 0/2 | 0 |
| V-FUT-G-1S | fut 1s | ਹੋਵਉਗਾ ਹੋਉਗਾ ਹੋਵਉਗੀ ਹੋਉਗੀ | 0/4 | 0 |
| V-FUT-G-2S | fut 2s | ਹੋਵਹਿਗਾ ਹੋਹਿਗਾ ਹੋਵਹਿਗੀ ਹੋਹਿਗੀ | 0/4 | 0 |
| V-FUT-G-3S | fut 3s | ਹੋਵੈਗਾ ਹੋਇਗਾ ਹੋਵੈਗੀ ਹੋਇਗੀ ਹੋਗੁ ਹੋਗਿ | 5/6 | 38 |
| V-FUT-G-2P | fut 2p | ਹੋਵਹੁਗੇ ਹੋਹੁਗੇ | 0/2 | 0 |
| V-FUT-G-3P | fut 3p | ਹੋਵਹਿਗੇ ਹੋਹਿਗੇ | 1/2 | 11 |
| V-PP-MSD | pp msd | ਹੋਇਆ ਹੂਆ ਭਇਆ | 3/3 | 369 |
| V-PP-INFL | pp mpd/fsd/fpd | ਹੋਏ ਹੋਈ ਹੋਈਆ | 3/3 | 678 |
| V-PTC-T | pres ptc T | ਹੋਤਾ ਹੋਤੁ ਹੋਤੋ ਹੋਤਉ ਹੋਤੀ ਹੋਤੇ | 6/6 | 123 |
| V-PTC-D | pres ptc D | ਹੋਂਦਾ ਹੋਦਾ ਹੋਂਦੀ ਹੋਂਦੇ | 4/4 | 30 |
| V-INF | infinitive | ਹੋਵਣੁ ਹੋਣੁ ਹੋਵਨੁ ਹੋਨੁ ਹੋਵਣ ਹੋਣ ਹੋਵਨ ਹੋਨ ਹੋਵਣਿ ਹੋਣਿ ਹੋਵਨਿ ਹੋਨਿ | 8/12 | 68 |
| V-PP-O | pp msd [-o] | ਹੋਇਓ ਭਇਓ ਹੂਓ | 3/3 | 198 |
| V-PTC-ADV | adverbial pres ptc | ਹੋਤੇ ਹੋਤਿਆ ਹੋਤ ਹੋਦੇ ਹੋਦਿਆ | 4/5 | 785 |
| V-PP-ADV | adverbial pp | ਹੋਏ ਹੋਇਆ ਹੂਏ | 3/3 | 193 |
| V-PP-IRR-INFL | pp (bhaiaa, hooaa) inflected | ਭਏ ਭਈ ਭਈਆ ਹੂਏ ਹੂਈ ਹੂਈਆ | 6/6 | 3163 |
| V-GER | gerundive | ਹੋਵਣਾ ਹੋਣਾ ਹੋਵਨਾ ਹੋਨਾ | 4/4 | 11 |
| N1-SD | sd | ਮਨੁ ਮਨੋ | 2/2 | 2082 |
| N1-SO | so | ਮਨ ਮਨੈ | 2/2 | 3142 |
| N1-SL | sl | ਮਨਿ ਮਨੇ ਮਨੀ | 3/3 | 2013 |
| N1-SV | sv | ਮਨ ਮਨਾ | 2/2 | 3176 |
| N1-SA | sa | ਮਨਹੁ | 1/1 | 97 |
| N1-PD | pd | ਮਨ | 1/1 | 3074 |
| N1-PO | po | ਮਨਾ ਮਨਾਂ | 2/2 | 204 |
| N1-PL | pl | ਮਨੀ ਮਨੀਂ | 2/2 | 92 |
| P2-MSD | msd | ਸਭੁ ਸਭੋ | 2/2 | 1158 |
| P2-FSD | fsd | ਸਭ ਸਭਾ | 2/2 | 3660 |
| P2-SO | so | ਸਭ ਸਭਸੁ | 2/2 | 3443 |
| P2-SL | sl | ਸਭ ਸਭਤੈ | 2/2 | 3440 |
| P2-PD | pd | ਸਭ ਸਭਿ ਸਭੇ | 3/3 | 5155 |
| P2-PO | po | ਸਭ ਸਭਨਾ | 2/2 | 3613 |
| P2-PL | pl | ਸਭ ਸਭਨੀ | 2/2 | 3475 |

### Attested forms no rule in this table predicts (highest counts, hand-read)

| Word | Spelling | Tokens | Reading |
|---|---|---|---|
| ਹੋਇ | ਹੁਇ | 324 | Probably a spelling of ਹੋਇ; SLS tables do not list it. Unconfirmed. |
| ਹੋਇ | ਹੋਆ | 236 | Shackle records it as pp.; SLS §190-191 give ਹੋਇਆ, ਹੂਆ, ਭਇਆ only. |
| ਹੋਇ | ਹੋਤ, ਹੋਤਿ, ਹੋਵਤ | 762, 62, 60 | Adverbial present participle (§231 lists -ta, not -ti) and a long T form SLS says vowel-stems like ਹੋ- usually lack (§220). |
| ਹੋਇ | ਹੋਈਐ, ਹੋਊ, ਹੋਇਗੋ, ਹੋਵੇ, ਹੋਦੈ, ਹੋਵੰਦਾ | 18, 12, 10, 7, 9, 6 | Passive-shaped, -ū, G-future msd -o, long -ve 3s, locative ptc, -vaṁdā: none in the §051-060 tables. |
| ਸਭੁ | ਸਭੈ | 639 | Largest gap. SLS has no ਸਭੈ; Shackle records ਸਭਸੈ as so. Candidate: emphatic or extended form. Open, not decided here. |
| ਸਭੁ | ਸਭੀ | 276 | Probably the extended -ī pattern SLS notes for pronouns (§022). Open. |
| ਸਭੁ | ਸਭਨ | 111 | po. without the long vowel; mostly Dasam spelling. Open. |
| ਮਨੁ | ਮਨਹਿ | 98 | Shackle records it as sl.; §141 gives sl. -i, -e, -ī only. A gap between Shackle's Glossary and SLS. |
| ਮਨੁ | ਮਨੌ | 13 | Not in §141. |

## Findings

1. **The rules reproduce the course paradigm.** SLS §051 p.43 gives ਹੋਇ exactly the six persons
   in the issue's slide (1s ਹੋਵਾ ਹੋਵੀ ਹੋਵਉ, 2s ਹੋਵਹਿ, 3s ਹੋਵੈ, 1p ਹੋਵਹ, 2p ਹੋਵਹੁ, 3p ਹੋਵਨ੍ਹਿ
   ਹੋਵਹਿ), and §060 adds the short set. Every present-tense cell has at least one attested
   spelling in the corpus, including the cells Shackle's glossary does not record (1s, 2s, 1p,
   2p). Weakest: 1p (ਹੋਵਹ 2 tokens SGGS, ਹੋਹ 2 tokens Sarbloh).
2. **Futures mostly unattested, as SLS itself says.** Only the S-future 3s (ਹੋਸੀ 56) and the
   G-future 3s (ਹੋਇਗਾ 10, ਹੋਗੁ 23) are common. Predicted 2s, 1p, 2p and most G-future forms
   do not occur in the corpus. SLS §130-131 warns of exactly this, so unattested here is not a
   rule failure. 21 of 88 predicted ਹੋਇ spellings are unattested, almost all future forms.
3. **Corpus spelling differs from SLS spelling.** ਨ੍ਹਿ is written ਨਿ (ਹੋਵਨਿ, 20 tokens, the
   prediction ਹੋਵਨ੍ਹਿ has 0 exact), and the nasal is often unwritten (ਹੋਵਾ / ਹੋਵਾਂ,
   ਹੋਂਦਾ / ਹੋਦਾ). Matching needs a spelling-variant tier, and the displayed predicted form
   should be the SLS spelling with the corpus spelling shown beside it.
4. **Two rules must be marked "by analogy" (not tabled by SLS).** ਹੋਇ's own 2s imperative, and
   the inflection of the irregular past participles. The second is strongly attested
   (ਭਏ 1,743 and ਭਈ 1,377 tokens, ਹੂਏ 24), so the data supports the analogy, but SLS §191 tables
   the msd only. Per the provenance principle these carry a distinct "analogy" label.
5. **ਸਭੁ is not an ordinary adjective.** SLS declines it as a pronominal adjective (PII, §022,
   §032, §163): it has pd. ਸਭਿ, so. ਸਭਸੁ, po. ਸਭਨਾ, pl. ਸਭਨੀ, which a plain AI adjective
   (§150) does not. A generator that treats it as AI would miss all four, all attested and
   mostly already Shackle-recorded. So a pronominal-adjective class is needed in the rule data,
   and Shackle's pos tag alone will not select it.
6. **Shackle's Glossary and SLS disagree at the margins** (ਮਨਹਿ sl., ਹੋਆ pp.). the ਸਭਸੈ / ਸਭਤੈ reading of SLS §163 is open (see the ਸਭੁ row). These are
   recorded forms, and a recorded form always wins. Surface them as "recorded, no SLS rule".
7. **Noun and adjective cells are all attested** (ਮਨੁ 11/11, ਸਭੁ 10/10), as expected for
   high-frequency words. The pilot cannot test the noun rules against a thin corpus; a
   low-frequency m. I noun and a m. II noun should be the next trial.

## Proposals for the issue's open questions

**Stored or render-time?** Render-time. Rules live in the repo as data with tests (each rule
tested against SLS's own worked paradigms), the generator is a pure function like
`buildFormsTables`, and attestation is one `words` lookup plus one `word_corpus_stats`
lookup per page (about 90 forms for a verb). Reasons: no migration on the shared live DB,
predictions cannot be mistaken for `word_forms` rows, a rule fix takes effect everywhere with
no re-ingest, and `word_forms` stays strictly "what a source recorded". If page latency
suffers, add a cache table later; that is a pure optimisation. A stored table is worth it only
if the project later wants to query across predictions (for example the rule hit-rate report
as a standing health metric), which a nightly script can do without storing per-page results.

**Unknown verb classes.** Class is mechanical from what Shackle already records. Verbs are
headworded in the absolutive (SLS/Glossary p. vi), so: strip -i for the stem; stem ending in
ā, e, ī, o gives vowel-stem rules (§051, §060); -ai stems (ਲੈ, ਪੈ) go to an explicit
exception list (§151); everything else is a consonant-stem (§042). Generate only when
Shackle's pos is a verb. The real unknown is the irregular past participle: SLS lists them
(§191, §200) and that list becomes data; a verb not on it gets the regular -iā participle
marked "regular pattern; irregular pp not excluded". Nouns map by gender and final vowel
(§090 and its "usually" notes), with ਨਾਉ and ਜੀਉ types as small exception classes. A
word whose class cannot be fixed gets no predictions rather than a guess.

**Adjective gender.** For predicted adjective forms the rules assign gender (AI: fs = fp = mp =
mso = ਨਿਰਮਲ; AII: ਕੂੜਾ ਕੂੜੇ ਕੂੜੀ ਕੂੜੀਆ), so predicted cells need no "unmarked means
masculine" convention. Recorded forms keep the current convention and footnote.

## Recommended next step

1. Review this table, especially the two analogy rules, the ਸਭੁ class and the spelling-variant
   matching, and check the four page spots listed at the top against the book.
2. Then step 2: a pure generator module with the rule data and tests against SLS's own worked
   paradigms (ਕਰਿ §042, ਹੋਇ §051/§060, ਪਾਇ §181, ਮਨੁ §141, ਕੂੜਾ §091), plus the attestation script
   run over a larger trial set (a low-frequency verb, a m. II noun, an AII adjective).
3. UI last, once the report over the trial set shows the hit rate per rule.

## Implementation (step 2)

- Rules as data: `lib/predicted-forms/rules.ts` (id, SLS section and page, endings, kind).
- Class from the headword and Shackle's pos and gender: `classify.ts`. Covered: consonant-stem and
  vowel-stem verbs, masculine nouns I-III, adjectives AI and AII, ਸਭੁ. Not covered, so no
  predictions: -ai verbs (§151), feminine nouns, ਨਾਉ and ਜੀਉ types, AIII, other pronouns.
- Generator: `generate.ts`. Matching and counts: `spelling.ts`, `attest.ts`, `fetch.ts`.
- Table: `buildFormsTables` takes the predictions and attestation; `FormsTable.tsx` draws them.
- Tests: `tests/predicted-forms.test.ts` (each rule against SLS's printed examples),
  `tests/predicted-forms-table.test.ts`, `tests/forms-table-render.test.tsx`.
