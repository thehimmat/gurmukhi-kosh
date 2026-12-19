import { describe, it, expect } from "vitest";
import { generatePredictions, type PredictedForm } from "../lib/predicted-forms/generate";
import { RULES } from "../lib/predicted-forms/rules";
import { matchKey } from "../lib/predicted-forms/spelling";
import { buildFormsTables, predictionInputs, type FormsTableRow, type HeadGrammar } from "../lib/forms-table";

// #469: endings printed by Sahib Singh, Gurbani Viakaran, that the SLS rules lack. Each case is a
// form Viakaran prints (page in the comment, read off the page image), found by the rule whose
// source is "viakaran". The SLS rules are untouched: where both predict a form the cell has both.

type Kind = "verb" | "noun";
const gen = (headword: string, kind: Kind, genders: ("m" | "f")[] = []) => generatePredictions({ headword, kind, genders });
const vk = (ps: PredictedForm[], form: string, pick: (c: any) => boolean) =>
  ps.find((p) => [p.form, ...p.variants].some((f) => matchKey(f) === matchKey(form)) && pick(p.cell) && p.rules.some((r) => r.source === "viakaran"));
const fin = (tense: string, person: number, num: string) => (c: any) => c.t === "finite" && c.tense === tense && c.person === person && c.num === num && !c.gender;
const fin_f = (tense: string, person: number, num: string) => (c: any) => c.t === "finite" && c.tense === tense && c.person === person && c.num === num && c.gender === "f";
const cs = (row: string, num: string) => (c: any) => c.t === "case" && c.row === row && c.num === num;
const pp = (g: string, n: string) => (c: any) => c.t === "participle" && c.row === "Past" && c.gender === g && c.num === n;

describe("Viakaran-sourced rules carry their source", () => {
  it("every rule has a source, and a Viakaran one a page and no SLS section", () => {
    for (const r of RULES) expect(["sls", "viakaran"], r.id).toContain(r.source);
    const v = RULES.filter((r) => r.source === "viakaran");
    expect(v.length).toBeGreaterThan(20);
    for (const r of v) {
      expect(r.id, r.id).toContain("-VK");
      expect(r.cite.section, r.id).toBe("");
      expect([63, 181, 187, 191, 200, 203, 204, 209, 216, 252, 253, 257, 262, 273, 275, 276].includes(r.cite.page), `${r.id} p.${r.cite.page}`).toBe(true);
    }
    for (const r of RULES.filter((r) => r.source === "sls")) expect(r.cite.section, r.id).not.toBe("");
  });
});

describe("noun I, -ahi and plural endings (Viakaran pp.62-63)", () => {
  const n = (h: string) => gen(h, "noun", ["m"]);
  it("singular -ahi in kartā, sambandh, adhikaraṇ, apādān", () => {
    expect(vk(n("ਗੁਰੁ"), "ਗੁਰਹਿ", cs("Direct", "s"))).toBeTruthy();
    expect(vk(n("ਖਸਮੁ"), "ਖਸਮਹਿ", cs("Direct", "s"))).toBeTruthy();
    expect(vk(n("ਮਨੁ"), "ਮਨਹਿ", cs("Oblique", "s"))).toBeTruthy();
    expect(vk(n("ਜਲੁ"), "ਜਲਹਿ", cs("Locative", "s"))).toBeTruthy();
    expect(vk(n("ਪਿਰੁ"), "ਪਿਰਹਿ", cs("Ablative", "s"))).toBeTruthy();
  });
  it("plural -ah, -an, -ani, -hu", () => {
    expect(vk(n("ਭਗਤੁ"), "ਭਗਤਹ", cs("Direct", "p"))).toBeTruthy();
    expect(vk(n("ਲੋਗੁ"), "ਲੋਗਨ", cs("Direct", "p"))).toBeTruthy();
    expect(vk(n("ਸੰਤੁ"), "ਸੰਤਹ", cs("Oblique", "p"))).toBeTruthy();
    expect(vk(n("ਸੰਤੁ"), "ਸੰਤਨ", cs("Oblique", "p"))).toBeTruthy();
    expect(vk(n("ਦਾਸੁ"), "ਦਾਸਨਿ", cs("Oblique", "p"))).toBeTruthy();
    expect(vk(n("ਚਰਨੁ"), "ਚਰਨਹ", cs("Locative", "p"))).toBeTruthy();
    expect(vk(n("ਨੈਨੁ"), "ਨੈਨਹੁ", cs("Locative", "p"))).toBeTruthy();
    expect(vk(n("ਨੈਨੁ"), "ਨੈਨਹੁ", cs("Ablative", "p"))).toBeTruthy();
    expect(vk(n("ਭਗਤੁ"), "ਭਗਤਹੁ", cs("Vocative", "p"))).toBeTruthy();
  });
  it("leaves the SLS declension I rules as they were", () => {
    const ps = n("ਮਨੁ");
    expect(ps.find((p) => p.form === "ਮਨਿ")!.rules.every((r) => r.source === "sls")).toBe(true);
    expect(ps.some((p) => p.form === "ਮਨੁ" || p.form === "ਮਨੋ")).toBe(true);
  });
});

describe("present tense (Viakaran p.216)", () => {
  it("3s -i, 3p -ah/-ahe/-ni, 2s -si/-ahe, 1p -ahi/-hā", () => {
    expect(vk(gen("ਬਸਿ", "verb"), "ਬਸਇ", fin("Present", 3, "s"))).toBeTruthy();
    expect(vk(gen("ਪੇਖਿ", "verb"), "ਪੇਖਹ", fin("Present", 3, "p"))).toBeTruthy();
    expect(vk(gen("ਧਿਆਇ", "verb"), "ਧਿਆਵਹੇ", fin("Present", 3, "p"))).toBeTruthy();
    expect(vk(gen("ਰਖਿ", "verb"), "ਰਖਨਿ", fin("Present", 3, "p"))).toBeTruthy();
    expect(vk(gen("ਲੁੜਿ", "verb"), "ਲੁੜੇਨਿ", fin("Present", 3, "p"))).toBeFalsy(); // ਲੁੜੇ- is not the stem ਲੁੜ
    expect(vk(gen("ਪੜ੍ਹਾਇ", "verb"), "ਪੜ੍ਹਾਵਸਿ", fin("Present", 2, "s"))).toBeTruthy();
    expect(vk(gen("ਪਾਇ", "verb"), "ਪਾਵਹੇ", fin("Present", 2, "s"))).toBeTruthy();
    expect(vk(gen("ਵਿਗਾੜਿ", "verb"), "ਵਿਗਾੜਹਿ", fin("Present", 1, "p"))).toBeTruthy();
    expect(vk(gen("ਜਾਣਿ", "verb"), "ਜਾਣਹਾ", fin("Present", 1, "p"))).toBeTruthy();
  });
});

describe("future (Viakaran pp.252-253, 257, 262)", () => {
  it("S-future 3s and 2s -si", () => {
    expect(vk(gen("ਛੂਟਿ", "verb"), "ਛੂਟਸਿ", fin("Future", 3, "s"))).toBeTruthy();
    expect(vk(gen("ਉਧਰਿ", "verb"), "ਉਧਰਸਿ", fin("Future", 2, "s"))).toBeTruthy();
  });
  it("1s -ugo and -hau", () => {
    expect(vk(gen("ਗਾਇ", "verb"), "ਗਾਵਉਗੋ", fin("Future", 1, "s"))).toBeTruthy();
    expect(vk(gen("ਕਰਿ", "verb"), "ਕਰਿਹਉ", fin("Future", 1, "s"))).toBeTruthy();
  });
  it("3s -bo", () => {
    for (const [h, f] of [["ਪਾਇ", "ਪਾਇਬੋ"], ["ਹੋਇ", "ਹੋਇਬੋ"], ["ਕਰਿ", "ਕਰਿਬੋ"], ["ਮਰਿ", "ਮਰਿਬੋ"], ["ਚਢਿ", "ਚਢਿਬੋ"], ["ਆਇ", "ਆਇਬੋ"], ["ਜਾਇ", "ਜਾਇਬੋ"]])
      expect(vk(gen(h, "verb"), f, fin("Future", 3, "s")), f).toBeTruthy();
  });
  it("G-future -gu, -gi and -go for verbs other than ਹੋਇ, beside SLS's ਹੋਇ-only rule", () => {
    expect(vk(gen("ਲਹਿ", "verb"), "ਲਹਗੁ", fin("Future", 3, "s"))).toBeTruthy();
    expect(vk(gen("ਢਹਿ", "verb"), "ਢਹਗਿ", fin_f("Future", 3, "s"))).toBeTruthy();
    expect(vk(gen("ਤਾਰਿ", "verb"), "ਤਾਰਗਿ", fin_f("Future", 3, "s"))).toBeTruthy();
    expect(vk(gen("ਵਜਿ", "verb"), "ਵਜਗਿ", fin_f("Future", 3, "s"))).toBeTruthy();
    expect(vk(gen("ਹੋਇ", "verb"), "ਹੋਵਗਿ", fin_f("Future", 3, "s"))).toBeTruthy();
    expect(vk(gen("ਜਾਇ", "verb"), "ਜਾਇਗੋ", fin("Future", 3, "s"))).toBeTruthy();
    const hoi = gen("ਹੋਇ", "verb").find((p) => p.form === "ਹੋਗੁ")!;
    expect(hoi.rules.map((r) => r.source)).toEqual(["sls"]);
  });
});

describe("past participle -au/-ai (Viakaran p.252)", () => {
  it("regular -iau, irregular ਕੀਅਉ ਦੀਅਉ ਪੀਅਉ, plural ਗਇਅ ਭਇਅ", () => {
    for (const [h, f] of [["ਪਰਿ", "ਪਰਿਅਉ"], ["ਰਹਿ", "ਰਹਿਅਉ"], ["ਧਰਿ", "ਧਰਿਅਉ"], ["ਕਰਿ", "ਕਰਿਅਉ"], ["ਕਰਿ", "ਕੀਅਉ"], ["ਦੇ", "ਦੀਅਉ"], ["ਪੀ", "ਪੀਅਉ"]])
      expect(vk(gen(h, "verb"), f, pp("m", "s")), f).toBeTruthy();
    expect(vk(gen("ਹੋਇ", "verb"), "ਭਇਅ", pp("m", "p"))).toBeTruthy();
    expect(vk(gen("ਜਾਇ", "verb"), "ਗਇਅ", pp("m", "p"))).toBeTruthy();
  });
});

describe("imperative and passive (Viakaran pp.273, 275, 276)", () => {
  it("3s imperative ਜਲਉ and passive imperative ਜਾਲੀਅਉ", () => {
    expect(vk(gen("ਜਲਿ", "verb"), "ਜਲਉ", fin("Imperative", 3, "s"))).toBeTruthy();
    expect(vk(gen("ਜਾਲਿ", "verb"), "ਜਾਲੀਅਉ", fin("Imperative passive", 3, "s"))).toBeTruthy();
  });
  it("present passive 3p -iahi and -ianhi/-iani, 3s -ijai", () => {
    for (const [h, f] of [["ਪਾਇ", "ਪਾਈਅਹਿ"], ["ਭਵਾਇ", "ਭਵਾਈਅਹਿ"], ["ਜਾਣਿ", "ਜਾਣੀਅਹਿ"], ["ਘੜਿ", "ਘੜੀਅਹਿ"], ["ਕਾਢਿ", "ਕਾਢੀਅਹਿ"], ["ਮਾਰਿ", "ਮਾਰਿਅਹਿ"], ["ਖਟਿ", "ਖਟੀਅਹਿ"], ["ਆਖਿ", "ਆਖੀਅਹਿ"]])
      expect(vk(gen(h, "verb"), f, fin("Present passive", 3, "p")), f).toBeTruthy();
    for (const [h, f] of [["ਪਾਇ", "ਪਾਈਅਨ੍ਹਿ"], ["ਮਾਰਿ", "ਮਾਰੀਅਨਿ"], ["ਸੰਤੋਖਿ", "ਸੰਤੋਖੀਅਨਿ"], ["ਪਰਖਿ", "ਪਰਖੀਅਨਿ"], ["ਸੁਟਿ", "ਸੁਟੀਅਨਿ"]])
      expect(vk(gen(h, "verb"), f, fin("Present passive", 3, "p")), f).toBeTruthy();
    expect(vk(gen("ਬਨਿ", "verb"), "ਬਨੀਜੈ", fin("Present passive", 3, "s"))).toBeTruthy();
  });
});

describe("ਸਭੁ (Viakaran p.204)", () => {
  const s = gen("ਸਭੁ", "noun", ["m"]);
  it("ਸਭਸੈ is an oblique in both books, and only ਸਭਤੈ is the locative (Glossary p.38; #463)", () => {
    const obl = s.find((p) => p.form === "ਸਭਸੈ" && (p.cell as any).row === "Oblique" && (p.cell as any).gender === "m")!;
    expect(obl.rules.map((r) => r.source).sort()).toEqual(["sls", "viakaran"]);
    expect(s.some((p) => p.form === "ਸਭਸੈ" && (p.cell as any).row === "Locative")).toBe(false);
    const loc = s.find((p) => p.form === "ਸਭਤੈ" && (p.cell as any).row === "Locative" && (p.cell as any).gender === "m")!;
    expect(loc.rules.every((r) => r.source === "sls")).toBe(true);
  });
  it("shows both citations where SLS and Viakaran predict the same form", () => {
    const obl = s.find((p) => p.form === "ਸਭਸੁ" && (p.cell as any).row === "Oblique" && (p.cell as any).gender === "m")!;
    expect(obl.rules.map((r) => r.source).sort()).toEqual(["sls", "viakaran"]);
    const pl = s.find((p) => p.form === "ਸਭਨਾ" && (p.cell as any).row === "Oblique" && (p.cell as any).gender === "m")!;
    expect(pl.rules.map((r) => r.source).sort()).toEqual(["sls", "viakaran"]);
  });
  it("adds ਸਭਿ ਸਭਨੀ (kartā) and ਸਭਾਹੂੰ (apādān)", () => {
    expect(vk(s, "ਸਭਿ", cs("Direct", "p"))).toBeTruthy();
    expect(vk(s, "ਸਭਨੀ", cs("Direct", "p"))).toBeTruthy();
    expect(vk(s, "ਸਭਾਹੂੰ", cs("Ablative", "p"))).toBeTruthy();
  });
});

describe("a predicted form equal to a recorded one in an equivalent row is not shown again", () => {
  const grammar: HeadGrammar = new Map([[1, { pos: "adjective, adjectival", gender: null }]]);
  const row = (g: string, tags: string[], head = false): FormsTableRow => ({
    gurmukhi: g, lexemeId: 1, labelRaw: tags.join(" ") || null,
    features: head ? { headword: true, definition_id: 1 } : { shackle_tags: tags, definition_id: 1 }, frequency: null,
  });
  it("ਸਭਸੁ recorded as 'Oblique (as pronoun)' hides the predicted ਸਭਸੁ 'Oblique'", () => {
    const rows = [row("ਸਭੁ", [], true), row("ਸਭਸੁ", ["so.", "pr."])];
    const preds = new Map(predictionInputs(rows, grammar).map((i) => [i.lexemeId, generatePredictions({ ...i, kind: "noun", genders: ["m"] })]));
    const t = buildFormsTables(rows, grammar, undefined, preds)[0];
    const decl = t.sections.find((s) => s.title === "Declension")!;
    // masculine singular column: Shackle's ungendered form sits there, so the prediction would be a second copy
    const ms = decl.columns.indexOf("ms");
    const all = decl.rows.flatMap((r) => r.cells[ms]).filter((e) => e.gurmukhi === "ਸਭਸੁ");
    expect(all.length).toBe(1);
    expect(all[0].predicted).toBeUndefined();
  });
});
