# Predicted forms: trial on rarer words (#462)

Companion to [predicted-forms-pilot.md](predicted-forms-pilot.md). The pilot checked three very common words. This trial runs the encoded Shackle SLS rules over a sample of Shackle's own lexemes, weighted to the rare end, and asks which rules hold up and where the corpus shows forms no rule predicts. Nothing here changes a rule. Every outlier is a flag for a person to read, not an auto-fix.

## Method

- Lexemes: every Shackle headword the classifier can place in a class the generator knows. 726 lexemes qualify; 428 more get no predictions (feminine nouns, -ai verbs, AIII adjectives and other pronouns; see #463).
- Sample: per class, the 12 least frequent lexemes plus 14 spread evenly over the rest by frequency (fewer where a class has fewer lexemes). 177 lexemes in all; 113 of them have a corpus frequency under 10. ਸਭੁ is the only pronominal lexeme, so its class has one lexeme.
- Prediction: `generatePredictions` exactly as the word page runs it, 4,657 (form, cell) pairs.
- Attestation: a predicted form counts as attested if its spelling (or a spelling variant) occurs in SGGS, Bhai Gurdas, Dasam or Sarbloh, using the same `fetchAttestation` as the page. As in the pilot this is attestation by spelling, not by grammatical function, so homographs inflate it.
- Recorded but unpredicted: forms Shackle itself records for the lexeme that no rule produced.
- Suffix gaps: corpus words (3 or more tokens) that start with a sampled stem and that neither a rule nor Shackle accounts for, grouped by what follows the stem. This is a search for missing rules, and it also catches unrelated words that share letters.
- Script: `pipeline/predicted-forms/trial.ts` (read-only). Re-run with `npm run trial:predicted-forms -- --out=trial.json`; the logic it uses is unit tested in `tests/predicted-forms-trial.test.ts`.

## How to read the rates

The sample is deliberately rare words. A rarely used lexeme leaves most paradigm cells empty in a corpus of this size, so a low rate mostly measures how little the word is used, not whether the rule is wrong. The useful signals are:

1. A rate that is low for common and rare words alike, which would point at the rule.
2. A rate far below the other rules of the same class, which points at an unusually rare cell.
3. Forms Shackle records that no rule predicts, and frequent corpus forms of the stem that no rule predicts, which point at missing rules.

Unattested does not mean wrong. Shackle says as much for the futures.

## Results by class

| Class | Lexemes | Predicted | Attested | Rate |
|---|---|---|---|---|
| adj-aii | 26 | 338 | 196 | 58% |
| verb-consonant | 26 | 1248 | 296 | 24% |
| verb-vowel | 26 | 1927 | 480 | 25% |
| adj-ai | 26 | 338 | 319 | 94% |
| noun-m2 | 26 | 260 | 86 | 33% |
| noun-m1 | 26 | 338 | 215 | 64% |
| noun-m3 | 20 | 180 | 124 | 69% |
| pron-sabh | 1 | 28 | 28 | 100% |

## Results by rule

Rule ids are the ones on the word page (hover or "Rules used"). The attested count is of distinct predicted forms for that rule across the sample.

| Rule | Predicted | Attested | Rate |
|---|---|---|---|
| A-AI-DFP | 26 | 26 | 100% |
| A-AI-DFS | 26 | 26 | 100% |
| A-AI-DMP | 26 | 26 | 100% |
| A-AI-DMS | 26 | 19 | 73% |
| A-AI-LFP | 26 | 26 | 100% |
| A-AI-LFS | 26 | 26 | 100% |
| A-AI-LMP | 26 | 26 | 100% |
| A-AI-LMS | 52 | 40 | 77% |
| A-AI-OFP | 26 | 26 | 100% |
| A-AI-OFS | 26 | 26 | 100% |
| A-AI-OMP | 26 | 26 | 100% |
| A-AI-OMS | 26 | 26 | 100% |
| A-AII-DFP | 26 | 4 | 15% |
| A-AII-DFS | 26 | 21 | 81% |
| A-AII-DMP | 26 | 21 | 81% |
| A-AII-DMS | 26 | 21 | 81% |
| A-AII-LFP | 26 | 0 | 0% |
| A-AII-LFS | 26 | 21 | 81% |
| A-AII-LMP | 26 | 21 | 81% |
| A-AII-LMS | 52 | 33 | 63% |
| A-AII-OFP | 26 | 4 | 15% |
| A-AII-OFS | 26 | 21 | 81% |
| A-AII-OMP | 26 | 8 | 31% |
| A-AII-OMS | 26 | 21 | 81% |
| N-M1-PD | 26 | 23 | 88% |
| N-M1-PL | 26 | 18 | 69% |
| N-M1-PO | 26 | 18 | 69% |
| N-M1-SA | 26 | 4 | 15% |
| N-M1-SD | 52 | 24 | 46% |
| N-M1-SL | 78 | 52 | 67% |
| N-M1-SO | 52 | 35 | 67% |
| N-M1-SV | 52 | 41 | 79% |
| N-M2-PD | 26 | 15 | 58% |
| N-M2-PL | 26 | 8 | 31% |
| N-M2-PO | 26 | 2 | 8% |
| N-M2-PV | 26 | 0 | 0% |
| N-M2-SA | 26 | 0 | 0% |
| N-M2-SD | 26 | 16 | 62% |
| N-M2-SL | 26 | 13 | 50% |
| N-M2-SO | 26 | 15 | 58% |
| N-M2-SV | 52 | 17 | 33% |
| N-M3-PD | 20 | 20 | 100% |
| N-M3-PL | 20 | 0 | 0% |
| N-M3-PO | 20 | 12 | 60% |
| N-M3-PV | 20 | 0 | 0% |
| N-M3-SD | 20 | 20 | 100% |
| N-M3-SL | 20 | 20 | 100% |
| N-M3-SO | 20 | 20 | 100% |
| N-M3-SV | 40 | 32 | 80% |
| P2-FDP | 2 | 2 | 100% |
| P2-FDPE | 1 | 1 | 100% |
| P2-FDS | 1 | 1 | 100% |
| P2-FDSE | 1 | 1 | 100% |
| P2-FLP | 2 | 2 | 100% |
| P2-FLS | 3 | 3 | 100% |
| P2-FOP | 2 | 2 | 100% |
| P2-FOS | 2 | 2 | 100% |
| P2-MDP | 2 | 2 | 100% |
| P2-MDPE | 1 | 1 | 100% |
| P2-MDS | 1 | 1 | 100% |
| P2-MDSE | 1 | 1 | 100% |
| P2-MLP | 2 | 2 | 100% |
| P2-MLS | 3 | 3 | 100% |
| P2-MOP | 2 | 2 | 100% |
| P2-MOS | 2 | 2 | 100% |
| V-FUT-G-C1S-F | 26 | 0 | 0% |
| V-FUT-G-C1S-M | 26 | 0 | 0% |
| V-FUT-G-C2P-M | 26 | 0 | 0% |
| V-FUT-G-C2S-F | 26 | 0 | 0% |
| V-FUT-G-C2S-M | 26 | 0 | 0% |
| V-FUT-G-C3P-M | 26 | 2 | 8% |
| V-FUT-G-C3S-F | 26 | 1 | 4% |
| V-FUT-G-C3S-M | 26 | 0 | 0% |
| V-FUT-G-VL1S-F | 26 | 1 | 4% |
| V-FUT-G-VL1S-M | 26 | 0 | 0% |
| V-FUT-G-VL2P-M | 26 | 1 | 4% |
| V-FUT-G-VL2S-F | 26 | 0 | 0% |
| V-FUT-G-VL2S-M | 26 | 1 | 4% |
| V-FUT-G-VL3P-M | 26 | 5 | 19% |
| V-FUT-G-VL3S-F | 26 | 1 | 4% |
| V-FUT-G-VL3S-M | 26 | 1 | 4% |
| V-FUT-G-VS1S-F | 26 | 1 | 4% |
| V-FUT-G-VS1S-M | 26 | 0 | 0% |
| V-FUT-G-VS2P-M | 26 | 2 | 8% |
| V-FUT-G-VS2S-F | 26 | 0 | 0% |
| V-FUT-G-VS2S-M | 26 | 1 | 4% |
| V-FUT-G-VS3P-M | 26 | 3 | 12% |
| V-FUT-G-VS3S-F | 26 | 0 | 0% |
| V-FUT-G-VS3S-M | 26 | 1 | 4% |
| V-FUT-S-1P | 52 | 1 | 2% |
| V-FUT-S-1S | 52 | 7 | 13% |
| V-FUT-S-2P | 52 | 1 | 2% |
| V-FUT-S-2S | 52 | 3 | 6% |
| V-FUT-S-3P | 104 | 5 | 5% |
| V-FUT-S-3S | 52 | 10 | 19% |
| V-GER-C | 26 | 9 | 35% |
| V-GER-VL | 26 | 9 | 35% |
| V-GER-VS | 26 | 16 | 62% |
| V-IMP-C-2P | 26 | 11 | 42% |
| V-IMP-C-2S | 52 | 23 | 44% |
| V-IMP-V-2P | 26 | 8 | 31% |
| V-IMP-V-2S | 52 | 26 | 50% |
| V-INF-C | 26 | 5 | 19% |
| V-INF-VL | 26 | 6 | 23% |
| V-INF-VS | 26 | 5 | 19% |
| V-PP-IRR-FPD | 2 | 1 | 50% |
| V-PP-IRR-FSD | 2 | 2 | 100% |
| V-PP-IRR-MPD | 2 | 2 | 100% |
| V-PP-IRR-MSD | 2 | 2 | 100% |
| V-PP-REG-FPD | 50 | 10 | 20% |
| V-PP-REG-FSD | 50 | 35 | 70% |
| V-PP-REG-MPD | 50 | 33 | 66% |
| V-PP-REG-MSD | 50 | 26 | 52% |
| V-PR-C-1P | 26 | 4 | 15% |
| V-PR-C-1S | 78 | 41 | 53% |
| V-PR-C-2P | 26 | 11 | 42% |
| V-PR-C-2S | 26 | 13 | 50% |
| V-PR-C-3P | 52 | 25 | 48% |
| V-PR-C-3P-EXT | 52 | 7 | 13% |
| V-PR-C-3S | 52 | 38 | 73% |
| V-PR-C-3S-EXT | 26 | 11 | 42% |
| V-PR-VL-1P | 26 | 3 | 12% |
| V-PR-VL-1S | 78 | 17 | 22% |
| V-PR-VL-2P | 26 | 8 | 31% |
| V-PR-VL-2S | 26 | 12 | 46% |
| V-PR-VL-3P | 52 | 19 | 37% |
| V-PR-VL-3P-EXT | 52 | 10 | 19% |
| V-PR-VL-3S | 26 | 17 | 65% |
| V-PR-VL-3S-EXT | 26 | 9 | 35% |
| V-PR-VS-1P | 26 | 9 | 35% |
| V-PR-VS-1S | 52 | 29 | 56% |
| V-PR-VS-2P | 26 | 7 | 27% |
| V-PR-VS-2S | 26 | 8 | 31% |
| V-PR-VS-3P | 52 | 15 | 29% |
| V-PR-VS-3P-EXT | 26 | 8 | 31% |
| V-PR-VS-3P-EXT-NHI | 26 | 15 | 58% |
| V-PR-VS-3S | 52 | 37 | 71% |
| V-PR-VS-3S-EXT | 26 | 22 | 85% |
| V-PTC-D-C-FP | 26 | 0 | 0% |
| V-PTC-D-C-FS | 26 | 4 | 15% |
| V-PTC-D-C-MP | 26 | 8 | 31% |
| V-PTC-D-C-MS | 26 | 6 | 23% |
| V-PTC-D-V-FP | 26 | 0 | 0% |
| V-PTC-D-V-FS | 26 | 3 | 12% |
| V-PTC-D-V-MP | 26 | 3 | 12% |
| V-PTC-D-V-MS | 26 | 1 | 4% |
| V-PTC-T-C-FP | 26 | 0 | 0% |
| V-PTC-T-C-FS | 26 | 3 | 12% |
| V-PTC-T-C-MP | 26 | 5 | 19% |
| V-PTC-T-C-MS | 104 | 12 | 12% |
| V-PTC-T-V-FP | 26 | 1 | 4% |
| V-PTC-T-V-FS | 26 | 7 | 27% |
| V-PTC-T-V-MP | 26 | 9 | 35% |
| V-PTC-T-V-MS | 104 | 23 | 22% |
| V-PTC-T-VA-FP | 19 | 0 | 0% |
| V-PTC-T-VA-FS | 19 | 4 | 21% |
| V-PTC-T-VA-MP | 19 | 3 | 16% |
| V-PTC-T-VA-MS | 76 | 12 | 16% |

## What the numbers say

- **Adjective AI (ਨਿਰਮਲੁ) is the strongest class at 94%.** Every feminine and plural cell is 100%, and the masculine singular direct (73%) and locative (77%) are the only soft spots. Both are the cells most often realized with a different ending (see the recorded-but-unpredicted list: ਉਲਟੋ, ਅਨਹਤਾ, ਬੰਕਾ are AI headwords that Shackle records with -o or -ā).
- **Noun declensions track how common the case is.** m. I: direct plural 88%, singular vocative 79%, but the ablative (-ahu) 15%. m. II: singular direct, oblique and locative at 50 to 62%, the ablative (-iahu) 0% and the plural vocative (-ihou) 0%. m. III: singular cases 100% and plural direct 100%, the plural locative (-iii) and plural vocative (-ihou) 0%. SLS itself calls the m. III locative plural "quite rare" (141 p.89). The ablative and plural vocative cells are the ones the corpus almost never uses for any word, so a 0% in a rare-word sample says little.
- **Verbs are low across the board (24 to 25%) and the pattern is the expected one.** The present 3s and 3s extended, the participles and the imperative 2s carry most of the hits. The futures (V-FUT-*) are near 0 to 19% everywhere; the pilot found the same for ਹੋਇ, and SLS itself describes the futures as little used.
- **No rule looked broken.** I looked for a rule that is 0% for every lexeme although the sample contains common words, and for one that predicts a spelling the corpus never writes that way. Neither turned up: every 0% rule is a rare cell (ablative, plural vocative, plural locative, fpd of AII, the future persons), consistent with SLS's own remarks. So no rule or classification was changed in this PR.

## Recorded by Shackle but predicted by no rule

| Class and Shackle label | Count | Examples |
|---|---|---|
| adj-ai (no label) | 25 | ਉਲਟੋ (of ਉਲਟੁ), ਅਨਹਤਾ (of ਅਨਹਤੁ), ਬੰਕਾ (of ਬੰਕੁ), ਵਿਧਣੀਆ (of ਵਿਧਣੁ) |
| adj-aii (no label) | 24 | ਉਦਮਾਦਾ (of ਉਦਮਾਤਾ), ਹਠੀਲਾ (of ਹਠਲਾ), ਛਾਨਾ (of ਛੰਨਾ), ਊਭੌ (of ਊਭਾ) |
| noun-m2 (no label) | 16 | ਕੋਧ੍ਰਾ (of ਕੋਧਰਾ), ਉਲਾਹਨੋ (of ਉਲਾਹਨਾ), ਆਂਡੋ (of ਆੰਡਾ), ਬਗੀਚਾ (of ਬਾਗੀਚਾ) |
| noun-m3 (no label) | 10 | ਦੈਨੀ (of ਦਾਣੀ), ਬਿਗਾਰੀ (of ਬੇਗਾਰੀ), ਅਨਰਾਗਾ (of ਅਨਰਾਗੀ), ਪਿਤਰਾ (of ਪਿਤਰੀ) |
| verb-consonant pp. | 9 | ਪਤੀਨਾ (of ਪਤੀਜਿ), ਪੈਧਾ (of ਪੈਨਿ), ਸੀਤਾ (of ਸੀਵਿ), ਵਣੰਜਿਆ (of ਵਣਜਿ) |
| verb-vowel pres. 3s. | 8 | ਅਖਾਏ (of ਆਖਾਇ), ਡਿਵੈ (of ਡੇ), ਨਹਾਇ (of ਨ੍ਹਾਇ), ਬੁਗੋਯਦ (of ਬੁਗੋਇ) |
| verb-vowel pp. | 7 | ਬਉਰਾਨੰ (of ਬਉਰਾਇ), ਸੁਖਾਨਿਆ (of ਸੁਖਾਇ), ਖਲੋਆ (of ਖਲੋਇ), ਲੁਭਾਨਉ (of ਲੁਭਾਇ) |
| noun-m1 (no label) | 4 | ਕਵਲਾ (of ਕੰਵਲੁ), ਨੇਤ੍ਰਉ (of ਨੇਤ੍ਰੁ), ਪਰਕਾਰੋਵਾ (of ਪਰਕਾਰੁ), ਚਲਤੁ (of ਚਲਿਤੁ) |
| adj-aii ext. | 3 | ਰੰਗੇਤੜਾ (of ਰੰਗੇਤਾ), ਨਾਂਗੜਾ (of ਨਾਂਗਾ), ਜੇਹੜਾ (of ਜੇਹਾ) |
| verb-vowel pass. pres. 3s. | 3 | ਗਾਈਐ (of ਗਾਇ), ਗਾਵੀਐ (of ਗਾਇ), ਪਾਈਐ (of ਪਾਇ) |
| verb-vowel pres. 3p. | 2 | ਕੀਅਹਿ (of ਕੀਇ), ਪਾਇਨਿ (of ਪਾਇ) |
| verb-vowel pp. msd. | 2 | ਥਿਆ (of ਥੀ), ਪਾਇਓ (of ਪਾਇ) |
| verb-vowel pres. ptc. | 2 | ਗਾਇਦਾ (of ਗਾਇ), ਪਾਇਦਾ (of ਪਾਇ) |
| verb-vowel fut. 3s. | 2 | ਪਾਇਸੀ (of ਪਾਇ), ਪਾਵਸੀ (of ਪਾਇ) |
| adj-ai po. | 2 | ਅਨਾਥਹ (of ਅਨਾਥੁ), ਹੋਰਨਿ (of ਹੋਰੁ) |
| noun-m2 ext. | 2 | ਹਾਕਾਰੜਾ (of ਹਾਕਾਰਾ), ਮੇਲਾਵੜਾ (of ਮੇਲਾਵਾ) |
| noun-m1 ext. pd. | 2 | ਸਾਡੜੇ (of ਸਾਡੁ), ਡੋਸੜੇ (of ਡੋਸੁ) |
| adj-aii ext. fsv. | 1 | ਸਲੋਨੜੀਏ (of ਸਲੋਨਾ) |
| adj-aii ext. fpd. | 1 | ਖੜੀਆਹ (of ਖੜਾ) |
| verb-consonant pp. ms. + 2s. suf. | 1 | ਸੜਿਓਹਿ (of ਸੜਿ) |
| verb-consonant pass. pres. 3s. | 1 | ਕਾਂਢੀਐ (of ਕਾਂਢਿ) |
| verb-consonant pres. 3s. | 1 | ਗੁਪਸਿ (of ਗੁਪਿ) |
| verb-consonant pres. ptc. | 1 | ਪਉਂਦਾ (of ਪਵਿ) |
| verb-consonant fut. 3p. | 1 | ਪਉਸਨਿ (of ਪਵਿ) |
| verb-consonant ext. pp. fs. | 1 | ਖੁਭੜੀ (of ਖੁਭਿ) |
| verb-consonant ext. pres. 3p. | 1 | ਮੰਗਾਹੀ (of ਮੰਗਿ) |
| verb-consonant fut. 3s. + 2s. suf. | 1 | ਮੰਗੇਸੀਆ (of ਮੰਗਿ) |
| verb-consonant pres. 3p. ext. | 1 | ਸਾਹਿ (of ਸਹਿ) |
| verb-vowel (no label) | 1 | ਨੀਮਿ (of ਨੀਮੀ) |
| verb-vowel ext. pp. fs. | 1 | ਬਿਹਾਣੀਤਾ (of ਬਿਹਾਇ) |
| verb-vowel pp. fsd. | 1 | ਪਛੁਤਾਣੀਤਾ (of ਪਛੁਤਾਇ) |
| verb-vowel abs. | 1 | ਥੀ (of ਥੀ) |
| verb-vowel pres. pass. 3s. | 1 | ਲੀਜੈ (of ਲੇ) |
| verb-vowel pres. ptc. mso. | 1 | ਗਾਵਤ (of ਗਾਇ) |
| verb-vowel pres. 2s. | 1 | ਪਾਵਸਿਤਾ (of ਪਾਇ) |
| verb-vowel pp. mpd. + 3s. suf. | 1 | ਪਾਇਅਨੁ (of ਪਾਇ) |
| adj-ai ext. | 1 | ਅਧਿਕਾਈ (of ਅਧਿਕੁ) |
| adj-ai emph. | 1 | ਹੋਰੋ (of ਹੋਰੁ) |
| noun-m2 ext. pd. | 1 | ਸਾਨੇਹੜੇ (of ਸਾਨੇਹਾ) |
| noun-m2 ext. sl. | 1 | ਹਿਆਲੀਐ (of ਹਿਆਲਾ) |

Reading these as flags for the person reviewing the rules:

- **Adjectives and nouns recorded under a different class ending.** ਉਲਟੋ, ਅਨਹਤਾ, ਬੰਕਾ, ਵਿਧਣੀਆ (headwords in -u recorded with -o, -ā and -iā endings) and ਉਲਾਹਨੋ, ਆਂਡੋ (headwords in -ā recorded with -o) may be Sant Bhasha or Braj-influenced variants (an inference, not a Shackle statement). The rules cover SLS's standard paradigm only. Candidate extension: variant endings -o for AI and AII direct, if SLS supports it. Needs reading in SLS before encoding.
- **Verb past participles with -n- and -y- (ਪਤੀਨਾ, ਪੈਧਾ, ਸੀਤਾ, ਖਲੋਆ, ਸੁਖਾਨਿਆ, ਬਉਰਾਨੰ).** These are irregular or stem-changing participles Shackle lists individually (verb-consonant pp. 9, verb-vowel pp. 7). They are the same kind of thing as the irregular past participles already in the generator (ਕਰਿ ਕੀਆ, ਦੇ ਦੀਆ), but there are many more of them than SLS prints in its table. Not safely rule-derivable, so they stay recorded-only.
- **Passive -ia (ਗਾਈਐ, ਗਾਵੀਐ, ਪਾਈਐ, ਕਾਂਢੀਐ).** No passive rule is encoded yet.
- **Present participle -ida (ਗਾਇਦਾ, ਪਾਇਦਾ).** Not encoded.
- **Future -isi/-asi (ਪਾਇਸੀ, ਪਾਵਸੀ).** Not encoded; a rule for the -s- future is a candidate for a later pass.
- **Extended and diminutive forms (ਰੰਗੇਤੜਾ, ਨਾਂਗੜਾ, ਹਾਕਾਰੜਾ, ਸਾਡੜੇ, ਸਲੋਨੜੀਏ).** The -ṛā extension is not encoded; the SLS section for it has not been read yet.
- **ਅਨਾਥਹ, ਹੋਰਨਿ (adj-ai po.).** Pronominal-style oblique plurals; the pilot found the same for ਸਭੁ (ਸਭਨ, ਸਭਨਾ).

## Corpus words starting with a stem that no rule predicts

| Class and suffix | Lexemes | Tokens | Example |
|---|---|---|---|
| adj-ai ੀ | 10 | 293 | ਉਲਟੀ |
| verb-consonant ੀਐ | 8 | 365 | ਕੀਜੀਐ |
| adj-ai ੇ | 8 | 285 | ਉਲਟੇ |
| noun-m3 ੁ | 7 | 649 | ਦਾਣੁ |
| noun-m3 ਿ | 7 | 586 | ਪਹਿ |
| verb-consonant ਤ | 7 | 285 | ਗੁਪਤ |
| verb-vowel ਤ | 6 | 302 | ਸਿਰਾਤ |
| noun-m1 ਨ | 6 | 199 | ਨੇਤ੍ਰਨ |
| adj-aii ਿ | 6 | 124 | ਊਭਿ |
| verb-consonant ੋ | 6 | 76 | ਕੀਜੋ |
| verb-vowel ਯੋ | 5 | 839 | ਕੀਯੋ |
| verb-vowel ਰੀ | 5 | 349 | ਡੇਰੀ |
| verb-consonant ਾਇ | 5 | 314 | ਰਜਾਇ |
| verb-consonant ਾਈ | 5 | 202 | ਰਜਾਈ |
| noun-m3 ਾ | 5 | 132 | ਦਾਣਾ |
| verb-consonant ਤਿ | 5 | 55 | ਗੁਪਤਿ |
| verb-vowel ਨ | 4 | 792 | ਕੀਨ |
| verb-vowel ਰ | 4 | 377 | ਬਿਹਾਰ |
| verb-consonant ਨ | 4 | 352 | ਪਵਨ |
| noun-m3 ਨ | 4 | 138 | ਪਿਤਰਨ |
| verb-consonant ੰ | 4 | 73 | ਪਲਾਣੰ |
| adj-ai ਾ | 4 | 52 | ਉਲਟਾ |
| noun-m2 ਿ | 4 | 49 | ਅਬਿ |
| verb-consonant ਿਤ | 3 | 312 | ਪਵਿਤ |
| adj-ai ੋ | 3 | 263 | ਸਗਲੋ |
| verb-vowel ਨੇ | 3 | 180 | ਕੀਨੇ |
| verb-vowel ਰੇ | 3 | 159 | ਡੇਰੇ |
| verb-vowel ਵਤ | 3 | 128 | ਗਵਾਵਤ |
| verb-consonant ਿਯੋ | 3 | 124 | ਭਜਿਯੋ |
| adj-aii ੁ | 3 | 74 | ਖੜੁ |
| verb-vowel ਲ | 3 | 70 | ਰਵਾਲ |
| noun-m1 ਨਾ | 3 | 56 | ਵਰਨਾ |
| verb-consonant ਯੋ | 3 | 55 | ਭਜਯੋ |
| verb-consonant ੰਤ | 3 | 47 | ਤੁਟੰਤ |
| verb-consonant ਿਓ | 3 | 43 | ਭਜਿਓ |
| verb-vowel ਰਾ | 3 | 43 | ਡੇਰਾ |
| verb-vowel ਈਐ | 3 | 35 | ਸੁਣਾਈਐ |
| noun-m1 ਨਿ | 3 | 34 | ਬੀਰਨਿ |
| verb-vowel ਂ | 3 | 28 | ਰਵਾਂ |
| verb-consonant ਾਏ | 3 | 20 | ਜੀਵਾਏ |

The list is noisy (the shorter the stem the more unrelated words share it), so read it by suffix rather than by example. The patterns worth a person's attention, with the SLS section that would settle each:

- **-iyo / -io / -yo past participle of verb stems (ਕੀਯੋ 839 tokens in the vowel class, ਭਜਿਓ, ਭਜਿਯੋ, ਭਜਯੋ).** Likely Dasam and Braj orthography for the past participle (inference). High token counts, no rule. Largest single candidate.
- **-ijiai, -iiai passives (ਕੀਜੀਐ 365 tokens, ਸੁਣਾਈਐ).** Same finding as the recorded list.
- **adj-ai in -i / -e / -a / -o (ਉਲਟੀ, ਉਲਟੇ, ਉਲਟਾ, ਸਗਲੋ).** AI adjectives used with AII-like endings in the corpus. The AI rules print only the AI endings. Flag: the AI class may be too narrow for some lexemes, or those are different words that share the stem.
- **-nā / -ni / -na suffixes after m. I and m. III stems (ਨੇਤ੍ਰਨ, ਬੀਰਨਿ, ਪਿਤਰਨ).** Oblique plural -an and -ani endings are not encoded in the noun classes; the pilot saw the same for ਮਨੁ with ਮਨਹਿ.
- **noun-m3 -u / -a / -i (ਦਾਣੁ, ਦਾਣਾ, ਪਹਿ):** almost certainly unrelated words that share the letters of the stem.

## Update after #463: the classes added since

#463 added classes for -ai verbs (ਲੈ, ਪੈ), masculine nouns in -āu (ਨਾਉ), feminine declensions IV to VII, and AIII adjectives. The same trial script, same method and same sampling (12 rarest plus 14 spread per class, fewer where a class is small) now covers 869 classified lexemes (was 726), 281 sampled and 5,450 predicted pairs. The old classes did not change.

| Class | Lexemes | Predicted | Attested | Rate |
|---|---|---|---|---|
| adj-aiii | 12 | 144 | 144 | 100% |
| noun-f5 | 26 | 156 | 123 | 79% |
| noun-f4 | 26 | 182 | 108 | 59% |
| noun-f6 | 8 | 32 | 28 | 88% |
| noun-f7 | 19 | 171 | 94 | 55% |
| noun-m1-au | 11 | 99 | 82 | 83% |
| verb-ai | 2 | 9 | 8 | 89% |

| Rule | Predicted | Attested | Rate |
|---|---|---|---|
| A-AIII-DFP | 12 | 12 | 100% |
| A-AIII-DFS | 12 | 12 | 100% |
| A-AIII-DMP | 12 | 12 | 100% |
| A-AIII-DMS | 12 | 12 | 100% |
| A-AIII-LFP | 12 | 12 | 100% |
| A-AIII-LFS | 12 | 12 | 100% |
| A-AIII-LMP | 12 | 12 | 100% |
| A-AIII-LMS | 12 | 12 | 100% |
| A-AIII-OFP | 12 | 12 | 100% |
| A-AIII-OFS | 12 | 12 | 100% |
| A-AIII-OMP | 12 | 12 | 100% |
| A-AIII-OMS | 12 | 12 | 100% |
| N-F4-PL | 26 | 13 | 50% |
| N-F4-SA | 26 | 5 | 19% |
| N-F4-SD | 26 | 25 | 96% |
| N-F4-SL | 52 | 30 | 58% |
| N-F4-SO | 26 | 25 | 96% |
| N-F4-SV | 26 | 10 | 38% |
| N-F5-PD | 26 | 19 | 73% |
| N-F5-PL | 26 | 19 | 73% |
| N-F5-PO | 26 | 19 | 73% |
| N-F5-SD | 26 | 22 | 85% |
| N-F5-SL | 26 | 22 | 85% |
| N-F5-SO | 26 | 22 | 85% |
| N-F6-PD | 8 | 6 | 75% |
| N-F6-PO | 8 | 6 | 75% |
| N-F6-SD | 8 | 8 | 100% |
| N-F6-SO | 8 | 8 | 100% |
| N-F7-PD | 19 | 7 | 37% |
| N-F7-PL | 19 | 0 | 0% |
| N-F7-PO | 19 | 7 | 37% |
| N-F7-PV | 19 | 2 | 11% |
| N-F7-SD | 19 | 19 | 100% |
| N-F7-SL | 19 | 19 | 100% |
| N-F7-SO | 19 | 19 | 100% |
| N-F7-SV | 38 | 21 | 55% |
| N-M1AU-PD | 11 | 10 | 91% |
| N-M1AU-PL | 11 | 10 | 91% |
| N-M1AU-SA | 11 | 5 | 45% |
| N-M1AU-SD | 11 | 10 | 91% |
| N-M1AU-SL | 33 | 31 | 94% |
| N-M1AU-SO | 22 | 16 | 73% |
| V-AI-LAI-3P | 3 | 2 | 67% |
| V-AI-LAI-3S | 2 | 2 | 100% |
| V-AI-PAI-3P | 2 | 2 | 100% |
| V-AI-PAI-3S | 2 | 2 | 100% |

Reading it:

- Every new rule predicts forms the corpus uses, apart from the rare cells SLS itself calls rare: feminine VII plural locative (0%), VII plural vocative (11%), IV ablative (19%).
- ਲੈ and ਪੈ are small (two lexemes), so those percentages are a sanity check, not a rate.
- Recorded by Shackle but not predicted, flagged and not encoded: ਪੈ present 3s ਪਾਈ (an extended -ī form not printed in 151), ਲਈਐ and ਲਈਜੈ (passives), ਪਈਆ and ਪੈਯਾ (past participles); ਨਾਉ plural oblique ਨਾਵਾ and ਥਾਵਾ, which Shackle's Glossary records and which would settle the unreadable mark on SLS p.89 (the glossary is not SLS, so it is not encoded under an SLS citation); the extended -ṛī forms of feminines (ਵਾਟੜੀ, ਮਹੇਲੜੀ).
- The AIII class is 100% by construction (every cell is the headword), which only shows the corpus has the headword.

## Decisions

- Sample, not census: 177 of 726 classified lexemes. Rare words first, because the pilot already covered the common ones.
- A low rate on a rare cell is reported, not treated as a defect. The only trigger for a rule fix would have been a clear bug.
- Findings are recorded as flags here and in follow-up issues. They are not encoded, because several (the -o variants, the -iyo participle) turn on SLS passages that need to be read first.
- Turned down: lowering or hiding low-rate predictions on the page. The rule that fills an empty cell is still SLS's; the page already marks them predicted.
- Open: the suffix-gap list is a lead generator, not a measurement. A tighter version would join to occurrence positions to see whether a stem-sharing word is the same lexeme.

## After #469: Viakaran-sourced rules (same 281 lexemes)

The trial was re-run with the Viakaran-sourced rules added (`npm run trial:predicted-forms`, same sample as before).

| | Predicted (form, cell) pairs | Attested | Rate |
|---|---|---|---|
| Before (SLS rules only) | 5,450 | 2,331 | 42.8% |
| After (SLS and Viakaran rules) | 6,678 | 2,507 | 37.5% |
| Of which pairs a Viakaran rule produced | 1,286 | 201 | 15.6% |

The overall rate falls because the Viakaran endings are rare, not because they are wrong: the SLS paradigm cells are unchanged, and the 1,286 new pairs are mostly low-frequency variants (Viakaran noun plurals: 12 of 52 direct and 19 of 78 oblique pairs attested; the -gu/-gi/-go futures: 2 of 104 pairs). Attested forms rise by 176. Per class: noun-m1 64% to 43%, verb-consonant 24% to 20%, verb-vowel 25% to 23%, ਸਭੁ 100% to 94%.

Attested but unpredicted: the noun-m1 suffix gap `-ਨ` (ਨੇਤ੍ਰਨ, 6 forms, 199 tokens) is closed; no other row of the top-40 gap table changed (one row at the cut-off, noun-m2 `-ਿ`, entered). Checked directly against the corpus: ਮਨਹਿ (98 tokens) is now predicted for ਮਨੁ (oblique singular, by N-M1-VK-SO, and in the direct, locative and ablative cells), ਕੀਅਉ (13) for ਕਰਿ, ਦੀਅਉ (9) for ਦੇ, ਭਇਅ (1) for ਹੋਇ, ਸਭਸੈ (28) as a Viakaran oblique beside SLS's locative reading.

A form predicted by a Viakaran rule is a candidate, labelled with its Viakaran page. It is not an SLS claim, and unattested does not mean wrong.

## After #468: pronoun tables

Run over every Glossary lexeme that takes a pronoun table (11), not a sample. Only the pronoun-table predictions are counted.

| Headword | Distinct forms attested | SLS | Viakaran |
|---|---|---|---|
| ਇਹੁ | 11/11 | 7/7 | 4/4 |
| ਏਹੁ | 17/17 | 14/14 | 4/4 |
| ਓਹੁ | 16/17 | 11/12 | 7/7 |
| ਜੋ | 17/17 | 8/8 | 14/14 |
| ਕੋ | 23/24 | 10/11 | 15/15 |
| ਇਕੁ | 10/10 | 10/10 | none |
| ਏਕੁ | 7/7 | 7/7 | none |
| ਆਪੁ | 10/10 | 3/3 | 9/9 |
| ਹੋਰੁ | 3/3 | 1/1 | 3/3 |
| ਅਵਰੁ | 4/4 | 1/1 | 3/3 |
| ਤੁਮ | 2/2 | 1/1 | 1/1 |

By (form, cell) pair: 153 of 155 attested (99%). Read this with care: these are short, very common spellings, many shared with other words, so attestation shows the spelling is in the corpus, not that it fills the cell the table gives it.
