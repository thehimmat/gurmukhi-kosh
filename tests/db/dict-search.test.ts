/**
 * Migration 103: the dictionary search RPCs behind the Kosh MCP server (app/mcp/[token]).
 *
 * dict_search finds entries by headword (exact → prefix → fold) or by text, across both layers:
 * `definitions` (word-linked senses, where the Mahan Kosh lives) and `dict_entries` (every entry a
 * dictionary prints). dict_entry returns one entry whole, dict_lookup_word every dictionary's
 * entries for a corpus word, dict_source_list what is loaded. Only the service role may call them:
 * the MCP server is the curator's own tool, so it sees curator-only sources too.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";
import { dictEntriesLoadSql, type DictEntry } from "../../pipeline/shared/dict-entries";
import { foldGurmukhi } from "../../lib/gurmukhi-fold";

type Hit = { ref: string; source_code: string; headword: string; match: string; snippet: string };

let db: PGlite;

async function asService<T>(sql: string, params: unknown[] = []): Promise<T[]> {
  await db.exec("set role service_role");
  try {
    return (await db.query<T>(sql, params)).rows;
  } finally {
    await db.exec("reset role");
  }
}

const search = (q: string, opts: { sources?: string[] | null; mode?: string; limit?: number } = {}) =>
  asService<Hit>("select * from dict_search($1, $2, $3, $4, $5)", [
    q,
    foldGurmukhi(q),
    opts.sources ?? null,
    opts.mode ?? "headword",
    opts.limit ?? 20,
  ]);

const gur = (ref: string, headword: string, body: string): DictEntry => ({
  entry_ref: ref,
  headword_native: headword,
  script: "gurmukhi",
  headword_gurmukhi: headword,
  body_raw: body,
});

beforeAll(async () => {
  db = await freshDb();
  const words: Array<[number, string]> = [
    [9201, "ਨਾਮ"],
    [9202, "ਨਾਮੁ"],
    [9203, "ਨਾਮਿ"],
    [9204, "ਨਾਮਦੇਵ"],
    [9205, "ਗੁਣ"],
  ];
  for (const [id, g] of words) {
    await db.query("insert into words (id, gurmukhi, search_fold) values ($1, $2, $3)", [id, g, foldGurmukhi(g)]);
  }
  const mk = `(select id from dict_sources where code = 'mahan_kosh')`;
  // ਨਾਮ: two senses, linked from two corpus spellings (the same senses twice).
  for (const w of [9201, 9202]) {
    await db.exec(`insert into definitions (word_id, dict_source_id, entry_gurmukhi, sense_number, definition_text, definition_en) values
      (${w}, ${mk}, 'ਨਾਮ', 1, 'ਸੰਗ੍ਯਾ- ਸੰਸਾ ਦਾ ਬੋਧ ਕਰਾਉਣ ਵਾਲਾ ਸ਼ਬਦ', null),
      (${w}, ${mk}, 'ਨਾਮ', 2, 'ਕਰਤਾਰ ਦਾ ਨਾਮ, ਸਿਮਰਨ', 'the Divine Name')`);
  }
  await db.exec(`insert into definitions (word_id, dict_source_id, entry_gurmukhi, sense_number, definition_text) values
    (9204, ${mk}, 'ਨਾਮਦੇਵ', 1, 'ਇੱਕ ਪ੍ਰਸਿੱਧ ਭਗਤ'),
    (9205, ${mk}, 'ਗੁਣ', 1, 'ਸਿਫ਼ਤ, ਖ਼ੂਬੀ')`);
  // Curator-only: SikhRI entries (dict_entries layer).
  for (const s of dictEntriesLoadSql("sikhri", [
    gur("sikhri:wn1", "ਨਾਮੁ", "name; the Divine Name"),
    gur("sikhri:wn2", "ਅਲਖੁ", "unseeable, beyond description"),
    { ...gur("sikhri:wn3", "100%_off", "a headword with LIKE metacharacters"), headword_gurmukhi: null, script: "latin" },
  ]).statements)
    await db.exec(s);
  await db.exec("select link_dict_entries('sikhri')");
}, 60_000);

describe("dict_search: headwords", () => {
  it("ranks an exact headword first, then prefixes", async () => {
    const hits = await search("ਨਾਮ");
    expect(hits[0]).toMatchObject({ ref: "def:mahan_kosh:ਨਾਮ", source_code: "mahan_kosh", headword: "ਨਾਮ", match: "exact" });
    const refs = hits.map((h) => h.ref);
    expect(refs).toContain("def:mahan_kosh:ਨਾਮਦੇਵ");
    expect(refs).toContain("sikhri:wn1");
    expect(hits.find((h) => h.ref === "def:mahan_kosh:ਨਾਮਦੇਵ")?.match).toBe("prefix");
  });

  it("lists a definitions-layer headword once, however many words link to it", async () => {
    const hits = await search("ਨਾਮ");
    expect(hits.filter((h) => h.ref === "def:mahan_kosh:ਨਾਮ")).toHaveLength(1);
    expect(hits.find((h) => h.ref === "def:mahan_kosh:ਨਾਮ")?.snippet).toContain("ਸੰਗ੍ਯਾ");
  });

  it("finds spelling variants through the fold", async () => {
    // ਗੁਨ folds with ਗੁਣ (retroflex → dental).
    const hits = await search("ਗੁਨ");
    expect(hits[0]).toMatchObject({ ref: "def:mahan_kosh:ਗੁਣ", match: "fold" });
  });

  it("filters by source", async () => {
    const hits = await search("ਨਾਮ", { sources: ["sikhri"] });
    expect(hits.map((h) => h.source_code)).toEqual(["sikhri"]);
  });

  it("honours the limit", async () => {
    expect(await search("ਨਾਮ", { limit: 1 })).toHaveLength(1);
  });

  it("treats LIKE metacharacters in the query literally", async () => {
    expect((await search("100%")).map((h) => h.ref)).toEqual(["sikhri:wn3"]);
    expect(await search("%")).toEqual([]);
  });
});

describe("dict_search: text", () => {
  it("searches the entry text, Gurmukhi and English, with a snippet around the match", async () => {
    const pa = await search("ਭਗਤ", { mode: "text" });
    expect(pa.map((h) => h.ref)).toEqual(["def:mahan_kosh:ਨਾਮਦੇਵ"]);
    expect(pa[0]).toMatchObject({ match: "text" });
    expect(pa[0].snippet).toContain("ਭਗਤ");

    const en = (await search("divine name", { mode: "text" })).map((h) => h.ref).sort();
    expect(en).toEqual(["def:mahan_kosh:ਨਾਮ", "sikhri:wn1"]);
  });
});

describe("dict_entry", () => {
  type Entry = Record<string, unknown> & { senses?: Array<Record<string, unknown>> };
  const entry = async (ref: string) =>
    (await asService<{ e: Entry | null }>("select dict_entry($1) as e", [ref]))[0].e;

  it("returns a definitions-layer entry with its senses once each, in order, and the words it covers", async () => {
    const e = await entry("def:mahan_kosh:ਨਾਮ");
    expect(e).toMatchObject({ ref: "def:mahan_kosh:ਨਾਮ", layer: "definitions", headword: "ਨਾਮ" });
    expect(e!.source).toMatchObject({ code: "mahan_kosh" });
    expect(e!.senses!.map((s) => s.sense)).toEqual([1, 2]);
    expect(e!.senses![1]).toMatchObject({ text: "ਕਰਤਾਰ ਦਾ ਨਾਮ, ਸਿਮਰਨ", en: "the Divine Name" });
    expect([...(e!.words as string[])].sort()).toEqual(["ਨਾਮ", "ਨਾਮੁ"]);
  });

  it("returns a dict_entries entry with its body and linked words", async () => {
    const e = await entry("sikhri:wn1");
    expect(e).toMatchObject({ ref: "sikhri:wn1", layer: "entries", headword: "ਨਾਮੁ", body: "name; the Divine Name" });
    // Each linked corpus word with how it was matched; the exact spelling first.
    const words = e!.words as Array<{ word: string; match: string }>;
    expect(words[0]).toMatchObject({ word: "ਨਾਮੁ", match: "exact" });
    expect(words.slice(1).every((w) => w.match !== "exact")).toBe(true);
  });

  it("returns null for an unknown ref", async () => {
    expect(await entry("def:mahan_kosh:ਨਹੀਂ")).toBeNull();
    expect(await entry("sikhri:nope")).toBeNull();
  });
});

describe("dict_lookup_word", () => {
  it("gathers every dictionary's entries for a corpus spelling", async () => {
    const [{ r }] = await asService<{ r: Record<string, unknown> }>("select dict_lookup_word($1, null) as r", ["ਨਾਮੁ"]);
    expect(r.word).toBe("ਨਾਮੁ");
    const refs = (r.entries as Array<{ ref: string }>).map((e) => e.ref).sort();
    expect(refs).toEqual(["def:mahan_kosh:ਨਾਮ", "sikhri:wn1"]);
  });

  it("returns null for a spelling not in the corpus", async () => {
    const [{ r }] = await asService<{ r: unknown }>("select dict_lookup_word($1, null) as r", ["ਅਲਖੁ"]);
    expect(r).toBeNull();
  });
});

describe("dict_source_list", () => {
  it("lists each dictionary with its visibility and how many entries are loaded", async () => {
    const rows = await asService<{ code: string; visibility: string; entries: number }>(
      "select code, visibility, entries::int from dict_source_list()",
    );
    expect(rows.find((r) => r.code === "mahan_kosh")).toMatchObject({ visibility: "public", entries: 3 });
    expect(rows.find((r) => r.code === "sikhri")).toMatchObject({ visibility: "curator", entries: 3 });
  });
});

describe("access", () => {
  it("is the service role's alone", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      try {
        await expect(db.query("select * from dict_search('ਨਾਮ', null, null, 'headword', 5)")).rejects.toThrow(/permission denied/);
        await expect(db.query("select dict_entry('sikhri:wn1')")).rejects.toThrow(/permission denied/);
        await expect(db.query("select dict_lookup_word('ਨਾਮੁ', null)")).rejects.toThrow(/permission denied/);
        await expect(db.query("select * from dict_source_list()")).rejects.toThrow(/permission denied/);
      } finally {
        await db.exec("reset role");
      }
    }
  });
});
