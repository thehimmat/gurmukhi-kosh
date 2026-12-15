import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import FormsTables from "../components/word/FormsTable";
import { buildFormsTables } from "../lib/forms-table";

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
