import { describe, it, expect } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { buildRows, language, parsePassageFile } from "../pipeline/graph/rows";
import { KATHA_PASSAGES, KATHA_SOURCE } from "./fixtures/graph-passage-file";
import { lineKey, parseCanon, placeLine, where } from "../pipeline/graph/line-refs";
import { findPassageFiles, loadEach } from "../pipeline/graph/load";

describe("passage file rows", () => {
  it("maps the katha pipeline's language codes to Kosh language varieties, and passes scan codes through", () => {
    expect(language("katha", "pa")).toBe("modern_panjabi");
    expect(language("katha", "en")).toBe("english");
    expect(language("katha", "xx")).toBeNull();
    expect(language("scan", "braj")).toBe("braj");
    expect(language("scan", "en")).toBe("english"); // the scan emitter's translation passages
    expect(language("scan", null)).toBeNull();
  });

  it("builds the source row, naming the speaker or author as the person", () => {
    const { source } = buildRows(KATHA_SOURCE, KATHA_PASSAGES);
    expect(source).toMatchObject({
      source_id: "katha:aaaabbbbcccc", kind: "katha", person: "maskeen", date: "1992-08-18", date_basis: "filename",
      language: "modern_panjabi", tier: "commentary",
    });
    const scan = buildRows({ ...KATHA_SOURCE, source_id: "scan:x", kind: "scan", speaker: null, author: "ਭਾਈ ਸੰਤੋਖ ਸਿੰਘ", language: "braj", date: null }, []);
    expect(scan.source).toMatchObject({ person: "ਭਾਈ ਸੰਤੋਖ ਸਿੰਘ", language: "braj", date: null, date_basis: null });
  });

  it("puts originals before translations, so a translation's original is loaded first", () => {
    const { passages } = buildRows(KATHA_SOURCE, KATHA_PASSAGES);
    expect(passages.map((p) => p.tier)).toEqual(["commentary", "translation"]);
    expect(passages[0]).toMatchObject({ ord: 0, language: "modern_panjabi", notes: ["editor note"], translation_of: null });
  });

  it("writes one anchor row per target, in order, and one row for an unlinked quote", () => {
    const { anchors } = buildRows(KATHA_SOURCE, KATHA_PASSAGES, (t) => (t === "shabados:AAA1" ? "b7k2qp" : null));
    expect(anchors.map((a) => [a.ord, a.part, a.external_id, a.line_ref])).toEqual([
      [0, 0, "shabados:AAA1", "b7k2qp"],
      [0, 1, "shabados:AAA2", null],
      [1, 0, null, null],
    ]);
  });

  it("refuses a passage that belongs to another source, and an unknown schema version", () => {
    const src = JSON.stringify(KATHA_SOURCE);
    const other = JSON.stringify({ ...KATHA_PASSAGES[1], source_id: "katha:other" });
    expect(() => parsePassageFile(src, other)).toThrow(/belongs to katha:other/);
    expect(() => parsePassageFile(JSON.stringify({ ...KATHA_SOURCE, schema_version: 2 }), "")).toThrow(/schema_version/);
  });
});

describe("text the database cannot hold", () => {
  it("drops NUL characters from every string, keeps the rest, and counts them (#484)", () => {
    const bad = { ...KATHA_PASSAGES[0], text: "ਹੁਕਮਿ\u0004\u0000 ਰਜਾਈ\u0000", sentences: [{ text: "ਹ\u0000ਉ" }] };
    const parsed = parsePassageFile(JSON.stringify(KATHA_SOURCE), JSON.stringify(bad));
    expect(parsed.passages[0].text).toBe("ਹੁਕਮਿ\u0004 ਰਜਾਈ");
    expect(parsed.passages[0].sentences).toEqual([{ text: "ਹਉ" }]);
    expect(parsed.nulsDropped).toBe(3);
  });
});

describe("placing ShabadOS lines on Kosh lines", () => {
  const canon = parseCanon(
    [
      { id: "AAA1", gur: "ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ; ਨਾਨਕ ਲਿਖਿਆ ਨਾਲਿ ॥੧॥", src: "SSA2", page: 1 },
      { id: "BBB1", gur: "ਸਰਬਲੋਹ ਕੀ ਤੁਕ", src: "SBGS", page: 9 },
      { id: "CCC1", gur: "ਵਾਰ ਦੀ ਤੁਕ", src: "VGRG", page: null },
    ].map((r) => JSON.stringify(r)).join("\n"),
  );

  it("ignores spacing, vishraams and numerals, and treats the two half-ha spellings as one", () => {
    expect(lineKey("ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ; ਨਾਨਕ ਲਿਖਿਆ ਨਾਲਿ ॥੧॥")).toBe(lineKey("ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ ਨਾਨਕ ਲਿਖਿਆ ਨਾਲਿ ॥"));
    expect(lineKey("ਜਿਨੑ")).toBe(lineKey("ਜਿਨ੍ਹ"));
    expect(lineKey("ਫੇਰਨੑਿ ਸਿਰ")).toBe(lineKey("ਫੇਰਨਿੑ ਸਿਰ")); // half-ha before or after the sihari
  });

  it("knows where to look for a line the Kosh holds, and gives up on a corpus it does not", () => {
    expect(where("shabados:AAA1", canon)).toMatchObject({ source: "sggs_banidb_v2", ang: 1 });
    expect(where("shabados:BBB1", canon)).toBeNull();
    expect(where("shabados:CCC1", canon)).toBeNull(); // ShabadOS gives the Vaaran no page
    expect(where("shabados:ZZZ9", canon)).toBeNull();
    expect(where("banidb:1", canon)).toBeNull();
  });

  it("places a line only when exactly one Kosh line on the ang has its text", () => {
    const key = where("shabados:AAA1", canon)!.key;
    expect(placeLine(key, [{ ref: "b7k2qp", gurmukhi: "ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ ਨਾਨਕ ਲਿਖਿਆ ਨਾਲਿ ॥੧॥" }, { ref: "c0000a", gurmukhi: "ਹੋਰ" }])).toBe("b7k2qp");
    expect(placeLine(key, [{ ref: "c0000a", gurmukhi: "ਹੋਰ" }])).toBeNull();
    expect(placeLine(key, [{ ref: "a", gurmukhi: "ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ ਨਾਨਕ ਲਿਖਿਆ ਨਾਲਿ" }, { ref: "b", gurmukhi: "ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ ਨਾਨਕ ਲਿਖਿਆ ਨਾਲਿ" }])).toBeNull();
  });

  it("places a line the Kosh holds inside a longer line, when only one line holds it", () => {
    const key = where("shabados:AAA1", canon)!.key;
    const joined = { ref: "j0000a", gurmukhi: "ਸੋਚੈ ਸੋਚਿ ਨ ਹੋਵਈ ॥ ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ ਨਾਨਕ ਲਿਖਿਆ ਨਾਲਿ ॥੧॥" };
    expect(placeLine(key, [joined, { ref: "c0000a", gurmukhi: "ਹੋਰ" }])).toBe("j0000a");
    expect(placeLine(key, [joined, { ...joined, ref: "k0000a" }])).toBeNull();
    expect(placeLine(lineKey("ਨਾਨਕ"), [joined])).toBeNull(); // too short to trust inside a line
  });
});

describe("finding passage files", () => {
  it("accepts one passage file or a folder of them, in name order", () => {
    const root = mkdtempSync(join(tmpdir(), "kg-"));
    for (const name of ["b", "a"]) {
      mkdirSync(join(root, name));
      writeFileSync(join(root, name, "source.json"), "{}");
    }
    mkdirSync(join(root, "not-one"));
    expect(findPassageFiles([root])).toEqual([join(root, "a"), join(root, "b")]);
    expect(findPassageFiles([join(root, "b")])).toEqual([join(root, "b")]);
  });
});

describe("loading several passage files", () => {
  it("goes on past a source that fails, and returns every failure (#484)", async () => {
    const loaded: string[] = [];
    const failures = await loadEach(["a", "b", "c"], async (dir) => {
      if (dir === "b") throw new Error("kg_passages: bad input");
      loaded.push(dir);
    });
    expect(loaded).toEqual(["a", "c"]);
    expect(failures).toEqual(["b: kg_passages: bad input"]);
  });
});
