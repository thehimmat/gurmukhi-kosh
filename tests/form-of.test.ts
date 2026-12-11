import { describe, it, expect } from "vitest";
import { buildFormOf, readingLabel, type FormOfRow } from "../lib/form-of";

// #172: say what an inflected form is, from Shackle's own word_forms rows.

const row = (p: Partial<FormOfRow> & { features?: Record<string, unknown> } = {}): FormOfRow => ({
  lexeme_id: 1,
  label_raw: "pres. 3s.",
  features: { definition_id: 10 },
  lexemes: { lemma_gurmukhi: "ਹੋਇ", root_word_id: 5 },
  ...p,
});

describe("readingLabel", () => {
  it("is the source's label alone when nothing else is recorded", () => {
    expect(readingLabel(row())).toBe("pres. 3s.");
  });
  it("adds extended, expanded context letters and the unmarked-spelling note", () => {
    const r = row({
      label_raw: "pres. 2s.",
      features: { extended: true, context: ["r"], unmarked_in_script: true },
    });
    expect(readingLabel(r)).toBe(
      "pres. 2s., extended, only in rhyme, spelling without the nasal mark",
    );
  });
  it("expands every context letter from Shackle's key", () => {
    const l = readingLabel(row({ features: { context: ["a", "d", "s", "t"] } }));
    expect(l).toBe(
      "pres. 3s., only as alliterative form, only in the Dakhana style, only in the Sahaskriti style, only in the Torki style",
    );
  });
  it("falls back to null for an empty label", () => {
    expect(readingLabel(row({ label_raw: null }))).toBeNull();
  });
});

describe("buildFormOf", () => {
  it("ignores the headword's own row and rows without a lemma", () => {
    expect(buildFormOf([row({ features: { headword: true } }), row({ lexemes: null })], new Map())).toEqual([]);
  });
  it("keeps both readings of one form, never deduping them", () => {
    const g = buildFormOf(
      [row({ label_raw: "pres. 2s." }), row({ label_raw: "pres. 3p." })],
      new Map(),
    );
    expect(g).toHaveLength(1);
    expect(g[0].readings.map((r) => r.label)).toEqual(["pres. 2s.", "pres. 3p."]);
  });
  it("groups homograph headwords apart by definition_id and attaches each gloss", () => {
    const g = buildFormOf(
      [
        row({ features: { definition_id: 10 } }),
        row({ features: { definition_id: 11 }, label_raw: "pres. 3s." }),
      ],
      new Map([
        [10, "obtain"],
        [11, "put"],
      ]),
    );
    expect(g.map((x) => [x.headword, x.gloss])).toEqual([
      ["ਹੋਇ", "obtain"],
      ["ਹੋਇ", "put"],
    ]);
  });
  it("drops an exact repeated reading within a group", () => {
    const g = buildFormOf([row(), row()], new Map());
    expect(g[0].readings).toHaveLength(1);
  });
});
