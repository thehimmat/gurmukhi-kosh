import { describe, it, expect } from "vitest";
import { classifyLexeme } from "../lib/predicted-forms/classify";
import { generatePredictions, type PredictedForm } from "../lib/predicted-forms/generate";

// Classes added in #463. Each expectation is a form SLS prints (section and book page in the
// comment), read off the page image.

const gen = (headword: string, kind: "verb" | "noun" | "adjective", genders: ("m" | "f")[] = []) =>
  generatePredictions({ headword, kind, genders });
const finite = (ps: PredictedForm[], person: number, num: string) =>
  ps.filter((p) => p.cell.t === "finite" && p.cell.tense === "Present" && p.cell.person === person && p.cell.num === num).map((p) => p.form).sort();
const row = (ps: PredictedForm[], r: string, num: string) =>
  ps.filter((p) => p.cell.t === "case" && p.cell.row === r && p.cell.num === num).map((p) => p.form).sort();
const sorted = (...a: string[]) => [...a].sort();

describe("-ai verbs (151 p.95): only ਲੈ and ਪੈ", () => {
  it("classifies exactly those two; other -ai headwords stay unclassified", () => {
    expect(classifyLexeme({ headword: "ਲੈ", kind: "verb", genders: [] })).toMatchObject({ cls: "verb-ai", stem: "ਲ" });
    expect(classifyLexeme({ headword: "ਪੈ", kind: "verb", genders: [] })).toMatchObject({ cls: "verb-ai", stem: "ਪ" });
    expect(classifyLexeme({ headword: "ਕੈ", kind: "verb", genders: [] }).cls).toBeNull();
  });
  it("ਲੈ: 3s ਲਏ = ਲੇਇ; 3p ਲੈਨ੍ਹਿ = ਲਵਹਿ = ਲੇਹਿ", () => {
    const p = gen("ਲੈ", "verb");
    expect(finite(p, 3, "s")).toEqual(sorted("ਲਏ", "ਲੇਇ"));
    expect(finite(p, 3, "p")).toEqual(sorted("ਲੈਨ੍ਹਿ", "ਲਵਹਿ", "ਲੇਹਿ"));
  });
  it("ਪੈ: 3s ਪਾਇ = ਪਵੈ; 3p ਪਾਹਿ = ਪਵਹਿ", () => {
    const p = gen("ਪੈ", "verb");
    expect(finite(p, 3, "s")).toEqual(sorted("ਪਾਇ", "ਪਵੈ"));
    expect(finite(p, 3, "p")).toEqual(sorted("ਪਾਹਿ", "ਪਵਹਿ"));
  });
  it("every form cites 151 p.95", () => {
    for (const p of gen("ਲੈ", "verb")) expect(p.rules.every((r) => r.cite.section === "151" && r.cite.page === 95)).toBe(true);
  });
});

describe("m. I nouns in -āu (141 p.89): ਨਾਉ", () => {
  it("classifies masculine -āu headwords; ਜੀਉ (not printed by SLS) stays unclassified", () => {
    expect(classifyLexeme({ headword: "ਨਾਉ", kind: "noun", genders: ["m"] })).toMatchObject({ cls: "noun-m1-au", stem: "ਨਾ" });
    expect(classifyLexeme({ headword: "ਜੀਉ", kind: "noun", genders: ["m"] }).cls).toBeNull();
  });
  it("sd ਨਾਉ; so ਨਾਵ = ਨਾਵੈ; sl ਨਾਇ = ਨਾਏ = ਨਾਈ; sa ਨਾਵਹੁ; pd ਨਾਵ; pl ਨਾਈਂ", () => {
    const p = gen("ਨਾਉ", "noun", ["m"]);
    expect(row(p, "Direct", "s")).toEqual(["ਨਾਉ"]);
    expect(row(p, "Oblique", "s")).toEqual(sorted("ਨਾਵ", "ਨਾਵੈ"));
    expect(row(p, "Locative", "s")).toEqual(sorted("ਨਾਇ", "ਨਾਏ", "ਨਾਈ"));
    expect(row(p, "Ablative", "s")).toEqual(["ਨਾਵਹੁ"]);
    expect(row(p, "Direct", "p")).toEqual(["ਨਾਵ"]);
    expect(row(p, "Locative", "p")).toEqual(["ਨਾਈਂ"]);
  });
  it("the plural oblique and vocative are not predicted (po. mark unreadable; vocative does not occur)", () => {
    const p = gen("ਨਾਉ", "noun", ["m"]);
    expect(row(p, "Oblique", "p")).toEqual([]);
    expect(row(p, "Vocative", "s")).toEqual([]);
  });
});

describe("feminine declensions IV-VII (142 pp.90-91)", () => {
  it("class follows the headword ending; VIII (-ā) is indeclinable and gets none", () => {
    expect(classifyLexeme({ headword: "ਦੇਹ", kind: "noun", genders: ["f"] })).toMatchObject({ cls: "noun-f4", stem: "ਦੇਹ" });
    expect(classifyLexeme({ headword: "ਰਾਤਿ", kind: "noun", genders: ["f"] })).toMatchObject({ cls: "noun-f5", stem: "ਰਾਤ" });
    expect(classifyLexeme({ headword: "ਵਸਤੁ", kind: "noun", genders: ["f"] })).toMatchObject({ cls: "noun-f6", stem: "ਵਸਤ" });
    expect(classifyLexeme({ headword: "ਸਖੀ", kind: "noun", genders: ["f"] })).toMatchObject({ cls: "noun-f7", stem: "ਸਖ" });
    const viii = classifyLexeme({ headword: "ਸੋਭਾ", kind: "noun", genders: ["f"] });
    expect(viii.cls).toBeNull();
    expect(viii.reason).toMatch(/VIII/);
  });
  it("IV ਦੇਹ: sd, so ਦੇਹ; sl ਦੇਹਿ = ਦੇਹੈ; sv ਦੇਹੇ; sa ਦੇਹਹੁ; pl ਦੇਹੀਂ", () => {
    const p = gen("ਦੇਹ", "noun", ["f"]);
    expect(row(p, "Direct", "s")).toEqual(["ਦੇਹ"]);
    expect(row(p, "Oblique", "s")).toEqual(["ਦੇਹ"]);
    expect(row(p, "Locative", "s")).toEqual(sorted("ਦੇਹਿ", "ਦੇਹੈ"));
    expect(row(p, "Vocative", "s")).toEqual(["ਦੇਹੇ"]);
    expect(row(p, "Ablative", "s")).toEqual(["ਦੇਹਹੁ"]);
    expect(row(p, "Locative", "p")).toEqual(["ਦੇਹੀਂ"]);
    expect(row(p, "Direct", "p")).toEqual([]); // the raised mark after pd. and po. is not legible
  });
  it("V ਰਾਤਿ: sd, so, sl ਰਾਤਿ; pd, po, pl ਰਾਤੀਂ", () => {
    const p = gen("ਰਾਤਿ", "noun", ["f"]);
    for (const r of ["Direct", "Oblique", "Locative"]) {
      expect(row(p, r, "s")).toEqual(["ਰਾਤਿ"]);
      expect(row(p, r, "p")).toEqual(["ਰਾਤੀਂ"]);
    }
  });
  it("VI ਵਸਤੁ: sd, so ਵਸਤੁ; pd, po ਵਸਤੂ; no locative", () => {
    const p = gen("ਵਸਤੁ", "noun", ["f"]);
    expect(row(p, "Direct", "s")).toEqual(["ਵਸਤੁ"]);
    expect(row(p, "Oblique", "s")).toEqual(["ਵਸਤੁ"]);
    expect(row(p, "Direct", "p")).toEqual(["ਵਸਤੂ"]);
    expect(row(p, "Oblique", "p")).toEqual(["ਵਸਤੂ"]);
    expect(row(p, "Locative", "s")).toEqual([]);
  });
  it("VII ਸਖੀ: sd, so, sl, sv ਸਖੀ (sv also ਸਖੀਏ); pd, po ਸਖੀਆ; pl ਸਖੀਈਂ; pv ਸਖੀਹੋ", () => {
    const p = gen("ਸਖੀ", "noun", ["f"]);
    expect(row(p, "Direct", "s")).toEqual(["ਸਖੀ"]);
    expect(row(p, "Vocative", "s")).toEqual(sorted("ਸਖੀ", "ਸਖੀਏ"));
    expect(row(p, "Direct", "p")).toEqual(["ਸਖੀਆ"]);
    expect(row(p, "Oblique", "p")).toEqual(["ਸਖੀਆ"]);
    expect(row(p, "Locative", "p")).toEqual(["ਸਖੀਈਂ"]);
    expect(row(p, "Vocative", "p")).toEqual(["ਸਖੀਹੋ"]);
  });
});

describe("AIII adjectives (150 p.95): no change", () => {
  it("an adjective in -ī is classified AIII and its every cell is the headword", () => {
    expect(classifyLexeme({ headword: "ਅਗਮੀ", kind: "adjective", genders: [] })).toMatchObject({ cls: "adj-aiii" });
    const p = gen("ਅਗਮੀ", "adjective");
    expect(p).toHaveLength(12);
    expect(p.every((x) => x.form === "ਅਗਮੀ")).toBe(true);
  });
  it("adjectives in other endings stay unclassified", () => {
    expect(classifyLexeme({ headword: "ਅਗਮਿ", kind: "adjective", genders: [] }).cls).toBeNull();
  });
});
