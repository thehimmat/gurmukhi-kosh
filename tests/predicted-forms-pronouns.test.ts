import { describe, expect, it } from "vitest";
import { buildFormsTables, predictionInputs, type FormsTableRow } from "../lib/forms-table";
import { generatePredictions } from "../lib/predicted-forms/generate";
import { matchKey } from "../lib/predicted-forms/spelling";

// Paradigms as printed (#468): SLS 160-163 pp.101-105 and Viakaran pp.181, 187, 191, 200, 203, 209.
// Cell keys: sdm sdf so sl sa pd po pl (SLS), "s"/"p" + row initial for Viakaran.
const gen = (headword: string, kind: "noun" | "adjective" | "other" = "noun", genders: ("m" | "f")[] = []) =>
  generatePredictions({ headword, kind, genders });

const ROW = { d: "Direct", o: "Oblique", l: "Locative", a: "Ablative" } as const;
const KEY: Record<string, [keyof typeof ROW, "s" | "p", "m" | "f" | null]> = {
  sdm: ["d", "s", "m"], sdf: ["d", "s", "f"], sd: ["d", "s", null], so: ["o", "s", null], sl: ["l", "s", null], sa: ["a", "s", null],
  pd: ["d", "p", null], po: ["o", "p", null], pl: ["l", "p", null],
};

function cellForms(headword: string, source: "sls" | "viakaran", key: string, kind?: "noun" | "adjective" | "other", genders?: ("m" | "f")[]) {
  const [r, num, gender] = KEY[key];
  return gen(headword, kind, genders)
    .filter((p) => p.cell.t === "case" && p.cell.row === ROW[r] && p.cell.num === num && p.cell.gender === gender && p.rules.some((x) => x.source === source && x.id.startsWith("PRN-")))
    .map((p) => p.form)
    .sort();
}
const expectTable = (headword: string, source: "sls" | "viakaran", table: Record<string, string>) => {
  for (const [key, forms] of Object.entries(table)) expect(cellForms(headword, source, key), `${headword} ${key}`).toEqual(forms.split(" ").sort());
};

describe("SLS 160 personal and reflexive (p.101-102)", () => {
  it("ਹਉ and ਹਮ", () => {
    expectTable("ਹਉ", "sls", { sd: "ਹਉ", so: "ਮੈ ਮੁਝੁ ਮੁਝੈ", pd: "ਹਮ", po: "ਹਮ" });
    expectTable("ਹਮ", "sls", { pd: "ਹਮ", po: "ਹਮ" });
  });
  it("ਤੂੰ and ਤੁਮ, without the two cells whose marks are unclear", () => {
    expectTable("ਤੂੰ", "sls", { sd: "ਤੂਹੈ ਤੁਹੀ", so: "ਤੁਧੁ ਤੁਝੁ ਤੁਧੈ ਤੁਝੈ", pd: "ਤੁਮ", po: "ਤੁਮ" });
    expectTable("ਤੁਮ", "sls", { pd: "ਤੁਮ", po: "ਤੁਮ" });
  });
  it("ਆਪੁ keeps the declension I rules and gains the reflexive table", () => {
    expectTable("ਆਪੁ", "sls", {});
    expect(cellForms("ਆਪੁ", "sls", "sl", "noun", ["m"])).toEqual(["ਆਪਿ", "ਆਪੇ"].sort());
    expect(cellForms("ਆਪੁ", "sls", "sa", "noun", ["m"])).toEqual(["ਆਪਹੁ"]);
    expect(cellForms("ਆਪੁ", "sls", "so", "noun", ["m"])).toEqual(["ਆਪ"]);
    expect(gen("ਆਪੁ", "noun", ["m"]).some((p) => p.rules.some((r) => r.id.startsWith("N-M1")))).toBe(true);
  });
});

describe("SLS 161 demonstratives and relative (pp.102-103)", () => {
  it("ਇਹੁ", () => expectTable("ਇਹੁ", "sls", { sdm: "ਇਹੁ", sdf: "ਇਹ", so: "ਇਸੁ ਇਸ", sl: "ਇਤੁ ਇਨਿ", pd: "ਇਹਿ", po: "ਇਨ ਇਨਾ", pl: "ਇਨੀ" }));
  it("ਏਹੁ, with the emphatic column", () =>
    expectTable("ਏਹੁ", "sls", { sdm: "ਏਹੁ ਏਹੋ", sdf: "ਏਹ ਏਹਾ", so: "ਏਸੁ ਏਸ", sl: "ਏਤੁ ਐਤੁ ਏਨਿ", sa: "ਏਦੂ", pd: "ਏਹਿ ਏ", po: "ਏਨਾ", pl: "ਏਨੀ" }));
  it("ਉਹੁ", () => expectTable("ਉਹੁ", "sls", { sdm: "ਉਹੁ", sdf: "ਉਹ", so: "ਉਸੁ ਉਸ", sl: "ਉਤੁ ਉਨਿ", pd: "ਉਹਿ", po: "ਉਨ ਉਨਾ", pl: "ਉਨੀ" }));
  it("ਓਹੁ", () =>
    expectTable("ਓਹੁ", "sls", { sdm: "ਓਹੁ ਓਹੋ", sdf: "ਓਹ ਓਹਾ", so: "ਓਸੁ ਓਸ", sl: "ਓਤੁ ਓਨਿ", sa: "ਓਦੂ", pd: "ਓਹਿ ਓਇ", po: "ਓਨਾ", pl: "ਓਨੀ" }));
  it("ਸੋ", () =>
    expectTable("ਸੋ", "sls", { sdm: "ਸੋ ਸੁ ਸਿ ਸੋਈ ਸੋਇ", sdf: "ਸਾ ਸਾਈ ਸਾਇ", so: "ਤਿਸੁ ਤਿਸ ਤਾ ਤੈ ਤਿਸੈ ਤਿਸਹੀ", sl: "ਤਿਤੁ ਤਿਨਿ", sa: "ਤਿਦੂ", pd: "ਸੇ ਸਿ ਤੇ ਸੇਈ ਸੇਇ", po: "ਤਿਨ ਤਿਨਾ", pl: "ਤਿਨੀ" }));
  it("ਜੋ (the table states no gender)", () =>
    expectTable("ਜੋ", "sls", { sd: "ਜੋ ਜੁ ਜਿ", so: "ਜਿਸੁ ਜਿਸ ਜਾ ਜੈ", sl: "ਜਿਤੁ ਜਿਨਿ", pd: "ਜੋ ਜੁ ਜਿ", po: "ਜਿਨ ਜਿਨਾ", pl: "ਜਿਨੀ" }));
});

describe("SLS 162-163 interrogative, indefinite, ਇਕੁ, ਹੋਰੁ (pp.103-105)", () => {
  it("ਕਉਣੁ and ਕਵਣੁ share a table", () => {
    for (const h of ["ਕਉਣੁ", "ਕਵਣੁ"])
      expectTable(h, "sls", { sdm: "ਕਉਣੁ ਕਵਣੁ ਕਵਨੁ", sdf: "ਕਉਣ ਕਵਣ ਕਵਨ", so: "ਕਿਸੁ ਕਿਸ ਕਾ ਕੈ", sl: "ਕਿਤੁ ਕਿਨਿ", pd: "ਕਉਣਿ ਕਉਣ", po: "ਕਿਨ ਕਿਨਾ", pl: "ਕਿਨੀ" });
  });
  it("ਕੋ: no plural but the direct", () => {
    expectTable("ਕੋ", "sls", { sdm: "ਕੋ ਕੋਈ ਕੋਇ", sdf: "ਕਾ ਕਾਈ ਕਾਇ", so: "ਕਿਸੈ ਕਿਸੀ ਕਿਸਹੀ", sl: "ਕਿਤੈ ਕਿਨੈ ਕਿਨਹੀ", pd: "ਕੇ ਕੇਈ ਕੇਇ" });
    expect(cellForms("ਕੋ", "sls", "po")).toEqual([]);
    expect(cellForms("ਕੋ", "sls", "pl")).toEqual([]);
  });
  it("ਇਕੁ and ਏਕੁ, numerals in the Glossary", () => {
    expectTable("ਇਕੁ", "sls", { sdm: "ਇਕੁ ਇਕੋ", sdf: "ਇਕ ਇਕਾ", so: "ਇਕ ਇਕਸੁ", sl: "ਇਕਿ ਇਕਤੁ", sa: "ਇਕਦੂ", pd: "ਇਕਿ ਇਕ", po: "ਇਕਨਾ", pl: "ਇਕਨੀ" });
    expectTable("ਏਕੁ", "sls", { sdm: "ਏਕੁ ਏਕੋ", sdf: "ਏਕ ਏਕਾ", so: "ਏਕ ਏਕਸੁ", sl: "ਏਕਿ ਏਕਤੁ", pd: "ਏਕਿ ਏਕ" });
    expect(gen("ਇਕੁ", "other").length).toBeGreaterThan(0);
  });
  it("ਹੋਰੁ and ਅਵਰੁ keep the AI rules and add the plural direct in -i", () => {
    expect(cellForms("ਹੋਰੁ", "sls", "pd", "adjective")).toEqual(["ਹੋਰਿ"]);
    expect(cellForms("ਅਵਰੁ", "sls", "pd", "adjective")).toEqual(["ਅਵਰਿ"]);
  });
});

describe("Viakaran pronoun tables, kept apart from SLS", () => {
  it("first person (p.181)", () =>
    expectTable("ਹਉ", "viakaran", { sd: "ਹਉ ਮੈ ਮੋਹਿ ਮੂ ਮੂੰ", so: "ਮੈ ਮੋਹਿ ਮੂ ਮੁਹਿ ਮੁਝੈ ਮੁਝਹਿ ਮਾਝੈ ਮੰਞੁ ਮਾ", sa: "ਮੰਝਹੁ", sl: "ਮੰਝੁ ਮੁਝੁ ਮੁਝੈ", pd: "ਹਮ ਹਮਹੁ ਅਸੀ ਹਮਹਿ", po: "ਹਮ ਹਮਹੁ ਅਸਾ" }));
  it("second person (p.187)", () =>
    expectTable("ਤੂੰ", "viakaran", { sd: "ਤੂੰ ਤਉ ਤੈ ਤੁਧੁ ਤੋਹਿ ਤੋਹੀ ਤੁਹਿ ਤੁਧ ਤੁਝ ਤੁਝਹਿ", so: "ਤੁਧੁ ਤੁਝੁ ਤੁਝਹਿ ਥੈਂ ਥੇ ਤੈ ਤਉ ਤੁਅ ਤੋਹਿ ਤੂ", sa: "ਤੁਧਹੁ", sl: "ਤੁਝਹਿ", pd: "ਤੁਮ", po: "ਤੁਸਾ" }));
  it("relative (p.191)", () =>
    expectTable("ਜੋ", "viakaran", { sd: "ਜਿਨਿ ਜਿਨਹਿ ਜੋ ਜਿਹ ਜਿਸੁ ਜਿਸਹਿ ਜਾਸੁ", so: "ਜੈ ਜਿਸੁ ਜਿਸਹਿ ਜਾਸੁ ਜਾ", sl: "ਜਿਹ ਜਿਤੁ", pd: "ਜਿਨ ਜਿਨੀ ਜੋ ਜਾਹਿ", po: "ਜਿਨ ਜਿਨਾ" }));
  it("demonstratives (p.200)", () => {
    expectTable("ਓਹੁ", "viakaran", { sd: "ਓਹੁ ਉਨਿ", sl: "ਵਾਹੂ", pd: "ਓਇ ਓਹਿ ਉਨ ਉਇ", po: "ਉਨ" });
    expectTable("ਇਹੁ", "viakaran", { sd: "ਇਹੁ ਇਨਿ", pd: "ਏਹਿ ਇਨ" });
  });
  it("indefinite (p.203)", () =>
    expectTable("ਕੋ", "viakaran", { sd: "ਕੋਈ ਕੋ ਕੋਊ ਕਿਨੈ ਕਿਨਹਿ ਕਿਨਹੂ ਕਛੁ ਕਿਹੁ ਕਿਸਹਿ", sl: "ਕਾਹੂ ਕਿਨੈ", so: "ਕਿਸੈ ਕਹੀ", pd: "ਕੋਈ ਕੇ ਕਿਤੀ ਕਿਨਹੀ" }));
  it("ਅਵਰ and ਹੋਰ (p.203)", () => {
    expect(cellForms("ਅਵਰੁ", "viakaran", "sd", "adjective")).toEqual(["ਅਵਰ", "ਅਵਰਹਿ"].sort());
    expect(cellForms("ਅਵਰੁ", "viakaran", "so", "adjective")).toEqual(["ਅਵਰ"]);
    expect(cellForms("ਅਵਰੁ", "viakaran", "pd", "adjective")).toEqual(["ਅਵਰਾ"]);
    expect(cellForms("ਹੋਰੁ", "viakaran", "sd", "adjective")).toEqual(["ਹੋਰੁ"]);
    expect(cellForms("ਹੋਰੁ", "viakaran", "sa", "adjective")).toEqual(["ਹੋਰਨਿ"]);
    expect(cellForms("ਹੋਰੁ", "viakaran", "pd", "adjective")).toEqual(["ਹੋਰਿ"]);
  });
  it("reflexive (p.209), leaving out the possessives and the unclear ਆਪੀਨੈ", () => {
    const f = (k: string) => cellForms("ਆਪੁ", "viakaran", k, "noun", ["m"]);
    expect(f("sd")).toEqual(["ਆਪਿ", "ਆਪੇ", "ਆਪਹਿ", "ਆਪੁ", "ਆਪਾ"].sort());
    expect(f("so")).toEqual(["ਆਪੈ", "ਆਪਸ"].sort());
    expect(f("sa")).toEqual(["ਆਪਹੁ", "ਆਪਸ", "ਆਪੌ"].sort());
    expect(f("sl")).toEqual(["ਆਪੈ", "ਆਪਹਿ"].sort());
  });
});

describe("which lexemes get a pronoun table", () => {
  it("a word spelled like a pronoun but not recorded as one gets none", () => {
    const rows: FormsTableRow[] = [
      { gurmukhi: "ਕੋ", lexemeId: 1, labelRaw: null, features: { headword: true }, frequency: null },
      { gurmukhi: "ਕੋ", lexemeId: 1, labelRaw: null, features: { definition_id: 5 }, frequency: null },
    ];
    const [post] = predictionInputs(rows, new Map([[5, { pos: "postposition", gender: null }]]));
    expect(generatePredictions(post)).toEqual([]);
    const [pron] = predictionInputs(rows, new Map([[5, { pos: "pronoun", gender: null }]]));
    expect(generatePredictions(pron).length).toBeGreaterThan(0);
  });
});

describe("no duplicate of a recorded form", () => {
  it("an emphatic prediction recorded as emphatic is not shown again", () => {
    const rows: FormsTableRow[] = [
      { gurmukhi: "ਸੋ", lexemeId: 1, labelRaw: null, features: { headword: true }, frequency: null },
      { gurmukhi: "ਤਿਸੈ", lexemeId: 1, labelRaw: "emph.", features: { definition_id: 5, shackle_tags: ["emph."] }, frequency: null },
    ];
    const grammar = new Map([[5, { pos: "pronoun", gender: null }]]);
    const preds = new Map(predictionInputs(rows, grammar).map((i) => [i.lexemeId, generatePredictions(i)]));
    const [t] = buildFormsTables(rows, grammar, undefined, preds);
    const all = [...t.sections.flatMap((s) => s.rows.flatMap((r) => r.cells.flat())), ...t.extras.flatMap((e) => e.entries)];
    expect(all.filter((e) => matchKey(e.gurmukhi) === matchKey("ਤਿਸੈ")).length).toBe(1);
  });
});
