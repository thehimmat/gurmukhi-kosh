/**
 * Migration 108: kin claims join the family the graph already has, and places can be marked uncertain.
 *
 *   kg_load_bundle   after a kin claim, its union folds into an existing live union holding all its
 *                    members and children (kg_fold_union), keeping the claim's source and passage.
 *   kg_union_live    follows merged_into to the union a merged one lives in.
 *   kg_places        precision 'uncertain'.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

const SRC = "katha:33b0666bd316";
const P0 = `${SRC}#00000`;

const ref = (slug: string, label: string, english: string) => ({ slug, type: "person", label, english });
const HARGOBIND = ref("guru-hargobind", "ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ", "Guru Hargobind");
const NANAKI = ref("mata-nanaki", "ਮਾਤਾ ਨਾਨਕੀ", "Mata Nanaki");
const TEGH = ref("guru-tegh-bahadur", "ਗੁਰੂ ਤੇਗ ਬਹਾਦਰ", "Guru Tegh Bahadur");
const NEWSON = ref("new-son", "ਨਵਾਂ ਪੁੱਤਰ", "New Son");
const KHEM = ref("khem-kaur", "ਖੇਮ ਕੌਰ", "Khem Kaur");

let seq = 0;
const kin = (subject_ref: object, relation: string, object_ref: object) =>
  ({ claim_id: `c${(++seq).toString().padStart(11, "0")}`, kind: "kin", passage_id: P0, subject_ref, relation, object_ref,
     evidence: "e", flags: [], notes: "" });
const header = { bundle_version: 1, run_id: "suraj-fold", source_id: SRC, extractor: "kg-extract 0.1", model: "claude" };

let db: PGlite;
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];
const n = async (sql: string, params: unknown[] = []) => (await one<{ n: number }>(`select count(*)::int as n from ${sql}`, params)).n;
const unionOf = (key: string) => one<{ id: number; merged_into: number | null }>("select id, merged_into from kg_unions where key = $1", [key]);

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`
    insert into kg_sources (source_id, kind, title, tier) values ('${SRC}', 'katha', 'Suraj Podcast', 'commentary');
    insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash) values
      ('${P0}', '${SRC}', 0, 'commentary', '{"start_ms":0}', 'p0', 'ccccccccccc0');
  `);
  await one("select kg_load_bundle($1::jsonb, $2::jsonb) as r", [JSON.stringify(header), JSON.stringify([
    kin(TEGH, "son of", HARGOBIND),              // the seed already has Hargobind + Nanaki → Tegh Bahadur
    kin(HARGOBIND, "husband of", NANAKI),        // and that marriage
    kin(NEWSON, "son of", HARGOBIND),            // a child no union has: keeps its own union
    kin(KHEM, "wife of", NEWSON),
  ])]);
}, 120_000);

describe("108 folding kin claims into the family", () => {
  it("folds a child's claim into the seed union that already has the parent and child, keeping its source", async () => {
    const seed = await unionOf("hargobind-nanaki");
    const made = await unionOf("parents-of-guru-tegh-bahadur");
    expect(made.merged_into).toBe(seed.id);
    expect(await n(`kg_union_children c join kg_concepts p on p.id = c.child_id
                    where c.union_id = $1 and p.slug = 'guru-tegh-bahadur' and c.source_id = $2`, [seed.id, SRC])).toBe(1);
  });

  it("folds a marriage claim into the existing union of the same two people", async () => {
    expect((await unionOf("union-guru-hargobind-mata-nanaki")).merged_into).toBe((await unionOf("hargobind-nanaki")).id);
  });

  it("keeps a union of its own when it names someone no union has yet", async () => {
    expect((await unionOf("parents-of-new-son")).merged_into).toBeNull();
    expect((await unionOf("union-khem-kaur-new-son")).merged_into).toBeNull();
  });

  it("writes a reloaded claim into the union it was folded into, not the old one", async () => {
    await one("select kg_load_bundle($1::jsonb, $2::jsonb) as r",
      [JSON.stringify({ ...header, run_id: "suraj-fold-2" }), JSON.stringify([kin(TEGH, "son of", HARGOBIND)])]);
    const made = await unionOf("parents-of-guru-tegh-bahadur");
    expect(await n("kg_union_children where union_id = $1", [made.id])).toBe(0);
  });

  it("follows merged unions to the live one", async () => {
    const made = await unionOf("parents-of-guru-tegh-bahadur");
    expect((await one<{ v: number }>("select kg_union_live($1) as v", [made.id])).v).toBe((await unionOf("hargobind-nanaki")).id);
  });

  it("keeps the fold functions from anon", async () => {
    await db.exec("set role anon");
    try {
      await expect(db.query("select kg_fold_union(1)")).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("reset role");
    }
  });
});

describe("108 uncertain places", () => {
  it("accepts 'uncertain' as a place precision", async () => {
    await db.exec(`insert into kg_concepts (slug, type, label, provenance) values ('gujjarwal', 'place', 'ਗੁੱਜਰਵਾਲ', 'ai_draft')`);
    const k = (await one<{ k: number }>("select kg_set_place_coords($1::jsonb) as k",
      [JSON.stringify([{ slug: "gujjarwal", lat: 30.75, lng: 75.75, precision: "uncertain" }])])).k;
    expect(k).toBe(1);
  });
});
