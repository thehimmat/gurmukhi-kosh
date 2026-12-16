// Cross-check of the predicted-forms rules against Sahib Singh, Gurbani Viakaran (#461).
//
// This is documentation about the rules, never an input to generation: a rule is not changed,
// demoted or hidden because Viakaran differs (conflicts go to the user, show-don't-adjudicate).
// Pages are book pages of the clean scan (PDF page == book page). Viakaran sorts nouns by
// karaka (karta, karam, karan, sampradan, apadan, sambandh, adhikaran, sambodhan) and by the
// ending of the stem, not by SLS's direct/oblique/locative/ablative/vocative, so a verdict is
// about the endings Viakaran prints for the same stem class. The full table is in
// docs/predicted-forms-viakaran-crosscheck.md.

export type Verdict =
  /** every ending the rule family encodes has a Viakaran example, and Viakaran prints nothing else for those cells */
  | "agree"
  /** the encoded endings all have Viakaran examples, and Viakaran prints further endings the rules lack */
  | "agree-with-extras"
  /** Viakaran contradicts the scope or the case assignment of an encoded ending (listed for the user) */
  | "differs"
  /** Viakaran has no table or example for the family's cells */
  | "silent"
  /** the relevant Viakaran pages were not read first-hand in this pass */
  | "not-checked";

export type ViakaranEntry = {
  verdict: Verdict;
  pages: number[];
  note: string;
  /** #469: the extra endings now encoded as Viakaran-sourced rules ("" if none); the rest of `note` is still unencoded. */
  encoded?: string;
};

/** The rule family of a rule id: "N-M1-SD" is N-M1, "V-FUT-G-C3S-M" is V-FUT-G, "P2-MDS" is P2. */
export function familyOf(id: string): string {
  const p = id.split("-");
  if (p[0] === "P2") return "P2";
  if (p[0] === "V" && ["PR", "FUT", "PTC"].includes(p[1])) return p.slice(0, 3).join("-");
  return p.slice(0, 2).join("-");
}

export const VIAKARAN: Record<string, ViakaranEntry> = {
  "N-M1": {
    verdict: "agree-with-extras",
    encoded:
      "singular -ahi in kartā, sambandh, adhikaraṇ and apādān (ਗੁਰਹਿ, ਮਨਹਿ, ਜਲਹਿ, ਪਿਰਹਿ); plural -ah, -an, -ani, -hu (ਭਗਤਹ, ਸੰਤਨ, ਦਾਸਨਿ, ਨੈਨਹੁ, ਭਗਤਹੁ). Still unencoded: plural adhikaraṇ -ahi (ਨੈਨਹਿ) and -āṁ (ਸ਼ਾਹਾਂ).",
    pages: [62, 63],
    note:
      "Every SLS ending has a Viakaran example (sd -u ਕਬੀਰੁ, so bare and -ai ਹੁਕਮੈ, sl -i ਘਰਿ, sv bare/-a ਨਾਨਕ/ਨਾਨਕਾ, sa -hu ਮੁਖਹੁ, pd bare ਗੁਣ, po -a ਸਾਧਾ, pl -i ਨੈਨੀ). Viakaran adds -ahi in every singular case (ਖਸਮਹਿ, ਮਨਹਿ), plural -ah/-hu/-an/-ani (ਭਗਤਹ, ਨੈਨਹੁ, ਸੰਤਨ, ਦਾਸਨਿ), -aan (ਸ਼ਾਹਾਂ). It labels -ai also as locative (ਮਨੈ), where SLS gives -ai only as an oblique.",
  },
  "N-M2": {
    verdict: "agree-with-extras",
    pages: [118, 119],
    note:
      "SLS endings are all exemplified (sd -ā ਕਰਤਾ, so -e ਕਰਤੇ, sl -ai ਧੰਧੈ, sv -e ਪਾਡੇ, sa -iahu ਖੰਨਿਅਹੁ, pd -e ਧੰਧੇ, po -iā ਚਾਟੜਿਆ, pl -ī ਸਉਦੀਂ, pv -iho ਅੰਧਿਹੋ). Viakaran also prints -ahi, -i, -u, -o, -au in the singular and -ian, -iāh in the plural. It labels -ai as karta and karan too (the ergative -ai of a transitive past, p.119).",
  },
  "N-M3": {
    verdict: "differs",
    pages: [126, 127],
    note:
      "Read from the text layer (example rows only). Karta singular is unchanged (agrees with sd). Viakaran gives the plural karta as -e (ਵਾਪਾਰੀਏ), -ī (ਸੰਤੋਖੀਈ) and -aṇi (ਕਵੀਅਣਿ), where SLS has the plural direct unchanged and -īī only as a locative; and a singular sampradan -ai (ਲੋਭੀਐ) that the rules lack. Case assignment differs; no cell is contradicted.",
  },
  "N-M1AU": {
    verdict: "agree-with-extras",
    pages: [111],
    note:
      "SLS endings exemplified: sd -u ਭਉ, so -v ਨਿਆਵ, sl -i ਭਇ/ਜੀਇ, pd -v ਥਾਵ/ਉਪਾਵ, pl -ī ਪਾਈ. Viakaran also prints the nouns of the ਜੀਉ type with -a (ਜੀਅ, ਪ੍ਰਿਅ, ਪੀਅ) and ablative -ahu (ਜੀਅਹੁ), which SLS does not print (ਜੀਉ stays unclassified), and ਭੈ.",
  },
  "N-F4": {
    verdict: "agree",
    pages: [133],
    note: "Locatives in -ai (ਕਾਰੈ, ਜੀਭੈ, ਸਥੈ) agree with sl -i/-ai. The other cells of the Viakaran table for feminine mukta-ant stems were not read.",
  },
  "N-F5": {
    verdict: "agree",
    pages: [135],
    note: "Singular unchanged; plural karta adds -ī (ਅਗਨੀ, ਮਤੀ, ਲਹਰੀ, ਦਾਤੀ), as pd/po/pl -īṁ.",
  },
  "N-F6": {
    verdict: "not-checked",
    pages: [],
    note: "The Viakaran table for feminines in -u was not located and read.",
  },
  "N-F7": {
    verdict: "agree-with-extras",
    pages: [138],
    note:
      "Plural -iā (ਸਖੀਆ, ਕੜਛੀਆ) agrees with pd. Viakaran adds a singular ergative/oblique -ai (ਮੋਹਣੀਐ), an ablative -o (ਗਾਠੜੀਓ) and a karan singular unchanged (ਬਖੀਲੀ).",
  },
  "A-AI": { verdict: "not-checked", pages: [], note: "The Viakaran adjective pages for the mukta-ant type were not read." },
  "A-AII": {
    verdict: "agree",
    pages: [160],
    note: "ਸਾਚਾ / ਸਾਚੇ / ਸਾਚੈ / ਸਾਚਉ and ਸੂਹੈ: sd -ā, mpd and so -e, sl -ai agree. Only the masculine rows were read.",
  },
  "A-AIII": { verdict: "not-checked", pages: [], note: "The Viakaran page for adjectives in -ī was not read." },
  P2: {
    verdict: "agree-with-extras",
    encoded:
      "ਸਭਸੈ as an oblique (Viakaran labels it sampradān and sambandh; SLS has it as a locative), ਸਭਸੁ, ਸਭਿ, ਸਭਨੀ, ਸਭਨਾ, ਸਭਾਹੂੰ, each cited to p.204 beside SLS where SLS predicts the same form.",
    pages: [204],
    note:
      "Page image read. Karta ਸਭੁ / ਸਭਿ, ਸਭਨੀ; sampradan ਸਭਸੁ, ਸਭਸੈ; sambandh ਸਭਸੈ, ਸਭਨਾ. This is first-hand support for the form ਸਭਸੈ, one of the two readings of the sl. at SLS p.105 (the other is ਸਭਤੈ); not resolved here. Viakaran adds apadan plural ਸਭਾਹੂੰ.",
  },
  "V-PR-C": {
    verdict: "agree-with-extras",
    encoded:
      "3s -i, 3p -ah/-ahe/-ni, 2s -si/-ahe, 1p -ahi/-hā, and the passives (3p -iahi, -ianhi/-iani; 3s -ijai). Still unencoded: -hī forms, 3s -e written ਏ, 1s -ū.",
    pages: [216, 232],
    note:
      "Examples for every encoded ending (1s ਕਰਉ/ਜੀਵਾ/ਪੁਕਾਰੀ, 2s ਥੀਵਹਿ, 3s ਲਾਗੈ/ਜੀਵਈ, 1p ਸਰੇਵਹ, 2p ਕਰਹੁ, 3p ਚੁਗਹਿ/ਲਗਾਹੀ). Extras: 3s -i (ਬਸਇ), 3p -ah/-hī/-ahe/-ni (ਪੇਖਹ, ਧਿਆਵਹੇ, ਰਖਨਿ), 2s -si/-ahe/-hī (ਪੜ੍ਹਾਵਸਿ, ਪਾਵਹੇ, ਸੇਵਹੀ), 1p -ahi/-hā (ਵਿਗਾੜਹਿ, ਜਾਣਹਾ), 1s -ū (ਜੀਵਊ).",
  },
  "V-PR-VL": { verdict: "agree-with-extras", pages: [216, 232], note: "Same table as V-PR-C (the long -v- forms ਜੀਵਈ, ਥੀਵਹਿ, ਸੇਵਹੀ, ਸਰੇਵਹ appear in it); same extras.", encoded: "3p -ah/-ahe/-ni, 2s -si/-ahe, 1p -ahi/-hā. Still unencoded: -hī forms." },
  "V-PR-VS": {
    verdict: "agree-with-extras",
    encoded:
      "the passive 3p -iahi and -ianhi/-iani (ਪਾਈਅਹਿ, ਭਵਾਈਅਹਿ, ਪਾਈਅਨ੍ਹਿ).",
    pages: [216],
    note: "Short forms ਲਏਇ and ਬੁਝਏ are in the table; same extras as V-PR-C.",
  },
  "V-IMP": {
    verdict: "agree-with-extras",
    encoded:
      "3s imperative (ਜਲਉ), the passive imperative 3s (ਜਾਲੀਅਉ). Still unencoded: the imperative in other persons, the honorific passive ਲੀਜੀਐ.",
    pages: [263, 264, 265, 266],
    note:
      "Viakaran says the 2s is the bare stem or -u for one group, -i for another, and some verbs have both (ਸੁਨੁ/ਸੁਣਿ, ਕਰੁ/ਕਰਿ, ਦੇਹੁ/ਦੇਹਿ), which is the SLS 'variable' note; a causative is always -i. The 2p -hu was not located. Viakaran also prints the imperative in the 3s (ਜਲਉ, ਜਾਲੀਅਉ) and other persons, which the rules do not encode.",
  },
  "V-FUT-S": {
    verdict: "agree-with-extras",
    encoded:
      "3s and 2s -si, 1s -ihau (ਕਰਿਹਉ), 3s -bo (ਪਾਇਬੋ, ਹੋਇਬੋ, ਕਰਿਬੋ). Still unencoded: 2s -ahe, 1s ਲੈਹਉ, the periphrastic ਕਰਿ ਹੈ.",
    pages: [252, 253, 257, 258, 259, 260],
    note:
      "Examples: 3s -sī ਜਾਸੀ, 2s -sahi ਜਾਸਹਿ, 1s -sā ਹੋਸਾ/ਸੇਵਸਾ, 1p -saha ਕਰਸਹ, 3p -sani ਜਾਸਨਿ, -sahi ਚਾਲਸਹਿ. Not exemplified: 2p -sahu (Viakaran shows ਕਰਹੁ/ਪਾਵਹੁ, the present form, as future). Extras: 3s and 2s -si (ਛੂਟਸਿ, ਉਧਰਸਿ), 2s -ahe (ਪਛੁਤਾਵਹੇ), 1s -hau (ਲੈ ਹਉ, ਕਰਿ ਹਉ) and -ugo (ਗਾਵਉਗੋ).",
  },
  "V-FUT-G": {
    verdict: "differs",
    encoded:
      "-gu and -gi for verbs other than ਹੋਇ (ਲਹਗੁ, ਢਹਗਿ, ਤਾਰਗਿ, ਵਜਗਿ, ਹੋਵਗਿ), -go (ਜਾਇਗੋ), 1s -ugo (ਗਾਵਉਗੋ). SLS's ਹੋਇ-only rule is unchanged; both are shown. Still unencoded: the passive ਫੜੀਅਗੁ.",
    pages: [253, 257],
    note:
      "Viakaran has 3s -gā (ਜਾਇਗਾ), and -gu and fem -gi for verbs other than ਹੋਇ (ਲਹਗੁ, ਢਹਗਿ, ਤਾਰਗਿ, ਹੋਵਗਿ, ਵਜਗਿ, passive ਫੜੀਅਗੁ), where SLS restricts -gu and -gi to ਹੋਇ. It also has -go (ਜਾਇਗੋ). The rules follow SLS; the scope difference is listed for the user.",
  },
  "V-PP": {
    verdict: "silent",
    encoded:
      "-iau on consonant stems (ਪਰਿਅਉ, ਰਹਿਅਉ, ਧਰਿਅਉ, ਕਰਿਯਉ), the irregular ਕੀਅਉ, ਦੀਅਉ, ਪੀਅਉ, and the plurals ਭਇਅ and ਗਇਅ. Still unencoded: the other genders, and -iau on vowel stems.",
    pages: [252],
    note:
      "Viakaran prints the Dasam/Savaiye past in -au/-ai (ਕੀਅਉ, ਦੀਅਉ, ਪੀਅਉ, ਭਇਅ, ਗਇਅ) which the rules do not encode (the largest gap in #462). The regular -iā forms, which are the rule data, were not located in the pages read.",
  },
  "V-PTC-T": {
    verdict: "agree",
    pages: [232, 233],
    note: "-tu with hai (ਕਰਤੁ ਹੈ, ਲੇਤੁ ਹੈ, ਨਚਤੁ ਹੈ); ਜਾਤੇ (mpd -te).",
  },
  "V-PTC-D": { verdict: "agree", pages: [280], note: "ਪਛਾਣਦਾ and ਜਾਣਦਾ are given as -dā forms." },
  "V-INF": {
    verdict: "agree-with-extras",
    pages: [279, 280, 281],
    note: "Viakaran: Punjabi -ṇ/-ṇā; ਲੈਣਿ (-ṇi) is an extra, with the Braj -no, -n and -bo. The SLS -ṇu was not exemplified in the pages read.",
  },
  "V-GER": { verdict: "agree", pages: [279, 280], note: "Viakaran gives Punjabi -ṇ/-ṇā for the infinitive; the Braj -no/-n/-bo are other languages' forms (p.280)." },
  "V-AI": {
    verdict: "agree",
    pages: [216, 260],
    note: "ਲਏਇ (3s of ਲੈ, the SLS ਲੇਇ) and ਲੈ ਹਉ are in the tables. Nothing on ਪੈ beyond ਪਉਸਨਿ (future 3p) was found.",
  },
  // Pronoun tables (#468). Where Viakaran is read, its forms are encoded as separate rules beside SLS.
  "PRN-HAU": { verdict: "differs", pages: [181], note: "Viakaran gives many more forms than SLS and has locative and ablative forms, where SLS says the personal pronouns have no special locative.", encoded: "the p.181 table: kartā and karam, sampradān and sambandh pronoun forms, apādān, adhikaraṇ. Possessive adjectives left out." },
  "PRN-HAM": { verdict: "agree-with-extras", pages: [181], note: "ਹਮ as in SLS; adds ਹਮਹੁ, ਅਸੀ, ਹਮਹਿ, ਅਸਾ.", encoded: "ਹਮਹੁ, ਅਸੀ, ਹਮਹਿ, ਅਸਾ." },
  "PRN-TUN": { verdict: "differs", pages: [187], note: "Many more forms than SLS, including locative ਤੁਝਹਿ, where SLS says there is no special locative.", encoded: "the p.187 table. Possessive adjectives left out." },
  "PRN-TUM": { verdict: "agree-with-extras", pages: [187], note: "ਤੁਮ as in SLS; adds ਤੁਸਾ.", encoded: "ਤੁਸਾ." },
  "PRN-AAP": { verdict: "differs", pages: [209], note: "Viakaran heads the table ਆਪਿ, reads ਆਪਿ and ਆਪੇ as kartā where SLS has a locative, and ਆਪੈ as karaṇ and sampradān.", encoded: "the p.209 table except the sambandh row (possessives) and ਆਪੀਨੈ (subscript mark unclear)." },
  "PRN-IHU": { verdict: "differs", pages: [200], note: "Viakaran puts ਇਨਿ under kartā, SLS under the singular locative (agent).", encoded: "ਇਹੁ, ਇਨਿ, ਏਹਿ, ਇਨ." },
  "PRN-EHU": { verdict: "differs", pages: [200], note: "Same table as ਇਹੁ.", encoded: "ਇਹੁ, ਇਨਿ, ਏਹਿ, ਇਨ." },
  "PRN-OHU": { verdict: "differs", pages: [200], note: "Viakaran puts ਉਨਿ under kartā (SLS: agent locative), and has adhikaraṇ ਵਾਹੂ.", encoded: "ਓਹੁ, ਉਨਿ, ਓਇ, ਓਹਿ, ਉਨ, ਉਇ, ਵਾਹੂ." },
  "PRN-UHU": { verdict: "differs", pages: [200], note: "Same table as ਓਹੁ: Viakaran does not separate the u- and o- spellings.", encoded: "ਓਹੁ, ਉਨਿ, ਓਇ, ਓਹਿ, ਉਨ, ਉਇ, ਵਾਹੂ." },
  "PRN-SO": { verdict: "not-checked", pages: [], note: "The page read for the relative (p.191) tables only the j- forms; a correlative table was not read." },
  "PRN-JO": { verdict: "differs", pages: [191], note: "Viakaran puts ਜਿਨਿ under kartā (SLS: agent locative) and ਜਿਸੁ under karam and sambandh.", encoded: "the p.191 table except ਜਿਨ੍ and ਜਿਨ੍ੀ (subscript mark) and the postposition phrases." },
  "PRN-KAUN": { verdict: "not-checked", pages: [], note: "No interrogative table among the pages read." },
  "PRN-KO": { verdict: "differs", pages: [203], note: "Viakaran counts ਕਿਨੈ, ਕਿਸਹਿ, ਕਛੁ and ਕਿਹੁ as kartā or karam forms and has plurals ਕਿਤੀ, ਕਿਨਹੀ, where SLS says other plurals are not used.", encoded: "the p.203 table; ਕਿਸ ਹੀ (two words) left out." },
  "PRN-IKU": { verdict: "not-checked", pages: [], note: "No table for ਇਕੁ among the pages read." },
  "PRN-EKU": { verdict: "not-checked", pages: [], note: "No table for ਏਕੁ among the pages read." },
  "PRN-HOR": { verdict: "agree-with-extras", pages: [203], note: "ਹੋਰਿ as in SLS; adds apādān ਹੋਰਨਿ.", encoded: "ਹੋਰੁ, ਹੋਰਨਿ, ਹੋਰਿ." },
  "PRN-AVAR": { verdict: "differs", pages: [203], note: "Viakaran gives the plural direct ਅਵਰਾ (karam) where SLS allows -i.", encoded: "ਅਵਰ, ਅਵਰਹਿ, ਅਵਰਾ." },
};
