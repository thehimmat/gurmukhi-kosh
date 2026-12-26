/**
 * Migration 114: a corrected bundle replaces what its earlier version loaded.
 *
 *   kg_replace_bundle(header, claims, sha256)  loads a bundle as kg_load_bundle does, but first takes
 *                                   out the unreviewed rows the same run loaded from the same source,
 *                                   so a bundle kg-extract rebuilt (a name that pointed at the wrong
 *                                   person) leaves no stale link behind. Rows the curator approved,
 *                                   rejected or marked needs_work stay. Draft concepts of the run that
 *                                   nothing cites any more go. kg_bundle_loads remembers each bundle's
 *                                   hash, so an unchanged bundle is skipped.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

const SRC = "katha:aaaaaaaaaaaa";
const OTHER = "katha:bbbbbbbbbbbb";
const P0 = `${SRC}#00000`;
const P1 = `${SRC}#00001`;
const Q0 = `${OTHER}#00000`;
const RUN = "suraj-replace-001";

const ref = (slug: string, type: string, label: string, english: string) => ({ slug, type, label, english });
const HARGOBIND = ref("guru-hargobind", "person", "ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ", "Gurū Harigōbind");
const CHANDU = ref("chandu", "person", "ਚੰਦੂ", "Candū");
const SRI_CHAND = ref("sri-cand", "person", "ਬਾਬਾ ਸ੍ਰੀ ਚੰਦ", "Bābā Srī Cand");
const RAMA = ref("rama", "person", "ਰਾਮਾ", "Rāmā");
const RAMO = ref("ramo", "person", "ਰਾਮੋ", "Rāmō");
const KALU = ref("kalu", "person", "ਕਾਲੂ", "Kālū");

const header = (source_id = SRC) => ({ bundle_version: 1, run_id: RUN, source_id, extractor: "kg-extract 0.1", model: "claude" });
const c = (id: string, kind: string, passage_id: string, subject_ref: object, extra: object = {}) =>
  ({ claim_id: id, kind, passage_id, subject_ref, evidence: "e", flags: [], notes: "", ...extra });

// As first loaded: the vowel-blind matching put Sri Chand on Chandu and Ramo on Rama.
const V1 = [
  c("a1", "person", P0, CHANDU),
  c("a2", "association", P0, CHANDU, { relation: "met", object_ref: HARGOBIND }),
  c("a3", "association", P1, RAMA, { relation: "Sikh of", object_ref: HARGOBIND }),
  c("a4", "person", P1, RAMA),
];
// Rebuilt: each name on its own person.
const V2 = [
  c("a1", "person", P0, SRI_CHAND),
  c("a2", "association", P0, SRI_CHAND, { relation: "met", object_ref: HARGOBIND }),
  c("a3", "association", P1, RAMO, { relation: "Sikh of", object_ref: HARGOBIND }),
  c("a4", "person", P1, RAMO),
];

let db: PGlite;
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];
const n = async (sql: string, params: unknown[] = []) => (await one<{ n: number }>(`select count(*)::int as n from ${sql}`, params)).n;
type Result = { unchanged?: boolean; removed?: Record<string, number>; kept_reviewed?: number; written?: Record<string, number> };
const replace = async (claims: object[], sha: string, h = header()) =>
  (await one<{ r: Result }>("select kg_replace_bundle($1::jsonb, $2::jsonb, $3) as r",
    [JSON.stringify(h), JSON.stringify(claims), sha])).r;
const links = (from: string) => n(`kg_relations r join kg_concepts f on f.id = r.from_concept
                                     where f.slug = $1 and r.run_id = $2`, [from, RUN]);

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`
    insert into kg_sources (source_id, kind, title, tier) values
      ('${SRC}', 'katha', 'Episode A', 'commentary'), ('${OTHER}', 'katha', 'Episode B', 'commentary');
    insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash) values
      ('${P0}', '${SRC}', 0, 'commentary', '{"start_ms":0}', 'p0', 'bbbbbbbbbbb0'),
      ('${P1}', '${SRC}', 1, 'commentary', '{"start_ms":1000}', 'p1', 'bbbbbbbbbbb1'),
      ('${Q0}', '${OTHER}', 0, 'commentary', '{"start_ms":0}', 'q0', 'bbbbbbbbbbb2');
    insert into kg_concepts (slug, type, label, provenance) values ('chandu', 'person', 'ਚੰਦੂ', 'imported')
      on conflict (slug) do nothing;
  `);
  // An additive load of the old version, as the loader did before 114, and another episode of the run.
  await db.query("select kg_load_bundle($1::jsonb, $2::jsonb)", [JSON.stringify(header()), JSON.stringify(V1)]);
  await db.query("select kg_load_bundle($1::jsonb, $2::jsonb)", [JSON.stringify(header(OTHER)),
    JSON.stringify([c("b1", "association", Q0, KALU, { relation: "met", object_ref: HARGOBIND })])]);
}, 120_000);

describe("114 replacing a bundle", () => {
  let r: Result;
  beforeAll(async () => {
    // The curator had already rejected the Rama link and approved Chandu's mention.
    await db.exec(`update kg_relations set review_status = 'rejected'
                    where run_id = '${RUN}' and from_concept = (select id from kg_concepts where slug = 'rama');
                   update kg_mentions set review_status = 'approved'
                    where run_id = '${RUN}' and concept_id = (select id from kg_concepts where slug = 'chandu');`);
    r = await replace(V2, "sha-v2");
  });

  it("takes out the stale links and writes the corrected ones", async () => {
    expect(await links("chandu")).toBe(0);
    expect(await links("sri-cand")).toBe(1);
    expect(await links("ramo")).toBe(1);
  });

  it("keeps what the curator reviewed", async () => {
    expect(await n(`kg_relations r join kg_concepts f on f.id = r.from_concept where f.slug = 'rama' and r.review_status = 'rejected'`)).toBe(1);
    expect(await n(`kg_mentions m join kg_concepts k on k.id = m.concept_id where k.slug = 'chandu' and m.review_status = 'approved'`)).toBe(1);
    expect(r.kept_reviewed).toBe(2);
  });

  it("leaves the run's other bundles alone", async () => {
    expect(await links("kalu")).toBe(1);
  });

  it("drops draft concepts of the run that nothing cites any more, and keeps the rest", async () => {
    // rama was a draft of this run; only the rejected link still cites it, so it stays
    expect(await n(`kg_concepts where slug = 'rama'`)).toBe(1);
    expect(await n(`kg_concepts where slug = 'chandu'`)).toBe(1); // seeded, never the run's
  });

  it("remembers the bundle's hash and skips it while it is unchanged", async () => {
    expect(await one("select sha256 from kg_bundle_loads where run_id = $1 and source_id = $2", [RUN, SRC]))
      .toEqual({ sha256: "sha-v2" });
    expect(await replace(V2, "sha-v2")).toEqual({ unchanged: true });
  });

  it("loads a changed bundle again", async () => {
    const v3 = V2.filter((x) => (x as { claim_id: string }).claim_id !== "a3");
    await replace(v3, "sha-v3");
    expect(await links("ramo")).toBe(0);
    expect(await n(`kg_concepts where slug = 'ramo'`)).toBe(1); // still cited by its mention
  });

  it("drops a draft concept once its last citation goes", async () => {
    await replace(V2.filter((x) => !["a3", "a4"].includes((x as { claim_id: string }).claim_id)), "sha-v4");
    expect(await n(`kg_concepts where slug = 'ramo'`)).toBe(0);
  });

  it("drops a draft an earlier run created once no run cites it", async () => {
    const early = { ...header(OTHER), run_id: "suraj-replace-000" };
    const STRAY = ref("stray-draft", "person", "ਭਟਕਿਆ", "Bhaṭakiā");
    await db.query("select kg_load_bundle($1::jsonb, $2::jsonb)", [JSON.stringify(early),
      JSON.stringify([c("z1", "person", Q0, STRAY)])]);
    await replace([...V2, c("a9", "association", P0, SRI_CHAND, { relation: "met", object_ref: STRAY })], "sha-v5");
    await db.exec(`delete from kg_mentions where run_id = 'suraj-replace-000'`);
    await replace(V2, "sha-v6");
    expect(await n(`kg_concepts where slug = 'stray-draft'`)).toBe(0);
  });

  it("tries a bundle again while it cites a passage that is not loaded yet", async () => {
    const late = `${SRC}#00099`;
    const claims = [...V2, c("a10", "association", late, SRI_CHAND, { relation: "met", object_ref: KALU })];
    const met = () => n(`kg_relations where passage_id = '${late}'`);
    await replace(claims, "sha-late");
    expect(await met()).toBe(0);
    await db.query(`insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash)
                    values ('${late}', '${SRC}', 99, 'commentary', '{"start_ms":99000}', 'p99', 'bbbbbbbbbb99')`);
    expect((await replace(claims, "sha-late")).unchanged).toBeUndefined();
    expect(await met()).toBe(1);
    expect(await replace(claims, "sha-late")).toEqual({ unchanged: true });
  });

  it("is hidden from anon and authenticated", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      try {
        await expect(db.query("select kg_replace_bundle('{}'::jsonb, '[]'::jsonb, 'x')")).rejects.toThrow(/permission denied/);
      } finally {
        await db.exec("reset role");
      }
    }
  });
});
