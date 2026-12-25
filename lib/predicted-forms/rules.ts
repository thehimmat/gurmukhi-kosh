// Predicted forms (#460): the declension and conjugation rules of Shackle's
// "An Introduction to the Sacred Language of the Sikhs" (SLS, SOAS 1983), as data.
//
// Every rule carries the SLS section and book page it comes from. A rule is not a
// claim that a given line uses the form: it says which spellings a paradigm cell
// can take (docs/predicted-forms-pilot.md has the review of this table).
//
// Ending notation. Endings are appended to a base (the stem, or the short or long
// stem of a vowel-stem verb). A leading "~" marks a vowel written as a matra after
// a consonant and as an independent letter after a vowel ("~ੀ": ਕਰੀ, ਹੋਈ). Other
// endings are literal (ਕਰਉ: the hiatus vowel is an independent letter). "a|b" gives
// a spelling variant b of ending a, used only to find the form in the corpus.

import { PRONOUN_TABLES } from "./pronouns";

export type Cls =
  | "verb-consonant"
  | "verb-vowel"
  | "noun-m1"
  | "noun-m2"
  | "noun-m3"
  | "noun-m1-au"
  | "noun-f4"
  | "noun-f5"
  | "noun-f6"
  | "noun-f7"
  | "adj-aiii"
  | "verb-ai"
  | "adj-ai"
  | "adj-aii"
  | "pron-sabh" | "pron";

export type Num = "s" | "p";
export type Gender = "m" | "f";
export type CaseRow = "Direct" | "Oblique" | "Locative" | "Ablative" | "Vocative";

export type Cell =
  | { t: "finite"; tense: "Present" | "Future" | "Imperative" | "Present passive" | "Imperative passive"; person: 1 | 2 | 3; num: Num; gender?: "f" }
  | { t: "participle"; row: "Present" | "Past"; gender: Gender; num: Num }
  | { t: "verbform"; row: "Infinitive" | "Gerundive" }
  | { t: "case"; row: CaseRow; gender: Gender | null; num: Num };

/** standard: the paradigm's own form. extended: SLS's extended variant. variable: some verbs
 *  have it, others not. emphatic: emphatic variant. analogy: not tabled by SLS, extended from
 *  a tabled pattern (always shown as such). */
export type RuleKind = "standard" | "extended" | "variable" | "emphatic" | "analogy";
/** Where a rule comes from. "sls": Shackle, cite.section is the SLS section. "viakaran": Sahib Singh,
 *  Gurbani Viakaran (#469), cite.section is "" and cite.page is the book page. A Viakaran rule is never
 *  merged into an SLS rule: where both predict a form the cell lists both. */
export type Source = "sls" | "viakaran";
export type Cite = { section: string; page: number };
export type RuleRef = { id: string; title: string; cite: Cite; kind: RuleKind; source: Source; note?: string };

export type Base = "stem" | "short" | "long" | "any" | "word";
export type Rule = RuleRef & {
  classes: Cls[];
  base: Base;
  cell: Cell;
  endings: string[];
  /** The ending's ਣ may also be spelt ਨ in the corpus (SLS Part I): matching only. */
  nVariant?: boolean;
  /** Only for these headwords (a lexeme-specific form SLS gives). */
  onlyFor?: string[];
  /** Only when the verb stem ends in this. */
  stemEnds?: string;
};

const fin = (tense: "Present" | "Future" | "Imperative" | "Present passive" | "Imperative passive", person: 1 | 2 | 3, num: Num, gender?: "f"): Cell => ({ t: "finite", tense, person, num, ...(gender ? { gender } : {}) });
const pt = (row: "Present" | "Past", gender: Gender, num: Num): Cell => ({ t: "participle", row, gender, num });
const vf = (row: "Infinitive" | "Gerundive"): Cell => ({ t: "verbform", row });
const cs = (row: CaseRow, gender: Gender | null, num: Num): Cell => ({ t: "case", row, gender, num });

const C: Cls[] = ["verb-consonant"];
const V: Cls[] = ["verb-vowel"];
const CV: Cls[] = ["verb-consonant", "verb-vowel"];

type Opt = { kind?: RuleKind; note?: string; nVariant?: boolean; onlyFor?: string[]; stemEnds?: string };
const rules: Rule[] = [];
function add(id: string, title: string, section: string, page: number, classes: Cls[], base: Base, cell: Cell, endings: string[], o: Opt = {}) {
  rules.push({ id, title, cite: { section, page }, kind: o.kind ?? "standard", source: "sls", note: o.note, classes, base, cell, endings, nVariant: o.nVariant, onlyFor: o.onlyFor, stemEnds: o.stemEnds });
}

// ---- Present tense, consonant stems (SLS 042 p.37; extended 052 p.44)
const P = (n: string) => `Present ${n}, consonant stem`;
add("V-PR-C-1S", P("1s"), "042", 37, C, "stem", fin("Present", 1, "s"), ["ਾ", "ੀ", "ਉ"]);
add("V-PR-C-2S", P("2s"), "042", 37, C, "stem", fin("Present", 2, "s"), ["ਹਿ"]);
add("V-PR-C-3S", P("3s"), "042", 37, C, "stem", fin("Present", 3, "s"), ["ੈ", "ੇ"]);
add("V-PR-C-3S-EXT", P("3s, extended"), "052", 44, C, "stem", fin("Present", 3, "s"), ["ਈ"], { kind: "extended" });
add("V-PR-C-1P", P("1p"), "042", 37, C, "stem", fin("Present", 1, "p"), ["ਹ"]);
add("V-PR-C-2P", P("2p"), "042", 37, C, "stem", fin("Present", 2, "p"), ["ਹੁ"]);
add("V-PR-C-3P", P("3p"), "042", 37, C, "stem", fin("Present", 3, "p"), ["ਨ੍ਹਿ", "ਹਿ"]);
add("V-PR-C-3P-EXT", P("3p, extended"), "052", 44, C, "stem", fin("Present", 3, "p"), ["ਨ੍ਹੀ", "ਹੀ"], { kind: "extended" });

// ---- Present tense, vowel stems, long forms with -v- (051 p.43; extended 052 p.44)
const L = (n: string) => `Present ${n}, vowel stem, long form`;
add("V-PR-VL-1S", L("1s"), "051", 43, V, "long", fin("Present", 1, "s"), ["ਾ", "ੀ", "ਉ"]);
add("V-PR-VL-2S", L("2s"), "051", 43, V, "long", fin("Present", 2, "s"), ["ਹਿ"]);
add("V-PR-VL-3S", L("3s"), "051", 43, V, "long", fin("Present", 3, "s"), ["ੈ"]);
add("V-PR-VL-3S-EXT", L("3s, extended"), "052", 44, V, "long", fin("Present", 3, "s"), ["ਈ"], { kind: "extended" });
add("V-PR-VL-1P", L("1p"), "051", 43, V, "long", fin("Present", 1, "p"), ["ਹ"]);
add("V-PR-VL-2P", L("2p"), "051", 43, V, "long", fin("Present", 2, "p"), ["ਹੁ"]);
add("V-PR-VL-3P", L("3p"), "051", 43, V, "long", fin("Present", 3, "p"), ["ਨ੍ਹਿ", "ਹਿ"]);
add("V-PR-VL-3P-EXT", L("3p, extended"), "052", 44, V, "long", fin("Present", 3, "p"), ["ਨ੍ਹੀ", "ਹੀ"], { kind: "extended" });

// ---- Present tense, vowel stems, short forms (060 p.47; extended p.48)
const S = (n: string) => `Present ${n}, vowel stem, short form`;
add("V-PR-VS-1S", S("1s"), "060", 47, V, "short", fin("Present", 1, "s"), ["~ੀ", "ਉ"]);
add("V-PR-VS-2S", S("2s"), "060", 47, V, "short", fin("Present", 2, "s"), ["ਹਿ"]);
add("V-PR-VS-3S", S("3s"), "060", 47, V, "short", fin("Present", 3, "s"), ["~ੇ", "~ਿ"]);
add("V-PR-VS-3S-EXT", S("3s, extended"), "060", 48, V, "short", fin("Present", 3, "s"), ["~ੀ"], { kind: "extended" });
add("V-PR-VS-1P", S("1p"), "060", 47, V, "short", fin("Present", 1, "p"), ["ਹ"]);
add("V-PR-VS-2P", S("2p"), "060", 47, V, "short", fin("Present", 2, "p"), ["ਹੁ"]);
add("V-PR-VS-3P", S("3p"), "060", 47, V, "short", fin("Present", 3, "p"), ["ਨ੍ਹਿ", "ਹਿ"]);
add("V-PR-VS-3P-EXT", S("3p, extended"), "060", 48, V, "short", fin("Present", 3, "p"), ["ਹੀ"], { kind: "extended" });
add("V-PR-VS-3P-EXT-NHI", S("3p, extended, -nhi"), "060", 48, V, "short", fin("Present", 3, "p"), ["ਨ੍ਹੀ"], {
  kind: "analogy",
  note: "p.48 lists only the -ṁhī extended form; -nhī is by analogy with the long forms (052)",
});

// ---- Imperative (112 pp.73-74): the 2nd person only
add("V-IMP-C-2S", "Imperative 2s, consonant stem", "112", 73, C, "stem", fin("Imperative", 2, "s"), ["ੁ", "ਿ"], { kind: "variable", note: "some verbs have -u, some -i, some either" });
add("V-IMP-C-2P", "Imperative 2p, consonant stem", "112", 73, C, "stem", fin("Imperative", 2, "p"), ["ਹੁ"]);
add("V-IMP-V-2S", "Imperative 2s, vowel stem", "112", 74, V, "short", fin("Imperative", 2, "s"), ["~ੁ", "~ਿ"], { kind: "variable", note: "some verbs have -u (ਆਉ), some -i (ਪਾਇ)" });
add("V-IMP-V-2P", "Imperative 2p, vowel stem", "112", 74, V, "long", fin("Imperative", 2, "p"), ["ਹੁ"]);
add("V-IMP-V-2P-HU", "Imperative 2p, short form of ਹੋਇ", "112", 74, V, "short", fin("Imperative", 2, "p"), ["ਹੁ"], { onlyFor: ["ਹੋਇ"], note: "SLS lists ਹੋਇ with ਹੋਹੁ" });
add("V-IMP-V-2P-HI", "Imperative 2p, short form of ਜਾਇ and ਦੇ", "112", 74, V, "short", fin("Imperative", 2, "p"), ["ਹਿ"], { onlyFor: ["ਜਾਇ", "ਦੇ"], note: "SLS lists ਜਾਇ with ਜਾਹਿ and ਦੇ with ਦੇਹਿ" });

// ---- S-future (130 p.83): endings go straight on the stem, no -v- forms
const F = (n: string) => `S-future ${n}`;
add("V-FUT-S-1S", F("1s"), "130", 83, CV, "any", fin("Future", 1, "s"), ["ਸਾ"]);
add("V-FUT-S-2S", F("2s"), "130", 83, CV, "any", fin("Future", 2, "s"), ["ਸਹਿ"]);
add("V-FUT-S-3S", F("3s"), "130", 83, CV, "any", fin("Future", 3, "s"), ["ਸੀ"]);
add("V-FUT-S-1P", F("1p"), "130", 83, CV, "any", fin("Future", 1, "p"), ["ਸਹ"]);
add("V-FUT-S-2P", F("2p"), "130", 83, CV, "any", fin("Future", 2, "p"), ["ਸਹੁ"]);
add("V-FUT-S-3P", F("3p"), "130", 83, CV, "any", fin("Future", 3, "p"), ["ਸਨ੍ਹਿ", "ਸਹਿ"]);

// ---- G-future (131 p.84): the present plus -gā, inflected for gender; no 1p, no f. 2p/3p
const G = (n: string) => `G-future ${n}`;
const gf = (id: string, name: string, cls: Cls[], base: Base, person: 1 | 2 | 3, num: Num, m: string, f: string | null, o: Opt = {}) => {
  add(`V-FUT-G-${id}-M`, G(`${name}, masculine`), "131", 84, cls, base, fin("Future", person, num), [m], o);
  if (f) add(`V-FUT-G-${id}-F`, G(`${name}, feminine`), "131", 84, cls, base, fin("Future", person, num, "f"), [f], o);
};
gf("C1S", "1s", C, "stem", 1, "s", "ਉਗਾ", "ਉਗੀ");
gf("C2S", "2s", C, "stem", 2, "s", "ਹਿਗਾ", "ਹਿਗੀ");
gf("C3S", "3s", C, "stem", 3, "s", "ੈਗਾ", "ੈਗੀ");
gf("C2P", "2p", C, "stem", 2, "p", "ਹੁਗੇ", null);
gf("C3P", "3p", C, "stem", 3, "p", "ਹਿਗੇ", null);
gf("VL1S", "1s, long", V, "long", 1, "s", "ਉਗਾ", "ਉਗੀ");
gf("VL2S", "2s, long", V, "long", 2, "s", "ਹਿਗਾ", "ਹਿਗੀ");
gf("VL3S", "3s, long", V, "long", 3, "s", "ੈਗਾ", "ੈਗੀ");
gf("VL2P", "2p, long", V, "long", 2, "p", "ਹੁਗੇ", null);
gf("VL3P", "3p, long", V, "long", 3, "p", "ਹਿਗੇ", null);
gf("VS1S", "1s, short", V, "short", 1, "s", "ਉਗਾ", "ਉਗੀ");
gf("VS2S", "2s, short", V, "short", 2, "s", "ਹਿਗਾ", "ਹਿਗੀ");
gf("VS3S", "3s, short", V, "short", 3, "s", "ਇਗਾ", "ਇਗੀ");
gf("VS2P", "2p, short", V, "short", 2, "p", "ਹੁਗੇ", null);
gf("VS3P", "3p, short", V, "short", 3, "p", "ਹਿਗੇ", null);
add("V-FUT-G-HOI-3S-M", "G-future 3s, special short form of ਹੋਇ", "131", 84, V, "short", fin("Future", 3, "s"), ["ਗੁ"], { onlyFor: ["ਹੋਇ"] });
add("V-FUT-G-HOI-3S-F", "G-future 3s feminine, special short form of ਹੋਇ", "131", 84, V, "short", fin("Future", 3, "s", "f"), ["ਗਿ"], { onlyFor: ["ਹੋਇ"] });

// ---- Past participle (190 p.121): inflected as AII. The regular msd is -iā; the irregular
// ones are listed in IRREGULAR_PP below and handled in generate.ts.
const PPN = "regular -iā pattern; this verb may have an irregular participle SLS does not list (191, 200)";
add("V-PP-REG-MSD", "Past participle msd, regular", "190", 121, CV, "any", pt("Past", "m", "s"), ["~ਿਆ"], { note: PPN });
add("V-PP-REG-MPD", "Past participle mpd, regular", "190", 121, CV, "any", pt("Past", "m", "p"), ["~ੇ"], { note: PPN });
add("V-PP-REG-FSD", "Past participle fsd, regular", "190", 121, CV, "any", pt("Past", "f", "s"), ["~ੀ"], { note: PPN });
add("V-PP-REG-FPD", "Past participle fpd, regular", "190", 121, CV, "any", pt("Past", "f", "p"), ["~ੀਆ"], { note: PPN });

// ---- Present participle, T-forms (220 pp.139-140), declined as AII
const T = (n: string) => `Present participle T-form, ${n}`;
add("V-PTC-T-C-MS", T("msd"), "220", 139, C, "stem", pt("Present", "m", "s"), ["ਤਾ", "ਤੁ", "ਤੋ", "ਤਉ"]);
add("V-PTC-T-C-MP", T("mpd"), "220", 139, C, "stem", pt("Present", "m", "p"), ["ਤੇ"]);
add("V-PTC-T-C-FS", T("fsd"), "220", 139, C, "stem", pt("Present", "f", "s"), ["ਤੀ"]);
add("V-PTC-T-C-FP", T("fpd"), "220", 139, C, "stem", pt("Present", "f", "p"), ["ਤੀਆ"]);
add("V-PTC-T-V-MS", T("msd, vowel stem"), "220", 139, V, "short", pt("Present", "m", "s"), ["ਤਾ", "ਤੁ", "ਤੋ", "ਤਉ"]);
add("V-PTC-T-V-MP", T("mpd, vowel stem"), "220", 139, V, "short", pt("Present", "m", "p"), ["ਤੇ"]);
add("V-PTC-T-V-FS", T("fsd, vowel stem"), "220", 139, V, "short", pt("Present", "f", "s"), ["ਤੀ"]);
add("V-PTC-T-V-FP", T("fpd, vowel stem"), "220", 139, V, "short", pt("Present", "f", "p"), ["ਤੀਆ"]);
const aaNote = "stems in -ā also have forms with -v-";
add("V-PTC-T-VA-MS", T("msd, ā-stem with -v-"), "220", 139, V, "long", pt("Present", "m", "s"), ["ਤਾ", "ਤੁ", "ਤੋ", "ਤਉ"], { stemEnds: "ਾ", note: aaNote });
add("V-PTC-T-VA-MP", T("mpd, ā-stem with -v-"), "220", 139, V, "long", pt("Present", "m", "p"), ["ਤੇ"], { stemEnds: "ਾ", note: aaNote });
add("V-PTC-T-VA-FS", T("fsd, ā-stem with -v-"), "220", 139, V, "long", pt("Present", "f", "s"), ["ਤੀ"], { stemEnds: "ਾ", note: aaNote });
add("V-PTC-T-VA-FP", T("fpd, ā-stem with -v-"), "220", 139, V, "long", pt("Present", "f", "p"), ["ਤੀਆ"], { stemEnds: "ਾ", note: aaNote });

// ---- Present participle, D-forms (221 p.140); vowel stems nasalise the stem vowel
const D = (n: string) => `Present participle D-form, ${n}`;
add("V-PTC-D-C-MS", D("msd"), "221", 140, C, "stem", pt("Present", "m", "s"), ["ਦਾ"]);
add("V-PTC-D-C-MP", D("mpd"), "221", 140, C, "stem", pt("Present", "m", "p"), ["ਦੇ"]);
add("V-PTC-D-C-FS", D("fsd"), "221", 140, C, "stem", pt("Present", "f", "s"), ["ਦੀ"]);
add("V-PTC-D-C-FP", D("fpd"), "221", 140, C, "stem", pt("Present", "f", "p"), ["ਦੀਆ"]);
add("V-PTC-D-V-MS", D("msd, vowel stem"), "221", 140, V, "short", pt("Present", "m", "s"), ["ਂਦਾ|ਦਾ"]);
add("V-PTC-D-V-MP", D("mpd, vowel stem"), "221", 140, V, "short", pt("Present", "m", "p"), ["ਂਦੇ|ਦੇ"]);
add("V-PTC-D-V-FS", D("fsd, vowel stem"), "221", 140, V, "short", pt("Present", "f", "s"), ["ਂਦੀ|ਦੀ"]);
add("V-PTC-D-V-FP", D("fpd, vowel stem"), "221", 140, V, "short", pt("Present", "f", "p"), ["ਂਦੀਆ|ਦੀਆ"]);

// ---- Infinitive and gerundive (180 pp.115-116): consonant stems -aṇu, vowel stems -vaṇu or -ṇu
add("V-INF-C", "Infinitive, consonant stem", "180", 115, C, "stem", vf("Infinitive"), ["ਣੁ"], { nVariant: true });
add("V-INF-VL", "Infinitive, vowel stem with -v-", "180", 115, V, "long", vf("Infinitive"), ["ਣੁ"], { nVariant: true });
add("V-INF-VS", "Infinitive, vowel stem without -v-", "180", 115, V, "short", vf("Infinitive"), ["ਣੁ"], { nVariant: true });
add("V-GER-C", "Gerundive, consonant stem", "180", 116, C, "stem", vf("Gerundive"), ["ਣਾ"], { nVariant: true });
add("V-GER-VL", "Gerundive, vowel stem with -v-", "180", 116, V, "long", vf("Gerundive"), ["ਣਾ"], { nVariant: true });
add("V-GER-VS", "Gerundive, vowel stem without -v-", "180", 116, V, "short", vf("Gerundive"), ["ਣਾ"], { nVariant: true });

// ---- Nouns, masculine (090 p.62, 110 p.72, 120 p.78, 141 pp.88-89). Feminine nouns are not yet covered.
const N = (n: string, k: string, g = "masculine") => `${n}, ${g} ${k}`;
const noun = (cls: Cls, k: string, rows: [string, CaseRow, Num, string[], string, number, RuleKind?, string?][], g = "masculine") => {
  for (const [id, row, num, endings, section, page, kind, note] of rows)
    add(`N-${id}`, N(`${row} ${num === "s" ? "singular" : "plural"}`, k, g), section, page, [cls], "stem", cs(row, null, num), endings, { kind, note });
};
noun("noun-m1", "declension I (ਮਨੁ)", [
  ["M1-SD", "Direct", "s", ["ੁ", "ੋ"], "141", 88],
  ["M1-SO", "Oblique", "s", ["", "ੈ"], "141", 88],
  ["M1-SL", "Locative", "s", ["ਿ", "ੇ", "ੀ"], "141", 88],
  ["M1-SV", "Vocative", "s", ["", "ਾ"], "110", 72],
  ["M1-SA", "Ablative", "s", ["ਹੁ"], "120", 78],
  ["M1-PD", "Direct", "p", [""], "090", 62],
  ["M1-PO", "Oblique", "p", ["ਾ"], "090", 62],
  ["M1-PL", "Locative", "p", ["ੀ"], "141", 88],
]);
noun("noun-m2", "declension II (ਮੰਗਤਾ)", [
  ["M2-SD", "Direct", "s", ["ਾ"], "141", 89],
  ["M2-SO", "Oblique", "s", ["ੇ"], "141", 89],
  ["M2-SL", "Locative", "s", ["ੈ"], "141", 89],
  ["M2-SV", "Vocative", "s", ["ੇ", "ਿਆ"], "110", 72],
  ["M2-SA", "Ablative", "s", ["ਿਅਹੁ"], "120", 78],
  ["M2-PD", "Direct", "p", ["ੇ"], "090", 62],
  ["M2-PO", "Oblique", "p", ["ਿਆ"], "090", 62],
  ["M2-PL", "Locative", "p", ["ੀ"], "141", 89],
  ["M2-PV", "Vocative", "p", ["ਿਹੋ"], "110", 72],
]);
noun("noun-m3", "declension III (ਪਾਪੀ)", [
  ["M3-SD", "Direct", "s", ["ੀ"], "141", 89],
  ["M3-SO", "Oblique", "s", ["ੀ"], "141", 89],
  ["M3-SL", "Locative", "s", ["ੀ"], "141", 89, "standard", "SLS: no special form for the locative"],
  ["M3-SV", "Vocative", "s", ["ੀ", "ੀਆ"], "110", 72],
  ["M3-PD", "Direct", "p", ["ੀ"], "090", 62],
  ["M3-PO", "Oblique", "p", ["ੀਆ"], "090", 62],
  ["M3-PL", "Locative", "p", ["ੀਈ"], "141", 89, "standard", "SLS: the locative plural is quite rare"],
  ["M3-PV", "Vocative", "p", ["ੀਹੋ"], "110", 72],
]);

// ---- Adjectives (091 pp.63-64, 150 pp.94-95). Before a vocative or ablative noun an adjective
// takes the oblique, so it has no cells of its own there.
const adjRows = (cls: Cls, k: string, rows: [string, CaseRow, Gender, Num, string[], string, number][]) => {
  for (const [id, row, g, num, endings, section, page] of rows)
    add(`A-${id}`, `${row} ${g === "m" ? "masculine" : "feminine"} ${num === "s" ? "singular" : "plural"}, ${k}`, section, page, [cls], "stem", cs(row, g, num), endings);
};
adjRows("adj-ai", "adjective AI (ਨਿਰਮਲੁ)", [
  ["AI-DMS", "Direct", "m", "s", ["ੁ"], "150", 94],
  ["AI-DMP", "Direct", "m", "p", [""], "150", 94],
  ["AI-DFS", "Direct", "f", "s", [""], "150", 94],
  ["AI-DFP", "Direct", "f", "p", [""], "150", 94],
  ["AI-OMS", "Oblique", "m", "s", [""], "150", 94],
  ["AI-OMP", "Oblique", "m", "p", [""], "150", 94],
  ["AI-OFS", "Oblique", "f", "s", [""], "150", 94],
  ["AI-OFP", "Oblique", "f", "p", [""], "150", 94],
  ["AI-LMS", "Locative", "m", "s", ["ਿ", ""], "150", 94],
  ["AI-LMP", "Locative", "m", "p", [""], "150", 94],
  ["AI-LFS", "Locative", "f", "s", [""], "150", 94],
  ["AI-LFP", "Locative", "f", "p", [""], "150", 94],
]);
adjRows("adj-aii", "adjective AII (ਕੂੜਾ)", [
  ["AII-DMS", "Direct", "m", "s", ["ਾ"], "150", 94],
  ["AII-DMP", "Direct", "m", "p", ["ੇ"], "150", 94],
  ["AII-DFS", "Direct", "f", "s", ["ੀ"], "150", 95],
  ["AII-DFP", "Direct", "f", "p", ["ੀਆ"], "150", 95],
  ["AII-OMS", "Oblique", "m", "s", ["ੇ"], "150", 94],
  ["AII-OMP", "Oblique", "m", "p", ["ਿਆ"], "150", 94],
  ["AII-OFS", "Oblique", "f", "s", ["ੀ"], "150", 95],
  ["AII-OFP", "Oblique", "f", "p", ["ੀਆ"], "150", 95],
  ["AII-LMS", "Locative", "m", "s", ["ੈ", "ੇ"], "150", 94],
  ["AII-LMP", "Locative", "m", "p", ["ੀ"], "150", 94],
  ["AII-LFS", "Locative", "f", "s", ["ੀ"], "150", 95],
  ["AII-LFP", "Locative", "f", "p", ["ੀਈ"], "150", 95],
]);

// ---- ਸਭੁ 'all': pronominal adjective, class PII (022 p.27, 032 p.32, 163 p.105). The sl. on p.105
// carries two forms that look alike (settled by the user, #463): ਸਭਸੈ is a variant of the oblique
// singular ਸਭਸੁ (Shackle's Glossary p.38, ਸਭੁ: "so. sabbhasu, -asai"; Viakaran p.204 also lists it as
// oblique), and ਸਭਤੈ is the locative singular, an adverb "everywhere" in the Glossary (AsV 18.1).
const sabh = (id: string, row: CaseRow, g: Gender, num: Num, endings: string[], section: string, page: number, kind: RuleKind = "standard", note?: string) =>
  add(`P2-${id}`, `${row} ${g === "m" ? "masculine" : "feminine"} ${num === "s" ? "singular" : "plural"}, ਸਭੁ`, section, page, ["pron-sabh"], "stem", cs(row, g, num), endings, { kind, note });
const sabhObl = "ਸਭਸੈ is a variant of the oblique singular ਸਭਸੁ, 'to/of everyone' (Shackle's Glossary p.38, ਸਭੁ: so. sabbhasu, -asai)";
const sabhLoc = "ਸਭਤੈ is the locative singular, 'in all, everywhere'; the Glossary p.38 cites AsV 18.1, where it is an adverb 'everywhere'";
for (const g of ["m", "f"] as Gender[]) {
  const G = g.toUpperCase();
  sabh(`${G}DP`, "Direct", g, "p", ["", "ਿ"], "022", 27);
  sabh(`${G}DPE`, "Direct", g, "p", ["ੇ"], "163", 105, "emphatic");
  sabh(`${G}OS`, "Oblique", g, "s", ["", "ਸੁ", "ਸੈ"], "163", 105, "standard", sabhObl);
  sabh(`${G}OP`, "Oblique", g, "p", ["", "ਨਾ"], "163", 105);
  sabh(`${G}LS`, "Locative", g, "s", ["", "ਤੈ"], "163", 105, "standard", sabhLoc);
  sabh(`${G}LP`, "Locative", g, "p", ["", "ਨੀ"], "163", 105);
}
sabh("MDS", "Direct", "m", "s", ["ੁ"], "022", 27);
sabh("MDSE", "Direct", "m", "s", ["ੋ"], "163", 105, "emphatic");
sabh("FDS", "Direct", "f", "s", [""], "032", 32);
sabh("FDSE", "Direct", "f", "s", ["ਾ"], "163", 105, "emphatic");

// ---- #463: classes added after the pilot. Each rule was read off the SLS page image.
// Masculine I in -āu (141 p.89): ਨਾਉ. The plural oblique mark is not legible and the vocative
// does not occur (SLS), so neither is encoded. ਜੀਉ is not printed by SLS and stays unclassified.
noun("noun-m1-au", "declension I in -āu (ਨਾਉ)", [
  ["M1AU-SD", "Direct", "s", ["ਉ"], "141", 89],
  ["M1AU-SO", "Oblique", "s", ["ਵ", "ਵੈ"], "141", 89],
  ["M1AU-SL", "Locative", "s", ["ਇ", "ਏ", "ਈ"], "141", 89],
  ["M1AU-SA", "Ablative", "s", ["ਵਹੁ"], "141", 89],
  ["M1AU-PD", "Direct", "p", ["ਵ"], "141", 89],
  ["M1AU-PL", "Locative", "p", ["ਈਂ|ਈ"], "141", 89],
]);
// Feminine declensions (142 pp.90-91). The raised mark after the plural direct and oblique of IV
// is not legible, so those cells are left out. VIII (abstract nouns in -ā) is indeclinable.
noun("noun-f4", "declension IV (ਦੇਹ)", [
  ["F4-SD", "Direct", "s", [""], "142", 90],
  ["F4-SO", "Oblique", "s", [""], "142", 90],
  ["F4-SL", "Locative", "s", ["ਿ", "ੈ"], "142", 90],
  ["F4-SV", "Vocative", "s", ["ੇ"], "142", 90],
  ["F4-SA", "Ablative", "s", ["ਹੁ"], "142", 90],
  ["F4-PL", "Locative", "p", ["ੀਂ|ੀ"], "142", 90],
], "feminine");
noun("noun-f5", "declension V (ਰਾਤਿ)", [
  ["F5-SD", "Direct", "s", ["ਿ"], "142", 90],
  ["F5-SO", "Oblique", "s", ["ਿ"], "142", 90],
  ["F5-SL", "Locative", "s", ["ਿ"], "142", 90],
  ["F5-PD", "Direct", "p", ["ੀਂ|ੀ"], "142", 90],
  ["F5-PO", "Oblique", "p", ["ੀਂ|ੀ"], "142", 90],
  ["F5-PL", "Locative", "p", ["ੀਂ|ੀ"], "142", 90],
], "feminine");
noun("noun-f6", "declension VI (ਵਸਤੁ)", [
  ["F6-SD", "Direct", "s", ["ੁ"], "142", 90],
  ["F6-SO", "Oblique", "s", ["ੁ"], "142", 90],
  ["F6-PD", "Direct", "p", ["ੂ"], "142", 90],
  ["F6-PO", "Oblique", "p", ["ੂ"], "142", 90],
], "feminine");
const f7Note = "a feminine in -ī may instead follow declension V (plural -īṁ): SLS 142 p.90 heading";
noun("noun-f7", "declension VII (ਸਖੀ)", [
  ["F7-SD", "Direct", "s", ["ੀ"], "142", 91, "standard", f7Note],
  ["F7-SO", "Oblique", "s", ["ੀ"], "142", 91, "standard", f7Note],
  ["F7-SL", "Locative", "s", ["ੀ"], "142", 91, "standard", f7Note],
  ["F7-SV", "Vocative", "s", ["ੀ", "ੀਏ"], "142", 91, "standard", f7Note],
  ["F7-PD", "Direct", "p", ["ੀਆ"], "142", 91, "standard", f7Note],
  ["F7-PO", "Oblique", "p", ["ੀਆ"], "142", 91, "standard", f7Note],
  ["F7-PL", "Locative", "p", ["ੀਈਂ|ੀਈ"], "142", 91, "standard", f7Note],
  ["F7-PV", "Vocative", "p", ["ੀਹੋ"], "142", 91, "standard", f7Note],
], "feminine");

// AIII (150 p.95): adjectives "mostly ending in -ī" are not inflected, so every cell is the headword.
for (const [row, g, num] of (["Direct", "Oblique", "Locative"] as CaseRow[]).flatMap((r) => (["m", "f"] as Gender[]).flatMap((g) => (["s", "p"] as Num[]).map((n) => [r, g, n] as const))))
  add(`A-AIII-${row[0]}${g.toUpperCase()}${num.toUpperCase()}`, `${row} ${g === "m" ? "masculine" : "feminine"} ${num === "s" ? "singular" : "plural"}, adjective AIII (no change)`, "150", 95, ["adj-aiii"], "stem", cs(row, g, num), ["ੀ"]);

// -ai verbs (151 p.95): SLS says there is ਲੈ and "one other", ਪੈ. Only the present 3s and 3p are printed.
const AIV = (id: string, who: string, p: 3, n: Num, endings: string[], only: string) =>
  add(`V-AI-${id}`, `Present ${p}${n}, ${who} (-ai stem)`, "151", 95, ["verb-ai"], "stem", fin("Present", p, n), endings, { onlyFor: [only] });
AIV("LAI-3S", "ਲੈ", 3, "s", ["ਏ", "ੇਇ"], "ਲੈ");
AIV("LAI-3P", "ਲੈ", 3, "p", ["ੈਨ੍ਹਿ", "ਵਹਿ", "ੇਹਿ"], "ਲੈ");
AIV("PAI-3S", "ਪੈ", 3, "s", ["ਾਇ", "ਵੈ"], "ਪੈ");
AIV("PAI-3P", "ਪੈ", 3, "p", ["ਾਹਿ", "ਵਹਿ"], "ਪੈ");

// ---- #469: endings printed by Sahib Singh, Gurbani Viakaran, that the SLS rules above lack. Every
// ending was read off the Viakaran page image. These rules are separate from the SLS ones: they are
// shown as Viakaran-sourced, and where an SLS rule predicts the same form the cell lists both.
function addV(id: string, title: string, page: number, classes: Cls[], base: Base, cell: Cell, endings: string[], o: Opt = {}) {
  rules.push({ id, title, cite: { section: "", page }, kind: o.kind ?? "standard", source: "viakaran", note: o.note, classes, base, cell, endings, nVariant: o.nVariant, onlyFor: o.onlyFor, stemEnds: o.stemEnds });
}
const VKN = "Viakaran tables are by karaka; the cell is the matching direct/oblique/locative/ablative/vocative";

// Declension I (pp.62-63): -ahi in every singular case but the vocative; plural -ah, -hu, -an, -ani.
// kartā and karam are Direct; sampradān and sambandh Oblique; karaṇ and adhikaraṇ Locative.
const vkNoun = (id: string, row: CaseRow, num: Num, endings: string[]) =>
  addV(`N-M1-VK-${id}`, `${row} ${num === "s" ? "singular" : "plural"}, masculine declension I (Viakaran)`, 63, ["noun-m1"], "stem", cs(row, null, num), endings, { note: VKN });
vkNoun("SD", "Direct", "s", ["ਹਿ"]);
vkNoun("SO", "Oblique", "s", ["ਹਿ"]);
vkNoun("SL", "Locative", "s", ["ਹਿ"]);
vkNoun("SA", "Ablative", "s", ["ਹਿ"]);
vkNoun("PD", "Direct", "p", ["ਹ", "ਨ"]);
vkNoun("PO", "Oblique", "p", ["ਹ", "ਨ", "ਨਿ"]);
vkNoun("PL", "Locative", "p", ["ਹ", "ਹੁ"]);
vkNoun("PA", "Ablative", "p", ["ਹੁ"]);
vkNoun("PV", "Vocative", "p", ["ਹੁ"]);

// ਸਭ (p.204). The table does not state a gender, so both are shown. Viakaran lists ਸਭਸੈ under
// sampradān and sambandh (Oblique), which matches SLS and the Glossary p.38.
for (const g of ["m", "f"] as Gender[]) {
  const G = g.toUpperCase();
  const sv = (id: string, row: CaseRow, num: Num, endings: string[]) =>
    addV(`P2-VK-${G}${id}`, `${row} ${g === "m" ? "masculine" : "feminine"} ${num === "s" ? "singular" : "plural"}, ਸਭੁ (Viakaran)`, 204, ["pron-sabh"], "stem", cs(row, g, num), endings, { note: "Viakaran's table does not state a gender; " + VKN });
  sv("OS", "Oblique", "s", ["ਸੁ", "ਸੈ"]);
  sv("PD", "Direct", "p", ["ਿ", "ਨੀ"]);
  sv("OP", "Oblique", "p", ["ਨਾ"]);
  sv("PA", "Ablative", "p", ["ਾਹੂੰ|ਾਹੂ"]);
}

// Present tense (p.216, 232): consonant and long vowel stems.
for (const [tag, cls, base] of [["C", C, "stem"], ["VL", V, "long"]] as [string, Cls[], Base][]) {
  const P = (n: string) => `Present ${n}, ${tag === "C" ? "consonant stem" : "vowel stem, long form"} (Viakaran)`;
  if (tag === "C") addV("V-PR-C-VK-3S", P("3s"), 216, cls, base, fin("Present", 3, "s"), ["ਇ"]);
  addV(`V-PR-${tag}-VK-3P`, P("3p"), 216, cls, base, fin("Present", 3, "p"), ["ਹ", "ਹੇ", "ਨਿ"]);
  addV(`V-PR-${tag}-VK-2S`, P("2s"), 216, cls, base, fin("Present", 2, "s"), ["ਸਿ", "ਹੇ"]);
  addV(`V-PR-${tag}-VK-1P`, P("1p"), 216, cls, base, fin("Present", 1, "p"), ["ਹਿ", "ਹਾ"]);
}

// Future (pp.252-253, 257, 262). The S-future 3s and 2s in -si; 1s -ugo and -hau; 3s -bo.
addV("V-FUT-S-VK-3S", "S-future 3s, -si (Viakaran)", 253, CV, "any", fin("Future", 3, "s"), ["ਸਿ"]);
addV("V-FUT-S-VK-2S", "S-future 2s, -si (Viakaran)", 252, CV, "any", fin("Future", 2, "s"), ["ਸਿ"]);
addV("V-FUT-G-VK-1S-C", "Future 1s, -ugo, consonant stem (Viakaran)", 252, C, "stem", fin("Future", 1, "s"), ["ਉਗੋ"]);
addV("V-FUT-G-VK-1S-VL", "Future 1s, -ugo, vowel stem, long form (Viakaran)", 252, V, "long", fin("Future", 1, "s"), ["ਉਗੋ"]);
addV("V-FUT-S-VK-1S-HAU", "Future 1s, -ihau on the stem (Viakaran)", 252, C, "stem", fin("Future", 1, "s"), ["ਿਹਉ"]);
addV("V-FUT-S-VK-3S-BO-C", "Future 3s, -bo, consonant stem (Viakaran)", 262, C, "stem", fin("Future", 3, "s"), ["ਿਬੋ|ਿਬਾ"], { note: "the form is the absolutive plus -bo" });
addV("V-FUT-S-VK-3S-BO-V", "Future 3s, -bo, vowel stem (Viakaran)", 262, V, "short", fin("Future", 3, "s"), ["ਇਬੋ|ਇਬਾ"], { note: "the form is the absolutive plus -bo" });
// G-future -gu and -gi for verbs other than ਹੋਇ: SLS 131 restricts them to ਹੋਇ (rules above); both are shown.
const gNote = "SLS 131 p.84 gives -gu and -gi for ਹੋਇ only; Viakaran also prints them with other verbs";
addV("V-FUT-G-VK-3S-GU", "G-future 3s masculine, -gu (Viakaran)", 257, C, "stem", fin("Future", 3, "s"), ["ਗੁ"], { note: gNote });
addV("V-FUT-G-VK-3S-GI", "G-future 3s feminine, -gi (Viakaran)", 257, C, "stem", fin("Future", 3, "s", "f"), ["ਗਿ"], { note: gNote });
addV("V-FUT-G-VK-3S-GI-VL", "G-future 3s feminine, -gi, vowel stem, long form (Viakaran)", 257, V, "long", fin("Future", 3, "s", "f"), ["ਗਿ"], { note: gNote });
addV("V-FUT-G-VK-3S-GO", "G-future 3s masculine, -go (Viakaran)", 253, V, "short", fin("Future", 3, "s"), ["ਇਗੋ"], { note: "SLS 131 p.84 gives -gā only" });

// Past participle in -au (p.252): consonant stems; the irregular ਕੀਅਉ ਦੀਅਉ ਪੀਅਉ and plural ਗਇਅ ਭਇਅ are in VIAKARAN_PP.
addV("V-PP-VK-MSD", "Past participle msd, -iau (Viakaran)", 252, C, "any", pt("Past", "m", "s"), ["ਿਅਉ|ਿਯਉ"], { note: "Dasam and Savaiye forms; Viakaran glosses ਕੀਅਉ as ਕੀਤਾ" });

// Imperative 3s (p.275) and the passive (pp.273, 275, 276).
addV("V-IMP-C-VK-3S", "Imperative 3s, consonant stem (Viakaran)", 275, C, "stem", fin("Imperative", 3, "s"), ["ਉ"]);
addV("V-IMP-C-VK-PASS-3S", "Imperative passive 3s, -iau (Viakaran)", 275, C, "stem", fin("Imperative passive", 3, "s"), ["~ੀਅਉ"]);
addV("V-PR-C-VK-PASS-3P", "Present passive 3p, consonant stem (Viakaran)", 273, C, "stem", fin("Present passive", 3, "p"), ["~ੀਅਹਿ|~ਿਅਹਿ", "~ੀਅਨ੍ਹਿ|~ੀਅਨਿ"]);
addV("V-PR-VS-VK-PASS-3P", "Present passive 3p, vowel stem (Viakaran)", 273, V, "short", fin("Present passive", 3, "p"), ["~ੀਅਹਿ|~ਿਅਹਿ", "~ੀਅਨ੍ਹਿ|~ੀਅਨਿ"]);
addV("V-PR-C-VK-PASS-3S", "Present passive 3s, -ijai, consonant stem (Viakaran)", 276, C, "stem", fin("Present passive", 3, "s"), ["~ੀਜੈ"]);

// ---- #468: pronoun tables (lib/predicted-forms/pronouns.ts). One rule per cell; the endings are whole words.
const ROW_CODE = { Direct: "D", Oblique: "O", Locative: "L", Ablative: "A", Vocative: "V" } as const;
for (const t of PRONOUN_TABLES) {
  for (const c of t.cells) {
    const tag = `${c.num.toUpperCase()}${ROW_CODE[c.row]}${c.gender ? c.gender.toUpperCase() : ""}${c.kind === "emphatic" ? "-EMPH" : ""}`;
    const g = c.gender === "m" ? " masculine" : c.gender === "f" ? " feminine" : "";
    rules.push({
      id: `PRN-${t.family}-${t.source === "viakaran" ? "VK-" : ""}${tag}`,
      title: `${c.row}${g} ${c.num === "s" ? "singular" : "plural"}${c.kind === "emphatic" ? ", emphatic" : ""}, ${t.title}${t.source === "viakaran" ? " (Viakaran)" : ""}`,
      cite: { section: t.section, page: t.page }, kind: c.kind ?? "standard", source: t.source, note: t.note,
      classes: ["pron"], base: "word", cell: cs(c.row, c.gender, c.num), endings: c.forms.split(" "), onlyFor: t.heads,
    });
  }
}

export const RULES: readonly Rule[] = rules;

/** Past participles Viakaran prints that SLS does not (p.252), by absolutive. */
export const VIAKARAN_PP: { word: string; gender: Gender; num: Num; forms: string[]; page: number }[] = [
  { word: "ਕਰਿ", gender: "m", num: "s", forms: ["ਕੀਅਉ"], page: 252 },
  { word: "ਦੇ", gender: "m", num: "s", forms: ["ਦੀਅਉ"], page: 252 },
  { word: "ਪੀ", gender: "m", num: "s", forms: ["ਪੀਅਉ"], page: 252 },
  { word: "ਹੋਇ", gender: "m", num: "p", forms: ["ਭਇਅ"], page: 252 },
  { word: "ਜਾਇ", gender: "m", num: "p", forms: ["ਗਇਅ"], page: 252 },
];

/** Irregular past participles with a vowel before the final -ā, and those listed with a final -ā
 *  (SLS 191 pp.121-122), by absolutive. The msd is SLS's; the other genders are by analogy. */
export const IRREGULAR_PP: Record<string, { forms: string[]; cite: Cite }> = {
  "ਕਰਿ": { forms: ["ਕੀਆ"], cite: { section: "191", page: 122 } },
  "ਦੇ": { forms: ["ਦੀਆ"], cite: { section: "191", page: 122 } },
  "ਥੀ": { forms: ["ਥੀਆ"], cite: { section: "191", page: 121 } },
  "ਪੀ": { forms: ["ਪੀਆ"], cite: { section: "191", page: 121 } },
  "ਡੁਬਿ": { forms: ["ਡੁਬਾ"], cite: { section: "191", page: 122 } },
  "ਤੁਟਿ": { forms: ["ਤੁਟਾ"], cite: { section: "191", page: 122 } },
  "ਲਗਿ": { forms: ["ਲਗਾ"], cite: { section: "191", page: 122 } },
  "ਹੋਇ": { forms: ["ਹੂਆ", "ਹੋਇਆ", "ਭਇਆ"], cite: { section: "191", page: 122 } },
};
