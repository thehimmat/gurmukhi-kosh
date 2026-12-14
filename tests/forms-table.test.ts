import { describe, it, expect } from "vitest";
import { buildFormsTable, type FormsTableRow } from "../lib/forms-table";

// Forms table (#455): Shackle's own tags placed into a paradigm grid. Nothing is
// derived from a form's ending; a tag the parser does not understand is kept
// verbatim in `other`, never dropped.

const row = (
  gurmukhi: string,
  tags: string[],
  p: Partial<FormsTableRow> = {},
): FormsTableRow => ({
  gurmukhi,
  labelRaw: tags.length ? tags.join(" ") : null,
  features: { shackle_tags: tags },
  frequency: null,
  ...p,
});
const head = (g: string): FormsTableRow => ({ gurmukhi: g, labelRaw: null, features: { headword: true }, frequency: null });

const cell = (t: ReturnType<typeof buildFormsTable>, section: string, rowLabel: string, col: string) => {
  const s = t.sections.find((x) => x.title === section)!;
  const r = s.rows.find((x) => x.label === rowLabel)!;
  return r.cells[s.columns.indexOf(col)].map((e) => e.gurmukhi);
};

describe("buildFormsTable: verbs", () => {
  const t = buildFormsTable([
    head("ਹੋਇ"),
    row("ਹੋਵੈ", ["pres.", "3s."]),
    row("ਹੋਈ", ["pres.", "3s."]),
    row("ਹੋਂਹਿ", ["pres.", "3p."]),
    row("ਹੋਸੀ", ["fut.", "3s."]),
    row("ਹੋਆ", ["pp."]),
    row("ਹੋਇਆ", ["pp."]),
    row("ਹੋਤਉ", ["pres.", "ptc."]),
  ]);

  it("detects a verb from its tags and keeps the headword as the stem", () => {
    expect(t.kind).toBe("verb");
    expect(t.stem.map((e) => e.gurmukhi)).toEqual(["ਹੋਇ"]);
  });

  it("puts finite forms in tense rows by person and number, same label in one cell", () => {
    expect(cell(t, "Finite", "Present", "3s.")).toEqual(["ਹੋਵੈ", "ਹੋਈ"]);
    expect(cell(t, "Finite", "Present", "3p.")).toEqual(["ਹੋਂਹਿ"]);
    expect(cell(t, "Finite", "Future", "3s.")).toEqual(["ਹੋਸੀ"]);
  });

  it("puts participles and other non-finite forms in their own rows", () => {
    expect(cell(t, "Non-finite", "Past participle", "Forms")).toEqual(["ਹੋਆ", "ਹੋਇਆ"]);
    expect(cell(t, "Non-finite", "Present participle", "Forms")).toEqual(["ਹੋਤਉ"]);
  });

  it("still lists every slot, so the all-slots view can show empty ones", () => {
    expect(cell(t, "Finite", "Present", "1s.")).toEqual([]);
    expect(cell(t, "Non-finite", "Infinitive", "Forms")).toEqual([]);
  });
});

describe("buildFormsTable: nominals", () => {
  const t = buildFormsTable([
    head("ਮਨੁ"),
    row("ਮਨ", ["so."]),
    row("ਮਨ", ["sv."]),
    row("ਮਨਿ", ["sl."]),
    row("ਮਨਿ", ["sl."]),
    row("ਮਨਹੁ", ["sa."]),
    row("ਮਨਾ", ["sv."]),
  ]);

  it("lays nouns out by case and number", () => {
    expect(t.kind).toBe("nominal");
    expect(cell(t, "Cases", "Oblique", "Singular")).toEqual(["ਮਨ"]);
    expect(cell(t, "Cases", "Locative", "Singular")).toEqual(["ਮਨਿ"]);
    expect(cell(t, "Cases", "Ablative", "Singular")).toEqual(["ਮਨਹੁ"]);
  });

  it("lets one spelling sit in two cells, and drops only exact repeats", () => {
    expect(cell(t, "Cases", "Vocative", "Singular")).toEqual(["ਮਨ", "ਮਨਾ"]);
    expect(cell(t, "Cases", "Locative", "Singular")).toEqual(["ਮਨਿ"]);
  });

  it("carries gender onto the entry as a note when the tag gives it", () => {
    const a = buildFormsTable([row("ਸਭ", ["fsd."]), row("ਸਭਿ", ["pd."])]);
    const e = a.sections[0].rows.find((r) => r.label === "Direct")!.cells[0][0];
    expect(e.gurmukhi).toBe("ਸਭ");
    expect(e.notes).toContain("feminine");
    expect(cell(a, "Cases", "Direct", "Plural")).toEqual(["ਸਭਿ"]);
  });
});

describe("buildFormsTable: modifiers and leftovers", () => {
  it("notes extended, emphatic, uncertain and context on the entry", () => {
    const t = buildFormsTable([
      row("ਹੋਵਈ", ["ext.", "pres.", "3s."], { features: { shackle_tags: ["ext.", "pres.", "3s."], extended: true, context: ["r"] } }),
      row("ਸਭੋ", ["emph."], { features: { shackle_tags: ["emph."], emphatic: true } }),
    ]);
    const e = t.sections[0].rows.find((r) => r.label === "Present")!.cells[2][0];
    expect(e.notes).toEqual(expect.arrayContaining(["extended", "only in rhyme"]));
  });

  it("keeps unlabelled non-headword forms apart from the grid", () => {
    const t = buildFormsTable([head("ਮਨੁ"), row("ਮਨੰ", [])]);
    expect(t.unlabelled.map((e) => e.gurmukhi)).toEqual(["ਮਨੰ"]);
  });

  it("keeps a tag it cannot place, verbatim, in other", () => {
    const t = buildFormsTable([row("ਸਾ", ["3p.", "f."]), row("ਹੋਵੈ", ["pres.", "3s."])]);
    expect(t.other.map((e) => [e.gurmukhi, e.label])).toEqual([["ਸਾ", "3p. f."]]);
  });

  it("carries corpus frequency through to the entry", () => {
    const t = buildFormsTable([row("ਹੋਵੈ", ["pres.", "3s."], { frequency: 245 })]);
    expect(t.sections[0].rows.find((r) => r.label === "Present")!.cells[2][0].frequency).toBe(245);
  });

  it("marks the entry for the word the page is showing", () => {
    const t = buildFormsTable([row("ਹੋਵੈ", ["pres.", "3s."]), row("ਹੋਈ", ["pres.", "3s."])], "ਹੋਵੈ");
    const cells = t.sections[0].rows.find((r) => r.label === "Present")!.cells[2];
    expect(cells.map((e) => [e.gurmukhi, e.current === true])).toEqual([["ਹੋਵੈ", true], ["ਹੋਈ", false]]);
  });

  it("reports no table when nothing placeable exists", () => {
    expect(buildFormsTable([row("ਸਾ", ["3p."])]).hasGrid).toBe(false);
    expect(buildFormsTable([row("ਹੋਵੈ", ["pres.", "3s."])]).hasGrid).toBe(true);
  });
});
