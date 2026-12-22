import { describe, it, expect } from "vitest";
import { buildFormsTables, type FormsTableRow, type FormsTable, type HeadGrammar } from "../lib/forms-table";

// Forms table (#455): Shackle's own tags placed into a paradigm a grammarian
// would recognise. Nothing is derived from a form's ending. The headword's slot
// follows Shackle's stated convention (2nd ed. p. vi): nouns are listed in the
// direct singular, adjectives in the masculine direct singular, verbs in the
// absolutive.

const grammar: HeadGrammar = new Map([
  [1, { pos: "adjective, adjectival", gender: null }],
  [2, { pos: "masculine, masculine noun", gender: "masculine" }],
  [3, { pos: "intransitive verb", gender: null }],
  [4, { pos: "feminine, feminine noun", gender: "feminine" }],
]);

const make = (lexemeId: number, definitionId: number) => ({
  head: (g: string): FormsTableRow => ({
    gurmukhi: g, lexemeId, labelRaw: null, features: { headword: true, definition_id: definitionId }, frequency: null,
  }),
  row: (g: string, tags: string, extra: Record<string, unknown> = {}): FormsTableRow => ({
    gurmukhi: g,
    lexemeId,
    labelRaw: tags || null,
    features: { shackle_tags: tags ? tags.split(" ") : [], definition_id: definitionId, ...extra },
    frequency: null,
  }),
});
const adj = make(10, 1);
const noun = make(20, 2);
const verb = make(30, 3);

const names = (es: { gurmukhi: string }[]) => es.map((e) => e.gurmukhi);
const cell = (t: FormsTable, section: string, rowLabel: string, col: string) => {
  const s = t.sections.find((x) => x.title === section)!;
  const r = s.rows.find((x) => x.label === rowLabel)!;
  return names(r.cells[s.columns.indexOf(col)]);
};
const extra = (t: FormsTable, title: string) => names(t.extras.find((x) => x.title === title)?.entries ?? []);
const one = (rows: FormsTableRow[], current?: string) => buildFormsTables(rows, grammar, current)[0];

describe("adjective", () => {
  const t = one([
    adj.head("ਸਭੁ"),
    adj.row("ਸਭੋ", "emph.", { emphatic: true }),
    adj.row("ਸਭ", "fsd."),
    adj.row("ਸਭਾ", "fsd. emph.", { emphatic: true }),
    adj.row("ਸਭਿ", "pd."),
    adj.row("ਸਭਸੈ", "pr. so."),
    adj.row("ਸਭਸੈ", "pr. so.", { unmarked_in_script: true }),
    adj.row("ਸਭਨਾਂ", "po."),
    adj.row("ਸਭਤੈ", "sl."),
  ]);

  it("names the headword and its category", () => {
    expect([t.headword, t.category]).toEqual(["ਸਭੁ", "Adjective"]);
  });

  it("lays out masculine and feminine, singular and plural, by case", () => {
    const d = t.sections[0];
    expect(d.columns).toEqual(["ms", "mp", "fs", "fp"]);
    expect(d.columnGroups).toEqual([{ title: "Masculine", span: 2 }, { title: "Feminine", span: 2 }]);
    expect(cell(t, "Declension", "Direct", "ms")).toEqual(["ਸਭੁ"]);
    expect(cell(t, "Declension", "Direct", "mp")).toEqual(["ਸਭਿ"]);
    expect(cell(t, "Declension", "Direct", "fs")).toEqual(["ਸਭ", "ਸਭਾ"]);
    expect(cell(t, "Declension", "Direct", "fp")).toEqual([]);
    expect(cell(t, "Declension", "Oblique", "mp")).toEqual(["ਸਭਨਾਂ"]);
    expect(cell(t, "Declension", "Locative", "ms")).toEqual(["ਸਭਤੈ"]);
  });

  it("gives the pronominal oblique its own row, each spelling once", () => {
    expect(cell(t, "Declension", "Oblique (as pronoun)", "ms")).toEqual(["ਸਭਸੈ"]);
  });

  it("puts an emphatic form with no case under Emphatic", () => {
    expect(extra(t, "Emphatic")).toEqual(["ਸਭੋ"]);
  });

  it("says once that unmarked forms are shown as masculine", () => {
    expect(t.genderNote).toBe(true);
  });

  it("never mentions the nasal mark", () => {
    expect(JSON.stringify(t)).not.toMatch(/nasal/);
  });
});

describe("noun", () => {
  const t = one([
    noun.head("ਮਨੁ"),
    noun.row("ਮਨ", "so."),
    noun.row("ਮਨਿ", "sl."),
    noun.row("ਮਨਾ", "sv."),
    noun.row("ਮਨੋ", ""),
  ]);

  it("shows only the noun's own gender, with the headword as direct singular", () => {
    expect(t.category).toBe("Masculine noun");
    expect(t.sections[0].columns).toEqual(["ms", "mp"]);
    expect(t.sections[0].columnGroups).toEqual([{ title: "Masculine", span: 2 }]);
    expect(cell(t, "Declension", "Direct", "ms")).toEqual(["ਮਨੁ"]);
    expect(cell(t, "Declension", "Vocative", "ms")).toEqual(["ਮਨਾ"]);
    expect(t.genderNote).toBe(false);
  });

  it("lists a form with no label under Also recorded", () => {
    expect(extra(t, "Also recorded")).toEqual(["ਮਨੋ"]);
  });

  it("puts a feminine noun in the feminine columns", () => {
    const f = make(40, 4);
    const t2 = one([f.head("ਬਾਣੀ"), f.row("ਬਾਣੀਆ", "pd.")]);
    expect(cell(t2, "Declension", "Direct", "fs")).toEqual(["ਬਾਣੀ"]);
    expect(cell(t2, "Declension", "Direct", "fp")).toEqual(["ਬਾਣੀਆ"]);
  });
});

describe("verb", () => {
  const t = one(
    [
      verb.head("ਹੋਇ"),
      verb.row("ਹੋਵੈ", "pres. 3s."),
      verb.row("ਹੋਵਹਿ", "pres. 3p.", { unmarked_in_script: true }),
      verb.row("ਹੋਸੀ", "fut. 3s."),
      verb.row("ਹੋਗ", "fut. 3s. f."),
      verb.row("ਹੋਆ", "pp."),
      verb.row("ਹੋਈ", "pp. fsd."),
      verb.row("ਹੋਏ", "pp. mpd."),
      verb.row("ਭਏ", "pp. msl."),
      verb.row("ਹੋਤਉ", "pres. ptc."),
      verb.row("ਹੋਇਮੁ", "pp. msd. + 1s. suf."),
      verb.row("ਸਾ", "3p. f."),
    ],
    "ਹੋਵੈ",
  );

  it("gives each tense its own person by number table", () => {
    expect(t.category).toBe("Intransitive verb");
    expect(cell(t, "Present", "3rd person", "s")).toEqual(["ਹੋਵੈ"]);
    expect(cell(t, "Present", "3rd person", "p")).toEqual(["ਹੋਵਹਿ"]);
    expect(cell(t, "Present", "1st person", "s")).toEqual([]);
    expect(cell(t, "Future", "3rd person", "s")).toEqual(["ਹੋਸੀ"]);
  });

  it("adds feminine columns only to a tense that records a feminine form", () => {
    expect(t.sections.find((s) => s.title === "Present")!.columns).toEqual(["s", "p"]);
    expect(cell(t, "Future", "3rd person", "fs")).toEqual(["ਹੋਗ"]);
  });

  it("lays participles out by gender and number, with other cases as rows", () => {
    expect(cell(t, "Participles", "Past", "ms")).toEqual(["ਹੋਆ"]);
    expect(cell(t, "Participles", "Past", "fs")).toEqual(["ਹੋਈ"]);
    expect(cell(t, "Participles", "Past", "mp")).toEqual(["ਹੋਏ"]);
    expect(cell(t, "Participles", "Past, locative", "ms")).toEqual(["ਭਏ"]);
    expect(cell(t, "Participles", "Present", "ms")).toEqual(["ਹੋਤਉ"]);
  });

  it("puts the headword in the absolutive", () => {
    expect(cell(t, "Other verb forms", "Absolutive", "forms")).toEqual(["ਹੋਇ"]);
  });

  it("keeps suffixed and unplaceable forms in their own lists", () => {
    expect(extra(t, "With pronominal suffix")).toEqual(["ਹੋਇਮੁ"]);
    expect(extra(t, "Also recorded")).toEqual(["ਸਾ"]);
  });

  it("marks the word the page is showing", () => {
    const e = t.sections.find((s) => s.title === "Present")!.rows[2].cells[0][0];
    expect(e.current).toBe(true);
  });
});

describe("general", () => {
  it("builds one table per lexeme", () => {
    const ts = buildFormsTables([noun.head("ਮਨੁ"), noun.row("ਮਨਿ", "sl."), verb.head("ਮੰਨਿ"), verb.row("ਮੰਨੈ", "pres. 3s.")], grammar);
    expect(ts.map((t) => t.headword)).toEqual(["ਮਨੁ", "ਮੰਨਿ"]);
  });

  it("keeps detail for hover only and flags doubt", () => {
    const t = one([verb.row("ਹੋਵਈ", "ext. imp. 3s.?", { extended: true, context: ["r"] })]);
    const e = t.sections.find((s) => s.title === "Imperative")!.rows[2].cells[0][0];
    expect(e.details).toEqual(expect.arrayContaining(["extended", "only in rhyme"]));
    expect(e.doubtful).toBe(true);
  });

  it("has no grid when only the headword is placeable", () => {
    expect(one([noun.head("ਮਨੁ"), noun.row("ਮਨੋ", "")]).hasGrid).toBe(false);
    expect(one([noun.head("ਮਨੁ"), noun.row("ਮਨਿ", "sl.")]).hasGrid).toBe(true);
  });

  it("does not guess a slot for a headword of another part of speech", () => {
    const t = one([make(50, 99).head("ਸਾ"), make(50, 99).row("ਤਿਸੁ", "so.")]);
    expect(cell(t, "Declension", "Direct", "s")).toEqual([]);
    expect(t.headword).toBe("ਸਾ");
  });
});
