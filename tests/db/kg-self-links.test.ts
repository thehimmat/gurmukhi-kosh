/**
 * Migration 112: a claim that links a name to itself ("people from Mau" drafted as Mau based at Mau)
 * is skipped and listed, and the rest of its bundle loads. One used to turn the whole bundle away.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

const SRC = "text:sp-self-links";
const P = `${SRC}#001`;
const HEADER = { bundle_version: 1, run_id: "self-links-test", source_id: SRC, extractor: "kg-extract 0.1", model: "claude", narrative: [] };

const ref = (slug: string, type: string) => ({ slug, type, label: slug, english: slug });
const MAU = ref("self-test-mau", "place");
const GANGA = ref("self-test-ganga", "person");
const FEAST = ref("self-test-feast", "event");
const claim = (claim_id: string, kind: string, subject_ref: object, extra: object = {}) =>
  ({ claim_id, kind, passage_id: P, evidence: "e", flags: [], notes: "", subject_ref, ...extra });

type Result = { written: Record<string, number>; skipped: { claim_id: string; reason: string }[] };
let db: PGlite;
let result: Result;
const load = async (claims: object[]) =>
  (await db.query<{ r: Result }>("select kg_load_bundle($1::jsonb, $2::jsonb) as r", [JSON.stringify(HEADER), JSON.stringify(claims)])).rows[0].r;

const CLAIMS = [
  claim("000000000001", "place", MAU),
  claim("000000000002", "association", MAU, { relation: "based at", object_ref: MAU }),
  claim("000000000003", "kin", GANGA, { relation: "mother of", object_ref: GANGA }),
  claim("000000000004", "event_order", FEAST, { relation: "before", object_ref: FEAST }),
  claim("000000000005", "association", GANGA, { relation: "based at", object_ref: MAU }),
];

beforeAll(async () => {
  db = await freshDb();
  await db.query("insert into kg_sources (source_id, kind, title, language, tier) values ($1, 'text', 't', 'braj', 'original')", [SRC]);
  await db.query(`insert into kg_passages (passage_id, source_id, ord, tier, language, locator, text, text_hash)
                  values ($1, $2, 1, 'original', 'braj', '{}', 'ਮਉ', 'eeeeeeeeeee1')`, [P, SRC]);
}, 120_000);

describe("112 claims linking a name to itself", () => {
  it("skips them with a reason and loads the rest of the bundle", async () => {
    result = await load(CLAIMS);
    expect(result.skipped.map((s) => s.claim_id)).toEqual(["000000000002", "000000000003", "000000000004"]);
    for (const s of result.skipped) expect(s.reason).toMatch(/links .+ to itself/);
    expect(result.written).toMatchObject({ kg_mentions: 1, kg_relations: 1 });
  });

  it("leaves no family or order rows behind for them", async () => {
    const n = async (t: string) => (await db.query<{ n: number }>(`select count(*)::int as n from ${t} where run_id = $1`, [HEADER.run_id])).rows[0].n;
    expect(await n("kg_union_members")).toBe(0);
    expect(await n("kg_union_children")).toBe(0);
    expect(await n("kg_event_order")).toBe(0);
  });

  it("writes nothing new when loaded again", async () => {
    const again = await load(CLAIMS);
    expect(Object.values(again.written).every((v) => v === 0)).toBe(true);
    expect(again.skipped).toEqual(result.skipped);
  });

  it("skips two slugs that were merged into one concept", async () => {
    await load([claim("000000000006", "place", ref("self-test-mau-sahib", "place"))]);
    await db.query("select kg_merge_concept('self-test-mau-sahib', 'self-test-mau', 'test')");
    const r = await load([claim("000000000007", "association", ref("self-test-mau-sahib", "place"), { relation: "based at", object_ref: MAU })]);
    expect(r.skipped.map((s) => s.claim_id)).toEqual(["000000000007"]);
  });
});
