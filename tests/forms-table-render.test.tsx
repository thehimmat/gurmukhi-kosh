import { describe, it, expect } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import FormsTable from "../components/word/FormsTable";
import { buildFormsTable } from "../lib/forms-table";

// Server-render smoke test: the table markup for a small verb, no browser needed.
describe("FormsTable render", () => {
  const model = buildFormsTable(
    [
      { gurmukhi: "ਹੋਇ", labelRaw: null, features: { headword: true }, frequency: null },
      { gurmukhi: "ਹੋਵੈ", labelRaw: "pres. 3s.", features: { shackle_tags: ["pres.", "3s."] }, frequency: 245 },
      { gurmukhi: "ਹੋਈ", labelRaw: "pres. 3s.", features: { shackle_tags: ["pres.", "3s."] }, frequency: 30 },
      { gurmukhi: "ਹੋਆ", labelRaw: "pp.", features: { shackle_tags: ["pp."] }, frequency: 90 },
    ],
    "ਹੋਵੈ",
  );
  const html = renderToStaticMarkup(createElement(FormsTable, { model }));

  it("renders the toggle, stem, one comma-joined cell, and hides empty slots by default", () => {
    expect(html).toContain("Encountered forms");
    expect(html).toContain("All slots");
    expect(html).toContain("Stem (headword)");
    expect(html).toMatch(/ਹੋਵੈ<\/a><\/span><\/span><span>, <span[^>]*><a[^>]*>ਹੋਈ/);
    expect(html).toContain("Past participle");
    expect(html).not.toContain("Infinitive");
    expect(html).not.toContain("1st sg.");
  });
});
