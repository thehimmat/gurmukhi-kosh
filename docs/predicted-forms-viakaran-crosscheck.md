# Predicted forms against Gurbani Viakaran (#461)

The rules in `lib/predicted-forms/rules.ts` come from Shackle, *An Introduction to the Sacred Language of the Sikhs* (SLS). This note checks them against Sahib Singh, *Gurbani Viakaran*, an independent scholar working from the same text. Pages are book pages of the clean scan (PDF page equals book page). Each family's verdict is also data in `lib/predicted-forms/viakaran.ts`, with a test that every rule family has one.

Nothing here changes a rule. Where Viakaran differs the difference is listed for the user and the rule stays as SLS gives it (conflicts go to the user; unattested is not wrong; recorded forms always win).

## How the comparison works

Viakaran sorts nouns by *karaka* (kartā, karam, karaṇ, sampradān, apādān, sambandh, adhikaraṇ, sambodhan) and by the ending of the stem. SLS uses direct, oblique, locative, ablative, vocative. They do not map one to one: roughly SLS direct is Viakaran's kartā and karam, oblique is sambandh and sampradān, locative is adhikaraṇ and karaṇ, ablative is apādān, vocative is sambodhan. So the test is whether each ending the rules encode shows up in Viakaran's example rows for the same stem class (the examples are quoted Gurbani, so they are first-hand), and what Viakaran prints that the rules lack.

Verdicts:

- **agree**: every encoded ending has a Viakaran example, and Viakaran prints nothing else for those cells.
- **agree-with-extras**: as above, and Viakaran prints further endings the rules do not have.
- **differs**: Viakaran contradicts the scope or the case assignment of an encoded ending.
- **silent**: Viakaran has nothing for the family's cells.
- **not-checked**: the pages were not read first-hand in this pass.

Table cells in the text layer are garbled, so the glyph tables were read from page images where one cell mattered (pp.62-63, 111, 118, 160, 204, 216), and the example rows (clean in the text layer) elsewhere. The old djvu layer was not used.

## Results by family

| Family | Verdict | Viakaran pages | Notes |
|---|---|---|---|
| N-M1 (ਮਨੁ) | agree-with-extras | 62-63 | All eight SLS endings exemplified. Extra: -ahi in every singular case, plural -ah/-hu/-an/-ani, -āṁ. |
| N-M2 (ਮੰਗਤਾ) | agree-with-extras | 118-119 | All nine SLS endings exemplified. Extra: -ahi, -i, -u, -o, -au; plural -ian, -iāh. |
| N-M3 (ਪਾਪੀ) | differs | 126-127 | Plural kartā -e/-ī/-aṇi vs SLS direct unchanged; singular sampradān -ai (ਲੋਭੀਐ). Text layer only. |
| N-M1AU (ਨਾਉ) | agree-with-extras | 111 | Extra: the ਜੀਉ type with -a and ablative -ahu. |
| N-F4 (ਦੇਹ) | agree | 133 | Locatives in -ai only; other cells not read. |
| N-F5 (ਰਾਤਿ) | agree | 135 | |
| N-F6 (ਵਸਤੁ) | not-checked | | |
| N-F7 (ਸਖੀ) | agree-with-extras | 138 | Extra: singular ergative -ai (ਮੋਹਣੀਐ), ablative -o (ਗਾਠੜੀਓ). |
| A-AI | not-checked | | |
| A-AII (ਕੂੜਾ) | agree | 160 | Masculine rows only. |
| A-AIII | not-checked | | |
| P2 (ਸਭੁ) | agree-with-extras | 204 | See the ਸਭਸੈ item below. Extra: apādān plural ਸਭਾਹੂੰ. |
| V-PR-C, V-PR-VL, V-PR-VS | agree-with-extras | 216, 232 | Extra: 3s -i (ਬਸਇ); 3p -ah/-hī/-ahe/-ni; 2s -si/-ahe/-hī; 1p -ahi/-hā; 1s -ū. |
| V-IMP | agree-with-extras | 263-266 | The variable -u/-i is Viakaran's own two groups. 2p not located. Imperative also in the 3s (ਜਲਉ). |
| V-FUT-S | agree-with-extras | 252-253, 257-260 | 2p -sahu not exemplified. Extra: 3s/2s -si, 2s -ahe, 1s -hau and -ugo. |
| V-FUT-G | differs | 253, 257 | See the scope item below. |
| V-PP | silent | 252 | Viakaran prints -au/-ai pasts (ਕੀਅਉ, ਦੀਅਉ) the rules do not encode; the regular -iā rows were not located. |
| V-PTC-T | agree | 232-233 | ਕਰਤੁ ਹੈ, ਲੇਤੁ ਹੈ. |
| V-PTC-D | agree | 280 | ਜਾਣਦਾ, ਪਛਾਣਦਾ. |
| V-INF, V-GER | agree-with-extras / agree | 279-281 | Extra: -ṇi (ਲੈਣਿ). SLS -ṇu not exemplified. |
| V-AI (ਲੈ, ਪੈ) | agree | 216, 260 | ਲਏਇ, ਲੈ ਹਉ. Nothing on ਪੈ found. |

## Differences for the user to decide (none resolved)

1. **G-future -gu and -gi scope (V-FUT-G).** SLS 131 p.84 restricts 3s -gu and feminine -gi to ਹੋਇ. Viakaran pp.253, 257 prints -gu and -gi with other verbs (ਲਹਗੁ, ਢਹਗਿ, ਤਾਰਗਿ, ਹੋਵਗਿ, ਵਜਗਿ, passive ਫੜੀਅਗੁ) and -go (ਜਾਇਗੋ). The rules follow SLS. Open question whether to widen the rule, mark it as Viakaran-attested, or leave it.
2. **ਸਭਸੈ versus ਸਭਤੈ (P2).** The locative singular at SLS p.105 is read two ways (ਸਭਸੈ off the scan, ਸਭਤੈ in the transcription and Shackle's Glossary). Viakaran p.204 prints ਸਭਸੈ (sampradān and sambandh). That is first-hand scholar support for ਸਭਸੈ. Not resolved: both readings stay predicted.
3. **Case label of -ai.** Viakaran labels -ai as kartā (ergative with a transitive past, p.119), karaṇ and adhikaraṇ as well as sambandh; SLS calls it oblique (decl. I) or locative (decl. II). The word page labels follow SLS; a reader comparing with Viakaran will see a different label for the same ending.
4. **N-M3 plural direct.** Viakaran p.127 gives kartā plural -e, -ī and -aṇi for -ī nouns. SLS has the direct plural unchanged and -īī only as a locative. Read from the text layer only.
5. **ਜੀਉ type (N-M1AU).** Viakaran p.111 shows these with -a (ਜੀਅ, ਪ੍ਰਿਅ), not the -v- of ਨਾਉ. That supports keeping ਜੀਉ unclassified and encoding it as its own type, not extending ਨਾਉ.

## Candidate missing rules Viakaran supports (not encoded)

Listed, not added (adding a rule from Viakaran is a separate decision):

- Noun I: -ahi in every singular case; plural -ah, -hu, -an, -ani. This is the pilot's most common unpredicted form (ਮਨਹਿ, 98 tokens).
- Present tense: 3s -i, 3p -ah/-ahe/-ni/-hī, 2s -si/-ahe/-hī, 1p -ahi/-hā.
- Past participle in -au/-ai (ਕੀਅਉ, ਦੀਅਉ, ਭਇਅ), the largest gap in the #462 trial.
- Imperative in the third person (ਜਲਉ, -ਅਉ) and the passive -īai/-ījai/-īau (pp.273-277).
- Future in -ugo, -hau, -bo (pp.260-262), and the periphrastic ਕਰਿ ਹੈ.

## Pages to read at full resolution

The pronoun tables are the main gap on both sides. SLS 160-163 (pp.101-105: ਆਪੁ, ਇਹੁ, ਉਹੁ, relatives, interrogatives) print too small to read the case marks. Viakaran's pronoun tables are at pp.181 (personal), 187, 191, 200, 203, 209 (other pronouns); only p.204 (ਸਭ) was read here. A full-resolution read of both sets is needed before the pronouns can be encoded or checked.

## What was not checked

N-F6, A-AI, A-AIII were not located in Viakaran. N-M3 and N-F7 were read from the text layer's example rows, not the page images. Verb families were checked on the example rows of pp.216-280; the tense-by-person tables on pp.267-272 (imperative 2p and the Avadhi/Braj comparison) were not read.
