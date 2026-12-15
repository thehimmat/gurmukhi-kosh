import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import FormsTables from "../components/word/FormsTable";
import { buildFormsTables } from "../lib/forms-table";
import { generatePredictions } from "../lib/predicted-forms/generate";
import type { Attestation } from "../lib/predicted-forms/attest";

// Server-render smoke test: the table markup for a small adjective, no browser needed.
describe("FormsTables render", () => {
  const f = (gurmukhi: string, tags: string, extra: Record<string, unknown> = {}) => ({
    gurmukhi,
    lexemeId: 1,
    labelRaw: tags || null,
    features: { shackle_tags: tags ? tags.split(" ") : [], definition_id: 1, ...extra },
    frequency: 5,
  });
  const models = buildFormsTables(
    [f("ਸਭੁ", "", { headword: true }), f("ਸਭ", "fsd."), f("ਸਭਾ", "fsd. emph.", { emphatic: true, unmarked_in_script: true })],
    new Map([[1, { pos: "adjective, adjectival", gender: null }]]),
    "ਸਭ",
  );
  const html = renderToStaticMarkup(createElement(FormsTables, { models }));

  it("renders headword, category, gender and number headers, and no per-form notes", () => {
    expect(html).toContain("Adjective");
    for (const h of ["Masculine", "Feminine", "Singular", "Plural", "Direct"]) expect(html).toContain(h);
    expect(html).toMatch(/ਸਭ<\/a><\/span><\/span><span>, <span[^>]*><a[^>]*>ਸਭਾ/);
    expect(html).not.toContain("(emphatic");
    expect(html).not.toContain("nasal");
  });

  it("keeps empty cases in the paradigm, and offers no toggle when no table is empty", () => {
    expect(html).toContain("Vocative");
    expect(html).toContain("Ablative");
    expect(html).not.toContain("as pronoun");
    expect(html).not.toContain("All slots");
  });
});

describe("FormsTables render with predicted forms (#460)", () => {
  const rows = [
    { gurmukhi: "ਹੋਇ", lexemeId: 1, labelRaw: null, features: { headword: true, definition_id: 3 }, frequency: null },
    { gurmukhi: "ਹੋਇ", lexemeId: 1, labelRaw: "pres. 3s.", features: { shackle_tags: ["pres.", "3s."], definition_id: 3 }, frequency: 2472 },
  ];
  const grammar = new Map([[3, { pos: "intransitive verb", gender: null as string | null }]]);
  const preds = new Map([[1, generatePredictions({ headword: "ਹੋਇ", kind: "verb", genders: [] })]]);
  const att = new Map<string, Attestation>([
    ["ਹੋਵਾ", { total: 18, bySource: { 1: 18 }, spellings: ["ਹੋਵਾ", "ਹੋਵਾਂ"] }],
    ["ਹੋਵਹ", { total: 0, bySource: {}, spellings: [] }],
  ]);
  const html = renderToStaticMarkup(createElement(FormsTables, { models: buildFormsTables(rows, grammar, undefined, preds, att) }));

  it("marks predicted forms apart from recorded ones, with rule, page and counts on hover", () => {
    expect(html).toContain('data-predicted="true"');
    expect(html).toContain("Predicted, not recorded by Shackle.");
    expect(html).toContain("SLS §051, p.43");
    expect(html).toContain("Found 18 times");
    expect(html).toContain("Not found in the corpus");
  });
  it("explains itself: legend, toggle and rule list", () => {
    expect(html).toContain("Show predicted forms");
    expect(html).toContain("Rules behind the predicted forms");
    expect(html).toContain("not a claim that any line uses it");
  });
  it("lists the recorded 3s form without the predicted marker", () => {
    const recorded = html.split('data-predicted="true"').length - 1;
    expect(recorded).toBeGreaterThan(20);
    expect(html).toContain("2,472 occurrences of this spelling");
  });
});

describe("Viakaran-sourced predictions in the table (#469)", () => {
  const rows = [
    { gurmukhi: "ਮਨੁ", lexemeId: 2, labelRaw: null, features: { headword: true, definition_id: 2 }, frequency: null },
  ];
  const grammar = new Map([[2, { pos: "masculine, masculine noun", gender: "masculine" }]]);
  const preds = new Map([[2, generatePredictions({ headword: "ਮਨੁ", kind: "noun", genders: ["m"] })]]);
  const html = renderToStaticMarkup(createElement(FormsTables, { models: buildFormsTables(rows, grammar, undefined, preds) }));
  it("marks a Viakaran-only form and cites Viakaran in the hover", () => {
    const i = html.indexOf("ਮਨਹਿ");
    expect(i).toBeGreaterThan(0);
    expect(html.lastIndexOf('data-predicted="true" data-source="viakaran"', i)).toBeGreaterThan(html.lastIndexOf("data-predicted", i - 1) - 1);
    expect(html).toContain("Sahib Singh, Gurbani Viakaran p.63; not in SLS");
    expect(html).toContain("<sup");
  });
  it("lists Viakaran rules apart from SLS ones, and keeps SLS forms SLS-marked", () => {
    expect(html).toContain('data-source="viakaran"');
    expect(html).toContain('<strong>Viakaran: </strong>');
    expect(html).toContain('data-source="sls"');
  });
});
