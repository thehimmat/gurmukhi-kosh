/**
 * The loader's rows (pipeline/graph/rows.ts) go into migration 097's tables as they are, and a
 * reload with corrected text keeps the passage ids. Then the tagger (098) finds the seeded concepts
 * (099) in them. Writes as the loader does: upsert by id, anchors replaced.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";
import { buildRows } from "../../pipeline/graph/rows";
import { KATHA_PASSAGES, KATHA_SOURCE } from "../fixtures/graph-passage-file";

const COLUMNS = {
  kg_sources: ["source_id", "kind", "person", "work", "title", "date", "date_basis", "edition", "school", "language", "tier", "raw", "pipeline"],
  kg_passages: ["passage_id", "source_id", "ord", "tier", "language", "label", "locator", "text", "text_hash", "translation_of", "notes", "confidence", "sentences", "apparatus"],
  kg_anchors: ["passage_id", "ord", "part", "relation", "kind", "text", "citation", "external_id", "line_ref", "match"],
} as const;
const JSON_COLUMNS = new Set(["raw", "pipeline", "locator", "notes", "confidence", "sentences", "apparatus", "match"]);

async function upsert(db: PGlite, table: keyof typeof COLUMNS, key: string | null, rows: object[]) {
  const cols = COLUMNS[table];
  for (const row of rows as Record<string, unknown>[]) {
    expect(Object.keys(row).sort(), table).toEqual([...cols].sort());
    const values = cols.map((c) => (JSON_COLUMNS.has(c) && row[c] !== null ? JSON.stringify(row[c]) : row[c]));
    const set = cols.filter((c) => c !== key).map((c) => `${c} = excluded.${c}`).join(", ");
    await db.query(
      `insert into ${table} (${cols.join(", ")}) values (${cols.map((_, i) => `$${i + 1}`).join(", ")})` +
        (key ? ` on conflict (${key}) do update set ${set}` : ""),
      values,
    );
  }
}

async function load(db: PGlite, passages = KATHA_PASSAGES) {
  const rows = buildRows(KATHA_SOURCE, passages, (t) => (t === "shabados:AAA1" ? "b7k2qp" : null));
  await upsert(db, "kg_sources", "source_id", [rows.source]);
  await upsert(db, "kg_passages", "passage_id", rows.passages);
  await db.query("delete from kg_anchors where passage_id = any($1)", [rows.passages.map((p) => p.passage_id)]);
  await upsert(db, "kg_anchors", null, rows.anchors);
  return (await db.query<{ n: number }>("select kg_tag_mentions($1) as n", [KATHA_SOURCE.source_id])).rows[0].n;
}

let db: PGlite;
beforeAll(async () => {
  db = await freshDb();
  await db.exec(`insert into words (gurmukhi) values ('ਹੁਕਮਿ'), ('ਹਉਮੈ');
                 insert into line_refs (ref) values ('b7k2qp');
                 -- 099 links the spellings that exist when it runs; these words came after it.
                 insert into kg_lexeme_concepts (word_id, concept_id, provenance)
                   select w.id, c.id, 'ai_draft' from words w join kg_concepts c
                     on (w.gurmukhi = 'ਹੁਕਮਿ' and c.slug = 'hukam') or (w.gurmukhi = 'ਹਉਮੈ' and c.slug = 'haumai');`);
}, 120_000);

describe("loading a passage file into the graph", () => {
  it("loads the rows as built, and tags the seeded concepts in the original passage", async () => {
    expect(await load(db)).toBe(2);
    const { rows } = await db.query<{ slug: string }>(
      `select c.slug from kg_mentions m join kg_concepts c on c.id = m.concept_id order by c.slug`,
    );
    expect(rows.map((r) => r.slug)).toEqual(["haumai", "hukam"]);
    const { rows: anchors } = await db.query<{ external_id: string | null; line_ref: string | null }>(
      "select external_id, line_ref from kg_anchors order by ord, part",
    );
    expect(anchors).toEqual([
      { external_id: "shabados:AAA1", line_ref: "b7k2qp" },
      { external_id: "shabados:AAA2", line_ref: null },
      { external_id: null, line_ref: null },
    ]);
  });

  it("reloads a corrected passage under the same id, keeping its old wording and its mentions", async () => {
    const corrected = KATHA_PASSAGES.map((p) =>
      p.tier === "commentary" ? { ...p, text: p.text.replace("ਦਾਰੂ", "ਇਲਾਜ"), text_hash: "000000000009" } : p,
    );
    expect(await load(db, corrected)).toBe(0);
    const { rows } = await db.query<{ n: number }>("select count(*)::int as n from kg_passages");
    expect(rows[0].n).toBe(2);
    const { rows: history } = await db.query<{ text_hash: string }>("select text_hash from kg_passage_history");
    expect(history).toEqual([{ text_hash: "000000000001" }]);
    const { rows: mentions } = await db.query<{ n: number }>("select count(*)::int as n from kg_mentions");
    expect(mentions[0].n).toBe(2);
    const { rows: anchors } = await db.query<{ n: number }>("select count(*)::int as n from kg_anchors");
    expect(anchors[0].n).toBe(3);
  });
});
