import { describe, it, expect } from "vitest";
import { buildFormsTables, predictionInputs, type FormsTableRow, type HeadGrammar } from "../lib/forms-table";
import { generatePredictions } from "../lib/predicted-forms/generate";
import type { Attestation } from "../lib/predicted-forms/attest";

// Predicted forms in the forms table (#460): they fill only cells the source left empty,
// are marked as predicted with the rules that produced them, and never replace a recorded form.

const grammar: HeadGrammar = new Map([
  [2, { pos: "masculine, masculine noun", gender: "masculine" }],
  [3, { pos: "intransitive verb", gender: null }],
]);
const rows = (lexemeId: number, def: number, head: string, rest: [string, string][]): FormsTableRow[] => [
  { gurmukhi: head, lexemeId, labelRaw: null, features: { headword: true, definition_id: def }, frequency: null },
  ...rest.map(([g, tags]) => ({ gurmukhi: g, lexemeId, labelRaw: tags, features: { shackle_tags: tags.split(" "), definition_id: def }, frequency: null })),
];
const cell = (t: ReturnType<typeof buildFormsTables>[0], section: string, row: string, col: string) => {
  const s = t.sections.find((x) => x.title === section)!;
  return s.rows.find((x) => x.label === row)!.cells[s.columns.indexOf(col)];
};
const withPredictions = (rs: FormsTableRow[], att?: Map<string, Attestation>) => {
  const preds = new Map(predictionInputs(rs, grammar).map((i) => [i.lexemeId, generatePredictions(i).filter((p) => p.rules.some((r) => r.source === "sls"))]));
  return buildFormsTables(rs, grammar, undefined, preds, att)[0];
};

describe("predictionInputs", () => {
  it("gives each lexeme's headword, part of speech kind and genders", () => {
    expect(predictionInputs(rows(20, 2, "ਮਨੁ", []), grammar)).toEqual([{ lexemeId: 20, headword: "ਮਨੁ", kind: "noun", genders: ["m"], pronoun: false }]);
    expect(predictionInputs(rows(30, 3, "ਹੋਇ", []), grammar)[0]).toMatchObject({ kind: "verb", headword: "ਹੋਇ" });
  });
});

describe("predicted forms in the table", () => {
  it("fill empty cells, marked as predicted with their rules", () => {
    const t = withPredictions(rows(20, 2, "ਮਨੁ", [["ਮਨ", "so."]]));
    const loc = cell(t, "Declension", "Locative", "ms");
    expect(loc.map((e) => e.gurmukhi).sort()).toEqual(["ਮਨਿ", "ਮਨੀ", "ਮਨੇ"].sort());
    expect(loc.every((e) => e.predicted)).toBe(true);
    expect(loc[0].predicted!.rules[0]).toMatchObject({ cite: { section: "141", page: 88 } });
  });
  it("never replace or sit beside a recorded form in the same cell", () => {
    const t = withPredictions(rows(20, 2, "ਮਨੁ", [["ਮਨ", "so."]]));
    const obl = cell(t, "Declension", "Oblique", "ms");
    expect(obl.map((e) => e.gurmukhi)).toEqual(["ਮਨ"]);
    expect(obl[0].predicted).toBeUndefined();
    const direct = cell(t, "Declension", "Direct", "ms");
    expect(direct.map((e) => e.gurmukhi)).toEqual(["ਮਨੁ"]);
    expect(direct[0].predicted).toBeUndefined();
  });
  it("fill the persons Shackle does not record for a verb", () => {
    const t = withPredictions(rows(30, 3, "ਹੋਇ", [["ਹੋਇ", "pres. 3s."]]));
    expect(cell(t, "Present", "3rd person", "s").map((e) => e.gurmukhi)).toEqual(["ਹੋਇ"]);
    expect(cell(t, "Present", "3rd person", "s")[0].predicted).toBeUndefined();
    const first = cell(t, "Present", "1st person", "s");
    expect(first.map((e) => e.gurmukhi)).toEqual(expect.arrayContaining(["ਹੋਵਾ", "ਹੋਵੀ", "ਹੋਵਉ", "ਹੋਈ", "ਹੋਉ"]));
    expect(first.every((e) => e.predicted)).toBe(true);
    expect(cell(t, "Imperative", "2nd person", "p").map((e) => e.gurmukhi)).toContain("ਹੋਹੁ");
  });
  it("carry the corpus attestation when it was checked, null when it was not", () => {
    const att = new Map<string, Attestation>([["ਹੋਵਾ", { total: 18, bySource: { 1: 18 }, spellings: ["ਹੋਵਾ", "ਹੋਵਾਂ"] }]]);
    const t = withPredictions(rows(30, 3, "ਹੋਇ", []), att);
    const first = cell(t, "Present", "1st person", "s");
    expect(first.find((e) => e.gurmukhi === "ਹੋਵਾ")!.predicted!.attestation).toEqual(att.get("ਹੋਵਾ"));
    const t2 = withPredictions(rows(30, 3, "ਹੋਇ", []));
    expect(t2.sections[0].rows[0].cells[0][0].predicted!.attestation).toBeNull();
  });
  it("list the rules used, once each, with their citations", () => {
    const t = withPredictions(rows(30, 3, "ਹੋਇ", []));
    const ids = t.rulesUsed.map((r) => r.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(t.rulesUsed.find((r) => r.id === "V-PR-VL-1S")!.cite).toEqual({ section: "051", page: 43 });
  });
  it("leave a lexeme with an unknown class exactly as recorded", () => {
    const lai = rows(40, 3, "ਕੈ", [["ਕੈ", "abs."]]);
    const preds = new Map(predictionInputs(lai, grammar).map((i) => [i.lexemeId, generatePredictions(i)]));
    const a = buildFormsTables(lai, grammar, undefined, preds)[0];
    const b = buildFormsTables(lai, grammar)[0];
    expect(a).toEqual(b);
  });
});
