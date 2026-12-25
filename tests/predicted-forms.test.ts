import { describe, it, expect } from "vitest";
import { classifyLexeme } from "../lib/predicted-forms/classify";
import { generatePredictions, type PredictedForm } from "../lib/predicted-forms/generate";
import { matchKey, surfaceVariants } from "../lib/predicted-forms/spelling";
import { attestForms } from "../lib/predicted-forms/attest";

// Predicted forms (#460). Every expectation below is a form Shackle's SLS (1983)
// prints for a worked example, with its section and book page; the rules are data
// and must reproduce the book's own paradigms.

// These tests check the SLS paradigm as printed, so they take the SLS-sourced predictions only
// (the Viakaran-sourced rules of #469 are tested in predicted-forms-viakaran-rules.test.ts).
const slsOnly = (ps: PredictedForm[]) => ps.filter((p) => p.rules.some((r) => r.source === "sls"));
const verb = (h: string) => slsOnly(generatePredictions({ headword: h, kind: "verb", genders: [] }));
const noun = (h: string) => slsOnly(generatePredictions({ headword: h, kind: "noun", genders: ["m"] }));
const adj = (h: string) => slsOnly(generatePredictions({ headword: h, kind: "adjective", genders: [] }));

/** The forms predicted for one cell, as a sorted list of spellings. */
const cellForms = (ps: PredictedForm[], pick: (c: PredictedForm["cell"]) => boolean, extra?: (p: PredictedForm) => boolean) =>
  ps.filter((p) => pick(p.cell) && (!extra || extra(p))).map((p) => p.form).sort();
const fin = (tense: string, person: number, num: string, gender?: "f") => (c: PredictedForm["cell"]) =>
  c.t === "finite" && c.tense === tense && c.person === person && c.num === num && c.gender === gender;
const ptc = (row: string, gender: string, num: string) => (c: PredictedForm["cell"]) =>
  c.t === "participle" && c.row === row && c.gender === gender && c.num === num;
const cs = (row: string, num: string, gender: string | null = null) => (c: PredictedForm["cell"]) =>
  c.t === "case" && c.row === row && c.num === num && c.gender === gender;
const sorted = (...a: string[]) => [...a].sort();

describe("lexeme class from the headword (verbs in the absolutive)", () => {
  it("consonant stems end in -i, vowel stems in a long vowel", () => {
    expect(classifyLexeme({ headword: "ਕਰਿ", kind: "verb", genders: [] })).toMatchObject({ cls: "verb-consonant", stem: "ਕਰ" });
    expect(classifyLexeme({ headword: "ਹੋਇ", kind: "verb", genders: [] })).toMatchObject({ cls: "verb-vowel", stem: "ਹੋ" });
    expect(classifyLexeme({ headword: "ਆਇ", kind: "verb", genders: [] })).toMatchObject({ cls: "verb-vowel", stem: "ਆ" });
    expect(classifyLexeme({ headword: "ਪੀ", kind: "verb", genders: [] })).toMatchObject({ cls: "verb-vowel", stem: "ਪੀ" });
    expect(classifyLexeme({ headword: "ਦੇ", kind: "verb", genders: [] })).toMatchObject({ cls: "verb-vowel", stem: "ਦੇ" });
  });
  it("-ai stems (SLS 151) other than ਲੈ and ਪੈ, and unrecognised shapes, get no predictions, with a reason", () => {
    const other = classifyLexeme({ headword: "ਕੈ", kind: "verb", genders: [] });
    expect(other.cls).toBeNull();
    expect(other.reason).toMatch(/151/);
    expect(classifyLexeme({ headword: "ਕਰ", kind: "verb", genders: [] }).cls).toBeNull();
  });
  it("nouns need one stated gender; masculine declension follows the final vowel", () => {
    expect(classifyLexeme({ headword: "ਮਨੁ", kind: "noun", genders: ["m"] }).cls).toBe("noun-m1");
    expect(classifyLexeme({ headword: "ਮੰਗਤਾ", kind: "noun", genders: ["m"] }).cls).toBe("noun-m2");
    expect(classifyLexeme({ headword: "ਪਾਪੀ", kind: "noun", genders: ["m"] }).cls).toBe("noun-m3");
    expect(classifyLexeme({ headword: "ਮਨੁ", kind: "noun", genders: [] }).cls).toBeNull();
    expect(classifyLexeme({ headword: "ਮਨੁ", kind: "noun", genders: ["m", "f"] }).cls).toBeNull();
    expect(classifyLexeme({ headword: "ਪਿਤਾ", kind: "noun", genders: ["m"] }).cls).toBe("noun-m2");
  });
  it("adjectives: AI in -u, AII in -aa; ਸਭੁ is the pronominal adjective whatever Shackle's pos says", () => {
    expect(classifyLexeme({ headword: "ਨਿਰਮਲੁ", kind: "adjective", genders: [] }).cls).toBe("adj-ai");
    expect(classifyLexeme({ headword: "ਕੂੜਾ", kind: "adjective", genders: [] }).cls).toBe("adj-aii");
    expect(classifyLexeme({ headword: "ਸਭੁ", kind: "adjective", genders: [] }).cls).toBe("pron-sabh");
    expect(classifyLexeme({ headword: "ਸਭੁ", kind: "other", genders: [] }).cls).toBe("pron-sabh");
    expect(classifyLexeme({ headword: "ਪਾਪੀ", kind: "adjective", genders: [] }).cls).toBe("adj-aiii");
    expect(classifyLexeme({ headword: "ਅਗਮ", kind: "adjective", genders: [] }).cls).toBeNull();
  });
});

describe("present tense, consonant stem (SLS 042 p.37, 052 p.44, 181 p.116-117)", () => {
  const p = verb("ਕਰਿ");
  it("reproduces the printed paradigm of ਕਰਿ", () => {
    expect(cellForms(p, fin("Present", 1, "s"))).toEqual(sorted("ਕਰਾ", "ਕਰੀ", "ਕਰਉ"));
    expect(cellForms(p, fin("Present", 2, "s"))).toEqual(["ਕਰਹਿ"]);
    expect(cellForms(p, fin("Present", 3, "s"))).toEqual(sorted("ਕਰੈ", "ਕਰੇ", "ਕਰਈ"));
    expect(cellForms(p, fin("Present", 1, "p"))).toEqual(["ਕਰਹ"]);
    expect(cellForms(p, fin("Present", 2, "p"))).toEqual(["ਕਰਹੁ"]);
    expect(cellForms(p, fin("Present", 3, "p"))).toEqual(sorted("ਕਰਨ੍ਹਿ", "ਕਰਹਿ", "ਕਰਨ੍ਹੀ", "ਕਰਹੀ"));
  });
  it("each prediction cites its rule and SLS page", () => {
    const x = p.find((f) => f.form === "ਕਰਨ੍ਹਿ")!;
    expect(x.rules[0].cite).toEqual({ section: "042", page: 37 });
    const ext = p.find((f) => f.form === "ਕਰਈ")!;
    expect(ext.rules[0]).toMatchObject({ kind: "extended", cite: { section: "052", page: 44 } });
  });
});

describe("present tense, vowel stem ਹੋਇ (SLS 051 p.43, 060 p.47-48)", () => {
  const p = verb("ਹੋਇ");
  it("long and short forms together reproduce both printed paradigms", () => {
    expect(cellForms(p, fin("Present", 1, "s"))).toEqual(sorted("ਹੋਵਾ", "ਹੋਵੀ", "ਹੋਵਉ", "ਹੋਈ", "ਹੋਉ"));
    expect(cellForms(p, fin("Present", 2, "s"))).toEqual(sorted("ਹੋਵਹਿ", "ਹੋਹਿ"));
    expect(cellForms(p, fin("Present", 3, "s"))).toEqual(sorted("ਹੋਵੈ", "ਹੋਵਈ", "ਹੋਏ", "ਹੋਇ", "ਹੋਈ"));
    expect(cellForms(p, fin("Present", 1, "p"))).toEqual(sorted("ਹੋਵਹ", "ਹੋਹ"));
    expect(cellForms(p, fin("Present", 2, "p"))).toEqual(sorted("ਹੋਵਹੁ", "ਹੋਹੁ"));
    expect(cellForms(p, fin("Present", 3, "p"))).toEqual(sorted("ਹੋਵਨ੍ਹਿ", "ਹੋਵਹਿ", "ਹੋਵਨ੍ਹੀ", "ਹੋਵਹੀ", "ਹੋਨ੍ਹਿ", "ਹੋਹਿ", "ਹੋਹੀ", "ਹੋਨ੍ਹੀ"));
  });
  it("the short 3p extended ਹੋਨ੍ਹੀ is by analogy: p.48 lists only ਹੋਹੀ", () => {
    expect(p.find((f) => f.form === "ਹੋਨ੍ਹੀ")!.rules[0].kind).toBe("analogy");
    expect(p.find((f) => f.form === "ਹੋਹੀ")!.rules.some((r) => r.kind === "analogy")).toBe(false);
  });
  it("a spelling that fills two cells carries a rule for each cell", () => {
    const hoi = p.filter((f) => f.form === "ਹੋਇ").map((f) => f.cell);
    expect(hoi.length).toBeGreaterThan(1);
  });
  it("ਆਇ and ਪਾਇ build the same way", () => {
    const aai = verb("ਆਇ");
    expect(cellForms(aai, fin("Present", 3, "s"))).toContain("ਆਵੈ");
    expect(cellForms(aai, fin("Present", 3, "s"))).toContain("ਆਇ");
    expect(cellForms(verb("ਪਾਇ"), fin("Present", 1, "s"))).toEqual(sorted("ਪਾਵਾ", "ਪਾਵੀ", "ਪਾਵਉ", "ਪਾਈ", "ਪਾਉ"));
  });
});

describe("future and imperative (SLS 130-131 pp.83-84, 112 pp.73-74)", () => {
  it("S-future of ਕਰਿ", () => {
    const p = verb("ਕਰਿ");
    expect(cellForms(p, fin("Future", 1, "s"), (f) => f.rules[0].id.startsWith("V-FUT-S"))).toEqual(["ਕਰਸਾ"]);
    expect(cellForms(p, fin("Future", 2, "s"), (f) => f.rules[0].id.startsWith("V-FUT-S"))).toEqual(["ਕਰਸਹਿ"]);
    expect(cellForms(p, fin("Future", 3, "s"), (f) => f.rules[0].id.startsWith("V-FUT-S"))).toEqual(["ਕਰਸੀ"]);
    expect(cellForms(p, fin("Future", 1, "p"))).toEqual(["ਕਰਸਹ"]);
    expect(cellForms(p, fin("Future", 2, "p"), (f) => f.rules[0].id.startsWith("V-FUT-S"))).toEqual(["ਕਰਸਹੁ"]);
    expect(cellForms(p, fin("Future", 3, "p"), (f) => f.rules[0].id.startsWith("V-FUT-S"))).toEqual(sorted("ਕਰਸਨ੍ਹਿ", "ਕਰਸਹਿ"));
  });
  it("G-future of ਕਰਿ, with gender; 1p and f. 2p/3p are not made", () => {
    const p = verb("ਕਰਿ");
    expect(cellForms(p, fin("Future", 1, "s"), (f) => f.rules[0].id.startsWith("V-FUT-G"))).toEqual(["ਕਰਉਗਾ"]);
    expect(cellForms(p, fin("Future", 1, "s", "f"))).toEqual(["ਕਰਉਗੀ"]);
    expect(cellForms(p, fin("Future", 2, "s", "f"))).toEqual(["ਕਰਹਿਗੀ"]);
    expect(cellForms(p, fin("Future", 3, "s", "f"))).toEqual(["ਕਰੈਗੀ"]);
    expect(cellForms(p, fin("Future", 2, "p"), (f) => f.rules[0].id.startsWith("V-FUT-G"))).toEqual(["ਕਰਹੁਗੇ"]);
    expect(cellForms(p, fin("Future", 3, "p"), (f) => f.rules[0].id.startsWith("V-FUT-G"))).toEqual(["ਕਰਹਿਗੇ"]);
    expect(p.some((f) => f.cell.t === "finite" && f.cell.tense === "Future" && f.cell.num === "p" && f.cell.gender === "f")).toBe(false);
  });
  it("ਹੋਇ: ਹੋਸੀ = ਹੋਵੈਗਾ = ਹੋਇਗਾ = ਹੋਗੁ (p.84), and ਹੋਗਿ for the feminine", () => {
    const p = verb("ਹੋਇ");
    const m3 = cellForms(p, fin("Future", 3, "s"));
    for (const f of ["ਹੋਸੀ", "ਹੋਵੈਗਾ", "ਹੋਇਗਾ", "ਹੋਗੁ"]) expect(m3).toContain(f);
    expect(cellForms(p, fin("Future", 3, "s", "f"))).toContain("ਹੋਗਿ");
    expect(cellForms(verb("ਕਰਿ"), fin("Future", 3, "s", "f"))).not.toContain("ਕਰਗਿ");
    expect(cellForms(verb("ਆਇ"), fin("Future", 3, "s"))).not.toContain("ਆਗੁ");
  });
  it("imperative: 2s -u or -i, 2p -ahu (ਜਾਣਹੁ), vowel stems ਆਉ / ਪਾਇ and ਆਵਹੁ (p.73-74)", () => {
    expect(cellForms(verb("ਜਾਣਿ"), fin("Imperative", 2, "s"))).toEqual(sorted("ਜਾਣੁ", "ਜਾਣਿ"));
    expect(cellForms(verb("ਜਾਣਿ"), fin("Imperative", 2, "p"))).toEqual(["ਜਾਣਹੁ"]);
    expect(cellForms(verb("ਆਇ"), fin("Imperative", 2, "s"))).toEqual(sorted("ਆਉ", "ਆਇ"));
    expect(cellForms(verb("ਆਇ"), fin("Imperative", 2, "p"))).toContain("ਆਵਹੁ");
    expect(cellForms(verb("ਹੋਇ"), fin("Imperative", 2, "p"))).toContain("ਹੋਹੁ");
  });
});

describe("participles and verbal nouns (SLS 190 p.121, 191 p.122, 220-221 pp.139-140, 180 pp.115-116)", () => {
  it("regular past participle: ਚਲਿਆ ਚਲੇ ਚਲੀ ਚਲੀਆ; ਆਇਆ ਆਏ ਆਈ ਆਈਆ", () => {
    const c = verb("ਚਲਿ");
    expect(cellForms(c, ptc("Past", "m", "s"))).toEqual(["ਚਲਿਆ"]);
    expect(cellForms(c, ptc("Past", "m", "p"))).toEqual(["ਚਲੇ"]);
    expect(cellForms(c, ptc("Past", "f", "s"))).toEqual(["ਚਲੀ"]);
    expect(cellForms(c, ptc("Past", "f", "p"))).toEqual(["ਚਲੀਆ"]);
    const a = verb("ਆਇ");
    expect(cellForms(a, ptc("Past", "m", "s"))).toEqual(["ਆਇਆ"]);
    expect(cellForms(a, ptc("Past", "m", "p"))).toEqual(["ਆਏ"]);
    expect(cellForms(a, ptc("Past", "f", "s"))).toEqual(["ਆਈ"]);
    expect(cellForms(a, ptc("Past", "f", "p"))).toEqual(["ਆਈਆ"]);
  });
  it("irregular msd from the SLS list; the other genders by analogy, labelled", () => {
    expect(cellForms(verb("ਕਰਿ"), ptc("Past", "m", "s"))).toEqual(["ਕੀਆ"]);
    expect(cellForms(verb("ਪੀ"), ptc("Past", "m", "s"))).toEqual(["ਪੀਆ"]);
    expect(cellForms(verb("ਡੁਬਿ"), ptc("Past", "m", "s"))).toEqual(["ਡੁਬਾ"]);
    expect(cellForms(verb("ਹੋਇ"), ptc("Past", "m", "s"))).toEqual(sorted("ਹੂਆ", "ਹੋਇਆ", "ਭਇਆ"));
    const h = verb("ਹੋਇ");
    expect(cellForms(h, ptc("Past", "m", "p"))).toEqual(sorted("ਹੂਏ", "ਹੋਏ", "ਭਏ"));
    expect(cellForms(h, ptc("Past", "f", "s"))).toEqual(sorted("ਹੂਈ", "ਹੋਈ", "ਭਈ"));
    expect(cellForms(h, ptc("Past", "f", "p"))).toEqual(sorted("ਹੂਈਆ", "ਹੋਈਆ", "ਭਈਆ"));
    expect(h.find((f) => f.form === "ਭਏ")!.rules[0].kind).toBe("analogy");
    expect(cellForms(verb("ਡੁਬਿ"), ptc("Past", "m", "p"))).toEqual(["ਡੁਬੇ"]);
  });
  it("a verb off the irregular list gets the regular participle, flagged", () => {
    expect(verb("ਚਲਿ").find((f) => f.form === "ਚਲਿਆ")!.rules[0].note).toMatch(/irregular/);
  });
  it("present participle T and D", () => {
    const c = verb("ਚਲਿ");
    expect(cellForms(c, ptc("Present", "m", "s"), (f) => f.rules[0].id.includes("PTC-T"))).toEqual(sorted("ਚਲਤਾ", "ਚਲਤੁ", "ਚਲਤੋ", "ਚਲਤਉ"));
    expect(cellForms(c, ptc("Present", "m", "s"), (f) => f.rules[0].id.includes("PTC-D"))).toEqual(["ਚਲਦਾ"]);
    expect(cellForms(c, ptc("Present", "f", "s"), (f) => f.rules[0].id.includes("PTC-T"))).toEqual(["ਚਲਤੀ"]);
    expect(cellForms(verb("ਜਾਇ"), ptc("Present", "m", "s"), (f) => f.rules[0].id.includes("PTC-T"))).toEqual(
      sorted("ਜਾਵਤਾ", "ਜਾਵਤੁ", "ਜਾਵਤੋ", "ਜਾਵਤਉ", "ਜਾਤਾ", "ਜਾਤੁ", "ਜਾਤੋ", "ਜਾਤਉ"),
    );
    expect(cellForms(verb("ਹੋਇ"), ptc("Present", "m", "s"), (f) => f.rules[0].id.includes("PTC-T")).includes("ਹੋਵਤਾ")).toBe(false);
    expect(cellForms(verb("ਜਾਇ"), ptc("Present", "m", "s"), (f) => f.rules[0].id.includes("PTC-D"))).toEqual(["ਜਾਂਦਾ"]);
    expect(cellForms(verb("ਦੇ"), ptc("Present", "m", "s"), (f) => f.rules[0].id.includes("PTC-D"))).toEqual(["ਦੇਂਦਾ"]);
  });
  it("infinitive and gerundive keep ਣ; the ਨ spelling is only a matching variant", () => {
    const k = verb("ਕਰਿ");
    const inf = k.find((f) => f.cell.t === "verbform" && f.cell.row === "Infinitive")!;
    expect(inf.form).toBe("ਕਰਣੁ");
    expect(inf.variants).toContain("ਕਰਨੁ");
    expect(k.find((f) => f.cell.t === "verbform" && f.cell.row === "Gerundive")!.form).toBe("ਕਰਣਾ");
    const h = verb("ਹੋਇ").filter((f) => f.cell.t === "verbform" && f.cell.row === "Infinitive").map((f) => f.form);
    expect(h.sort()).toEqual(sorted("ਹੋਵਣੁ", "ਹੋਣੁ"));
  });
});

describe("noun declensions (SLS 090 p.62, 110 p.72, 120 p.78, 141 p.88-89)", () => {
  it("m. I ਮਨੁ", () => {
    const p = noun("ਮਨੁ");
    expect(cellForms(p, cs("Oblique", "s"))).toEqual(sorted("ਮਨ", "ਮਨੈ"));
    expect(cellForms(p, cs("Locative", "s"))).toEqual(sorted("ਮਨਿ", "ਮਨੇ", "ਮਨੀ"));
    expect(cellForms(p, cs("Vocative", "s"))).toEqual(sorted("ਮਨ", "ਮਨਾ"));
    expect(cellForms(p, cs("Ablative", "s"))).toEqual(["ਮਨਹੁ"]);
    expect(cellForms(p, cs("Direct", "p"))).toEqual(["ਮਨ"]);
    expect(cellForms(p, cs("Oblique", "p"))).toEqual(["ਮਨਾ"]);
    expect(cellForms(p, cs("Locative", "p"))).toEqual(["ਮਨੀ"]);
  });
  it("m. I has no predicted plural vocative or ablative: SLS says they hardly occur", () => {
    const p = noun("ਮਨੁ");
    expect(cellForms(p, cs("Vocative", "p"))).toEqual([]);
    expect(cellForms(p, cs("Ablative", "p"))).toEqual([]);
  });
  it("m. II ਮੰਗਤਾ and m. III ਪਾਪੀ", () => {
    const m2 = noun("ਮੰਗਤਾ");
    expect(cellForms(m2, cs("Oblique", "s"))).toEqual(["ਮੰਗਤੇ"]);
    expect(cellForms(m2, cs("Locative", "s"))).toEqual(["ਮੰਗਤੈ"]);
    expect(cellForms(m2, cs("Vocative", "s"))).toEqual(sorted("ਮੰਗਤੇ", "ਮੰਗਤਿਆ"));
    expect(cellForms(m2, cs("Ablative", "s"))).toEqual(["ਮੰਗਤਿਅਹੁ"]);
    expect(cellForms(m2, cs("Oblique", "p"))).toEqual(["ਮੰਗਤਿਆ"]);
    expect(cellForms(m2, cs("Locative", "p"))).toEqual(["ਮੰਗਤੀ"]);
    expect(cellForms(m2, cs("Vocative", "p"))).toEqual(["ਮੰਗਤਿਹੋ"]);
    const m3 = noun("ਪਾਪੀ");
    expect(cellForms(m3, cs("Oblique", "p"))).toEqual(["ਪਾਪੀਆ"]);
    expect(cellForms(m3, cs("Locative", "p"))).toEqual(["ਪਾਪੀਈ"]);
    expect(cellForms(m3, cs("Vocative", "s"))).toEqual(sorted("ਪਾਪੀ", "ਪਾਪੀਆ"));
    expect(cellForms(m3, cs("Vocative", "p"))).toEqual(["ਪਾਪੀਹੋ"]);
    expect(cellForms(m3, cs("Ablative", "s"))).toEqual([]);
  });
});

describe("adjectives (SLS 091 pp.63-64, 150 pp.94-95) and ਸਭੁ (022 p.27, 032, 163 p.105)", () => {
  it("AI ਨਿਰਮਲੁ: only the masculine singular has distinct forms", () => {
    const p = adj("ਨਿਰਮਲੁ");
    expect(cellForms(p, cs("Direct", "s", "m"))).toEqual(["ਨਿਰਮਲੁ"]);
    expect(cellForms(p, cs("Direct", "p", "m"))).toEqual(["ਨਿਰਮਲ"]);
    expect(cellForms(p, cs("Direct", "s", "f"))).toEqual(["ਨਿਰਮਲ"]);
    expect(cellForms(p, cs("Oblique", "s", "m"))).toEqual(["ਨਿਰਮਲ"]);
    expect(cellForms(p, cs("Locative", "s", "m"))).toEqual(sorted("ਨਿਰਮਲਿ", "ਨਿਰਮਲ"));
    expect(cellForms(p, cs("Locative", "p", "f"))).toEqual(["ਨਿਰਮਲ"]);
  });
  it("AII ਕੂੜਾ: full set, masculine like m. II, feminine like f. VII", () => {
    const p = adj("ਕੂੜਾ");
    expect(cellForms(p, cs("Direct", "s", "m"))).toEqual(["ਕੂੜਾ"]);
    expect(cellForms(p, cs("Direct", "p", "m"))).toEqual(["ਕੂੜੇ"]);
    expect(cellForms(p, cs("Oblique", "p", "m"))).toEqual(["ਕੂੜਿਆ"]);
    expect(cellForms(p, cs("Locative", "s", "m"))).toEqual(sorted("ਕੂੜੈ", "ਕੂੜੇ"));
    expect(cellForms(p, cs("Direct", "s", "f"))).toEqual(["ਕੂੜੀ"]);
    expect(cellForms(p, cs("Direct", "p", "f"))).toEqual(["ਕੂੜੀਆ"]);
    expect(cellForms(p, cs("Locative", "p", "f"))).toEqual(["ਕੂੜੀਈ"]);
    expect(cellForms(p, cs("Vocative", "s", "m"))).toEqual([]);
  });
  it("ਸਭੁ takes the pronominal declension, not AI", () => {
    const p = adj("ਸਭੁ");
    expect(cellForms(p, cs("Direct", "s", "m"))).toEqual(sorted("ਸਭੁ", "ਸਭੋ"));
    expect(cellForms(p, cs("Direct", "s", "f"))).toEqual(sorted("ਸਭ", "ਸਭਾ"));
    expect(cellForms(p, cs("Direct", "p", "m"))).toEqual(sorted("ਸਭ", "ਸਭਿ", "ਸਭੇ"));
    // ਸਭਸੈ is a variant of the oblique ਸਭਸੁ and ਸਭਤੈ is the locative (Glossary p.38; #463).
    expect(cellForms(p, cs("Oblique", "s", "m"))).toEqual(sorted("ਸਭ", "ਸਭਸੁ", "ਸਭਸੈ"));
    expect(cellForms(p, cs("Locative", "s", "m"))).toEqual(sorted("ਸਭ", "ਸਭਤੈ"));
    expect(p.find((f) => f.form === "ਸਭਸੈ")!.rules[0].note).toMatch(/Glossary p\.38/);
    expect(p.find((f) => f.form === "ਸਭਤੈ")!.rules[0].note).toMatch(/Glossary p\.38.*everywhere/);
    expect(cellForms(p, cs("Oblique", "p", "m"))).toEqual(sorted("ਸਭ", "ਸਭਨਾ"));
    expect(cellForms(p, cs("Locative", "p", "m"))).toEqual(sorted("ਸਭ", "ਸਭਨੀ"));
  });
});

describe("spelling variants and corpus matching", () => {
  it("matchKey ignores nasal signs and ਨ੍ਹ, but keeps ਣ/ਨ and ਮੰਨ/ਮਨ apart", () => {
    expect(matchKey("ਹੋਵਨ੍ਹਿ")).toBe(matchKey("ਹੋਵਨਿ"));
    expect(matchKey("ਹੋਵਾ")).toBe(matchKey("ਹੋਵਾਂ"));
    expect(matchKey("ਹੋਹਿ")).toBe(matchKey("ਹੋਹਿੰ"));
    expect(matchKey("ਹੋਦਾ")).toBe(matchKey("ਹੋਂਦਾ"));
    expect(matchKey("ਮਨ")).not.toBe(matchKey("ਮਣ"));
    expect(matchKey("ਮਨ")).not.toBe(matchKey("ਮੰਨ"));
    expect(matchKey("ਹੋਵਣੁ")).not.toBe(matchKey("ਹੋਵਨੁ"));
  });
  it("surfaceVariants lists the spellings to look up", () => {
    const v = surfaceVariants("ਹੋਵਨ੍ਹਿ", []);
    expect(v).toContain("ਹੋਵਨ੍ਹਿ");
    expect(v).toContain("ਹੋਵਨਿ");
    expect(surfaceVariants("ਹੋਵਾ", [])).toContain("ਹੋਵਾਂ");
    expect(surfaceVariants("ਹੋਹਿ", [])).toContain("ਹੋਹਿੰ");
    expect(surfaceVariants("ਕਰਣੁ", ["ਕਰਨੁ"])).toContain("ਕਰਨੁ");
  });
  it("attestForms counts per corpus over every matching corpus spelling", () => {
    const forms = [{ form: "ਹੋਵਨ੍ਹਿ", variants: [] as string[] }, { form: "ਹੋਵਹ", variants: [] as string[] }];
    const words = [{ id: 1, gurmukhi: "ਹੋਵਨਿ" }, { id: 2, gurmukhi: "ਹੋਵਹ" }, { id: 3, gurmukhi: "ਹੋਵਣ" }];
    const stats = [
      { word_id: 1, source_fk: 1, frequency: 6 },
      { word_id: 1, source_fk: 2, frequency: 13 },
      { word_id: 3, source_fk: 1, frequency: 9 },
    ];
    const a = attestForms(forms, words, stats);
    expect(a.get("ਹੋਵਨ੍ਹਿ")).toEqual({ total: 19, bySource: { 1: 6, 2: 13 }, spellings: ["ਹੋਵਨਿ"] });
    expect(a.get("ਹੋਵਹ")).toEqual({ total: 0, bySource: {}, spellings: [] });
  });
});
