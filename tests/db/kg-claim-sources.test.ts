/**
 * Migration 113: every claim about a person with its sources (kg_claims_for), and curating one claim
 * (kg_curate_claim).
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

const POD = "katha:44b0666bd316";
const VERSE = "text:sp-r7-027";
type Claim = { table: string; id: number; kind: string; relation: string; other: string | null; family: string;
               excerpt: string | null; start_ms: number | null; review_status: string };

let db: PGlite;
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];
const claims = async (slug: string) => (await one<{ c: Claim[] }>("select kg_claims_for($1) as c", [slug])).c;
const ref = (slug: string, type: string, label: string, english: string) => ({ slug, type, label, english });
const BIDHI = ref("bhai-bidhi-chand", "person", "ਭਾਈ ਬਿਧੀ ਚੰਦ", "Bhai Bidhi Chand");
const HARGOBIND = ref("guru-hargobind", "person", "ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ", "Guru Hargobind");
const load = (source: string, passage: string, claims: object[]) => one("select kg_load_bundle($1::jsonb, $2::jsonb)", [
  JSON.stringify({ bundle_version: 1, run_id: `run-${source.replace(/[^a-z0-9]+/g, "-")}`, source_id: source, extractor: "kg-extract", model: "claude" }),
  JSON.stringify(claims.map((c, i) => ({ claim_id: `${source.slice(-4)}${i}`.padEnd(12, "0"), passage_id: passage,
                                         evidence: "e", flags: [], notes: "", ...c })))]);

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`
    insert into kg_sources (source_id, kind, title, tier) values
      ('${POD}', 'katha', 'Suraj Podcast, episode 4', 'commentary'),
      ('${VERSE}', 'text', 'Suraj Prakash, Ras 7, aṇshū 27', 'original');
    insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash) values
      ('${POD}#00120', '${POD}', 1, 'commentary', '{"start_ms":120000}', 'Bidhi Chand, Sikh of the Guru', 'eeeeeeeeeee1'),
      ('${VERSE}#012', '${VERSE}', 12, 'original', '{"verse":12}', 'ਗੁਰ ਕੋ ਸਿੱਖ ॥੧੨॥', 'eeeeeeeeeee2');
  `);
  const sikh = { kind: "association", subject_ref: BIDHI, relation: "Sikh of", object_ref: HARGOBIND };
  await load(POD, `${POD}#00120`, [sikh]);
  await load(VERSE, `${VERSE}#012`, [sikh]);
}, 120_000);

describe("113 claims with their sources", () => {
  it("lists each source's row for the same claim, with its family, passage and audio second", async () => {
    const all = (await claims("bhai-bidhi-chand")).filter((c) => c.kind === "relation" && c.other === "guru-hargobind");
    const rows = all.filter((r) => ["podcast", "verse"].includes(r.family)); // the seed also has curator and web rows
    expect(rows.map((r) => r.family).sort()).toEqual(["podcast", "verse"]);
    const pod = rows.find((r) => r.family === "podcast")!;
    expect(pod.start_ms).toBe(120000);
    expect(pod.excerpt).toContain("Sikh of the Guru");
  });

  it("shows the claim from the other side too", async () => {
    const rows = (await claims("guru-hargobind")).filter((c) => c.other === "bhai-bidhi-chand" && ["podcast", "verse"].includes(c.family));
    expect(rows.length).toBe(2);
  });

  it("includes the seed's family links, from their curator sources", async () => {
    const rows = await claims("guru-hargobind");
    expect(rows.some((r) => r.kind === "parents" && ["curator", "seed"].includes(r.family))).toBe(true);
  });
});

describe("113 curating a claim", () => {
  it("rejects and restores one row", async () => {
    const pod = (await claims("bhai-bidhi-chand")).find((c) => c.family === "podcast" && c.kind === "relation")!;
    expect((await one<{ s: string }>("select kg_curate_claim($1, $2, 'reject', 'test') as s", [pod.table, pod.id])).s).toBe("rejected");
    expect((await claims("bhai-bidhi-chand")).find((c) => c.id === pod.id && c.table === pod.table)!.review_status).toBe("rejected");
    await one("select kg_curate_claim($1, $2, 'restore')", [pod.table, pod.id]);
    expect((await claims("bhai-bidhi-chand")).find((c) => c.id === pod.id && c.table === pod.table)!.review_status).toBe("unreviewed");
  });

  it("refuses other tables and unknown actions", async () => {
    await expect(db.query("select kg_curate_claim('kg_concepts', 1, 'reject')")).rejects.toThrow(/not a claim table/);
    await expect(db.query("select kg_curate_claim('kg_relations', 1, 'burn')")).rejects.toThrow(/unknown action/);
  });

  it("is curator-only", async () => {
    await db.exec("set role anon");
    try {
      await expect(db.query("select kg_claims_for('guru-hargobind')")).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("reset role");
    }
  });
});
