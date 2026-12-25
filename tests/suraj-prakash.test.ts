/**
 * Suraj Prakash rows from extract.py's items. The fixtures are made up: the typed text itself is
 * rights-pending and is not quoted here (README.md, Private tests).
 */
import { describe, it, expect } from "vitest";
import { ANSHU_TOTAL, SURAJ_SHABAD_BASE, rowText, shabadId, toLines, wordText, type Anshu, type Item } from "../pipeline/suraj-prakash/lines";
import { tokenize } from "../lib/tokenizer";

const item = (k: Item["k"], t: string, num?: number): Item => ({ k, t, pg: 1, num });

describe("shabadId", () => {
  it("numbers the 1,281 aṇshū in the work's order", () => {
    expect(ANSHU_TOTAL).toBe(1281);
    expect(shabadId("NP1", 1)).toBe(SURAJ_SHABAD_BASE + 1);
    expect(shabadId("NP2", 1)).toBe(SURAJ_SHABAD_BASE + 74);
    expect(shabadId("R1", 1)).toBe(SURAJ_SHABAD_BASE + 131);
    expect(shabadId("A2", 36)).toBe(SURAJ_SHABAD_BASE + 1281);
  });

  it("refuses an aṇshū or section that doesn't exist", () => {
    expect(() => shabadId("A2", 37)).toThrow(/no aṇshū 37/);
    expect(() => shabadId("R13", 1)).toThrow(/no section/);
  });
});

describe("rowText", () => {
  it("ends a tuk in ॥, or in its verse number", () => {
    expect(rowText(item("tuk", "ਪ੍ਰਥਮ ਤੁਕ"))).toBe("ਪ੍ਰਥਮ ਤੁਕ ॥");
    expect(rowText(item("tuk", "ਦੂਸਰ ਤੁਕ", 12))).toBe("ਦੂਸਰ ਤੁਕ ॥੧੨॥");
  });

  it("writes labels as rows, and keeps a quotation's own numbers", () => {
    expect(rowText(item("label", "ਦੋਹਰਾ"))).toBe("ਦੋਹਰਾ ॥");
    expect(rowText(item("speaker", "ਬਾਕ:"))).toBe("ਬਾਕ ॥");
    expect(rowText(item("quote", "ਇਕ ਤੁਕ॥੪॥੧॥"))).toBe("ਇਕ ਤੁਕ ॥੪॥੧॥");
    expect(rowText(item("quote", "ਇਕ ਤੁਕ।"))).toBe("ਇਕ ਤੁਕ ॥");
  });

  it("precomposes nukta letters, as the other corpora have them", () => {
    expect(rowText(item("tuk", "ਸ\u0A3Cਬਦ"))).toBe("\u0A36ਬਦ ॥");
  });
});

describe("toLines", () => {
  const work: Anshu[] = [
    { sec: "R1", n: 1, pg: 1, items: [
      item("heading", "੧. [ਸੰਪਾਦਕ ਦਾ ਸਿਰਲੇਖ]"), item("label", "ਚੌਪਈ"), item("tuk", "ਪਹਿਲੀ"), item("note", "¹ਅਰਥ।"),
      item("label", "ਚੌਪਈ"), item("label", "ਚੌਪਈ"), item("tuk", "ਦੂਜੀ", 1), item("interpolated", "ਵਾਧੂ"), item("colophon", "ਇਤਿ ॥੧॥"),
    ] },
    { sec: "R1", n: 2, pg: 2, items: [item("tuk", "ਤੀਜੀ", 1)] },
  ];

  it("keeps the poem and leaves out titles, commentary and interpolated verses", () => {
    expect(toLines(work).map((l) => l.gurmukhi)).toEqual(["ਚੌਪਈ ॥", "ਪਹਿਲੀ ॥", "ਚੌਪਈ ॥", "ਦੂਜੀ ॥੧॥", "ਇਤਿ ॥੧॥", "ਤੀਜੀ ॥੧॥"]);
  });

  it("numbers rows through the work and gives each aṇshū its shabad", () => {
    const lines = toLines(work);
    expect(lines.map((l) => l.verse_id)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(lines.map((l) => l.shabad_id)).toEqual([...Array(5).fill(shabadId("R1", 1)), shabadId("R1", 2)]);
  });
});

it("counts words without quotation marks and thought-dashes", () => {
  expect(tokenize(wordText("‘ਸੁਨਹੁ ਮੀਤ! -ਮਨ ਮਾਂਹਿ-’ ॥੩॥"))).toEqual(["ਸੁਨਹੁ", "ਮੀਤ", "ਮਨ", "ਮਾਂਹਿ"]);
});
