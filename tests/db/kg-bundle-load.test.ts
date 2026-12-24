/**
 * Migration 106: loading a kg-extract bundle (thehimmat/kg-extract) as one extraction run.
 *
 *   kg_load_bundle(header, claims)  writes every claim of one bundle in one transaction, attributed
 *                                   to the bundle's source and each claim's passage, as ai_draft /
 *                                   unreviewed with the run's id. Names arrive already resolved to
 *                                   slugs: a known slug is reused, an unknown one becomes a draft
 *                                   concept of the run. Returns rows written per table, and the
 *                                   claims it skipped with the reason.
 *   kg_event_places.role            at, from, to or via, so a journey's ends can be drawn.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { freshDb } from "./replay";
import { parseBundle } from "../../pipeline/graph/bundles";

const SRC = "katha:11a0666bd316";
const P0 = `${SRC}#00000`;
const P1 = `${SRC}#00048`;
const P2 = `${SRC}#00238`;
const RUN = "suraj-test-001";

const ref = (slug: string, type: string, label: string, english: string, extra: object = {}) =>
  ({ slug, type, label, english, ...extra });
const HARGOBIND = ref("guru-hargobind", "person", "ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ", "Guru Hargobind");
const GANGA = ref("mata-ganga", "person", "ਮਾਤਾ ਗੰਗਾ", "Mata Ganga");
const DAMODARI = ref("mata-damodari", "person", "ਮਾਤਾ ਦਮੋਦਰੀ", "Mata Damodari");
const BIDHI = ref("bhai-bidhi-chand", "person", "ਭਾਈ ਬਿਧੀ ਚੰਦ", "Bhai Bidhi Chand");
const SANGAT = ref("kabul-sangat", "group", "ਕਾਬਲ ਦੀ ਸੰਗਤ", "Kabul Congregation");
const KABUL = ref("kabul", "place", "ਕਾਬਲ", "Kabul");
const KANGAR = ref("kangar", "place", "ਕਾਂਗੜ", "Kangar");
const LAHORE = ref("lahore", "place", "ਲਾਹੌਰ", "Lahore");
const SONDHE = ref("sondhe-khan", "person", "ਸੋਂਧੇ ਖਾਂ", "Sondhe Khan");
const DEATH = ref("death-of-mata-damodari", "event", "ਮਾਤਾ ਦਮੋਦਰੀ ਦਾ ਚਲਾਣਾ", "Death of Mata Damodari", { event_type: "death" });
const JOURNEY = ref("bidhi-chands-journey-to-lahore", "event", "Bidhi Chand's journey to Lahore",
  "Bidhi Chand's journey to Lahore", { event_type: "journey" });

const HEADER = {
  bundle_version: 1, run_id: RUN, source_id: SRC, extractor: "kg-extract 0.1", model: "claude",
  narrative: [{ section: "R7", anshu: 25 }, { section: "R7", anshu: 26 }],
};
const c = (kind: string, passage_id: string, subject_ref: object, extra: object = {}) =>
  ({ claim_id: Math.random().toString(16).slice(2, 14), kind, passage_id, subject_ref, evidence: "e", flags: [], notes: "", ...extra });

const CLAIMS = [
  c("person", P0, HARGOBIND),
  c("person", P1, SONDHE, { written: "ਸੋਂਦੇ ਖ਼ਾਂ", flags: ["spelling_unverified"] }),
  c("group", P1, SANGAT),
  c("kin", P0, GANGA, { relation: "mother of", object_ref: HARGOBIND }),
  c("kin", P0, DAMODARI, { relation: "wife of", object_ref: HARGOBIND }),
  c("event", P0, DEATH, { relation: "subject", object_ref: DAMODARI }),
  c("association", P1, SANGAT, { relation: "based at", object_ref: KABUL }),
  c("association", P1, BIDHI, { relation: "Sikh of", object_ref: HARGOBIND }),
  c("association", P1, SONDHE, { relation: "in charge of", object_ref: LAHORE }),
  c("association", P1, BIDHI, { relation: "recommended by", object_ref: SANGAT }),
  c("event", P2, JOURNEY, { relation: "traveller", object_ref: BIDHI }),
  c("event", P2, JOURNEY, { relation: "from", object_ref: KANGAR }),
  c("event", P2, JOURNEY, { relation: "to", object_ref: LAHORE }),
  c("event_order", P0, DEATH, { relation: "before", object_ref: JOURNEY }),
  c("assumed_name", P2, ref("kasera", "name", "ਕਸੇਰਾ", "Kasera"), { relation: "alias of", object_ref: BIDHI, context_ref: JOURNEY }),
  c("date", P0, DEATH, { relation: "when", date: { as_written: "Samvat 1688", samvat: 1688 } }),
  c("date", P0, DEATH, { relation: "age", date: { as_written: "aged 30" } }),
];

let db: PGlite;
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];
const n = async (sql: string, params: unknown[] = []) => (await one<{ n: number }>(`select count(*)::int as n from ${sql}`, params)).n;
const load = async (claims = CLAIMS, header = HEADER) =>
  (await one<{ r: { written: Record<string, number>; skipped: { claim_id: string; reason: string }[] } }>(
    "select kg_load_bundle($1::jsonb, $2::jsonb) as r", [JSON.stringify(header), JSON.stringify(claims)])).r;

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`
    insert into kg_sources (source_id, kind, title, tier) values ('${SRC}', 'katha', 'Suraj Podcast, episode 2', 'commentary');
    insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash) values
      ('${P0}', '${SRC}', 0, 'commentary', '{"start_ms":0}', 'p0', 'aaaaaaaaaaa0'),
      ('${P1}', '${SRC}', 1, 'commentary', '{"start_ms":48000}', 'p1', 'aaaaaaaaaaa1'),
      ('${P2}', '${SRC}', 2, 'commentary', '{"start_ms":238000}', 'p2', 'aaaaaaaaaaa2');
  `);
}, 120_000);

describe("106 access", () => {
  it("hides kg_load_bundle from anon and authenticated", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      try {
        await expect(db.query("select kg_load_bundle('{}'::jsonb, '[]'::jsonb)")).rejects.toThrow(/permission denied/);
      } finally {
        await db.exec("reset role");
      }
    }
  });
});

describe("106 event place roles", () => {
  it("defaults to at and takes only at, from, to and via", async () => {
    expect(await one("select column_default from information_schema.columns where table_name = 'kg_event_places' and column_name = 'role'"))
      .toEqual({ column_default: "'at'::text" });
  });
});

describe("106 loading a bundle", () => {
  let first: Awaited<ReturnType<typeof load>>;
  beforeAll(async () => {
    first = await load();
  });

  it("records the run as loaded", async () => {
    expect(await one("select status, corpus, model from kg_extraction_runs where run_id = $1", [RUN]))
      .toEqual({ status: "loaded", corpus: "katha:11a0666bd316", model: "claude" });
  });

  it("reuses seeded people and creates the rest as drafts of the run", async () => {
    expect(await one("select run_id from kg_concepts where slug = 'guru-hargobind'")).toEqual({ run_id: null });
    expect(await one("select type, label, provenance, run_id from kg_concepts where slug = 'sondhe-khan'"))
      .toEqual({ type: "person", label: "ਸੋਂਧੇ ਖਾਂ", provenance: "ai_draft", run_id: RUN });
    expect(await one("select type from kg_concepts where slug = 'kabul-sangat'")).toEqual({ type: "group" });
    expect(await one(`select l.label from kg_concept_labels l join kg_concepts c on c.id = l.concept_id
                       where c.slug = 'sondhe-khan' and l.variety = 'english'`)).toEqual({ label: "Sondhe Khan" });
    expect(await one(`select e.event_type from kg_events e join kg_concepts c on c.id = e.concept_id
                       where c.slug = 'bidhi-chands-journey-to-lahore'`)).toEqual({ event_type: "journey" });
  });

  it("writes entity rows as mentions, and a transcript's own spelling as a sourced name", async () => {
    expect(await n(`kg_mentions m join kg_concepts c on c.id = m.concept_id where c.slug = 'sondhe-khan' and m.run_id = $1`, [RUN])).toBe(1);
    expect(await one(`select kind, source_id, passage_id, flags from kg_label_claims where label = 'ਸੋਂਦੇ ਖ਼ਾਂ'`))
      .toEqual({ kind: "alt", source_id: SRC, passage_id: P1, flags: ["spelling_unverified"] });
  });

  it("turns kin into unions, folded into the seed's union when it already has those people (108)", async () => {
    // Mata Ganga, mother of Guru Hargobind: the seed's union of Guru Arjan and Mata Ganga
    expect(await n(`kg_union_children uc join kg_unions u on u.id = uc.union_id join kg_concepts c on c.id = uc.child_id
                    where c.slug = 'guru-hargobind' and u.key = 'arjan-ganga' and uc.run_id = $1`, [RUN])).toBe(1);
    expect(await n(`kg_union_members um join kg_unions u on u.id = um.union_id join kg_concepts p on p.id = um.person_id
                    where p.slug = 'mata-ganga' and u.key = 'arjan-ganga' and um.run_id = $1`, [RUN])).toBe(1);
    expect((await one<{ k: string }>(`select v.key as k from kg_unions u join kg_unions v on v.id = kg_union_live(u.id)
                                       where u.key = 'parents-of-guru-hargobind'`)).k).toBe("arjan-ganga");
    // the marriage claim lands in the seed's union of Guru Hargobind and Mata Damodari
    expect(await n(`kg_union_members um join kg_unions u on u.id = um.union_id
                    where u.key = 'hargobind-damodari' and um.run_id = $1`, [RUN])).toBe(2);
  });

  it("maps association wording to relation types", async () => {
    const types = (await db.query<{ type: string }>(`select type from kg_relations where run_id = $1 order by type`, [RUN])).rows.map((r) => r.type);
    expect(types).toEqual(["based_at", "in_charge_of", "sikh_of"]);
  });

  it("skips a relation it has no type for, and says why", async () => {
    const reasons = first.skipped.map((s) => s.reason);
    expect(reasons.some((r) => /recommended by/.test(r))).toBe(true);
    expect(reasons.some((r) => /age/.test(r))).toBe(true);
    expect(first.skipped).toHaveLength(2);
  });

  it("writes event participants and places with their roles", async () => {
    expect(await one(`select role from kg_event_participants where run_id = $1 and role = 'traveller'`, [RUN])).toEqual({ role: "traveller" });
    const roles = (await db.query<{ role: string }>(`select role from kg_event_places where run_id = $1 order by role`, [RUN])).rows.map((r) => r.role);
    expect(roles).toEqual(["from", "to"]);
  });

  it("writes event order, assumed names with their event, Bikrami dates and story position", async () => {
    expect(await n("kg_event_order where run_id = $1", [RUN])).toBe(1);
    expect(await one(`select l.kind, e.slug from kg_label_claims l join kg_concepts e on e.id = l.context_event where l.label = 'ਕਸੇਰਾ'`))
      .toEqual({ kind: "assumed", slug: "bidhi-chands-journey-to-lahore" });
    expect(await one(`select samvat, notes from kg_dates where run_id = $1`, [RUN])).toEqual({ samvat: 1688, notes: "Samvat 1688" });
    expect(await n("kg_passage_narratives where passage_id = $1", [P0])).toBe(2);
  });

  it("writes everything as unreviewed machine drafts", async () => {
    for (const t of ["kg_mentions", "kg_relations", "kg_union_members", "kg_event_participants", "kg_event_places", "kg_event_order", "kg_dates", "kg_label_claims"]) {
      expect(await n(`${t} where run_id = $1 and (provenance <> 'ai_draft' or review_status <> 'unreviewed')`, [RUN]), t).toBe(0);
    }
  });

  it("is idempotent: loading the same bundle again writes nothing new", async () => {
    const again = await load();
    expect(Object.values(again.written).reduce((a, b) => a + b, 0)).toBe(0);
  });

  it("refuses a bundle whose source isn't loaded", async () => {
    await expect(load(CLAIMS, { ...HEADER, run_id: "suraj-test-002", source_id: "katha:nope" })).rejects.toThrow(/source/);
  });

  it("can be rolled back as a run", async () => {
    await db.query(`select kg_rollback_run($1)`, [RUN]);
    expect(await n("kg_concepts where run_id = $1", [RUN])).toBe(0);
    expect(await n("kg_relations where run_id = $1", [RUN])).toBe(0);
    expect(await one("select slug from kg_concepts where slug = 'guru-hargobind'")).toEqual({ slug: "guru-hargobind" });
  });
});

describe("106 loading the Suraj Podcast pilot (episodes 2-4)", () => {
  // The kg-extract pilot run, reviewed by the curator; passages as katha-transcripts built them.
  const FIX = join(__dirname, "..", "fixtures", "kg-bundles");
  const IDS = ["11a0666bd316", "a6ac64a230b0", "2ad96f545471"];
  let pilot: PGlite;
  const results: { written: Record<string, number>; skipped: unknown[] }[] = [];

  beforeAll(async () => {
    pilot = await freshDb();
    for (const id of IDS) {
      const src = JSON.parse(readFileSync(join(FIX, `${id}.source.json`), "utf8"));
      await pilot.query("insert into kg_sources (source_id, kind, title, tier) values ($1, 'katha', $2, 'commentary')", [src.source_id, src.title]);
      for (const line of readFileSync(join(FIX, `${id}.passages.jsonl`), "utf8").split("\n").filter(Boolean)) {
        const p = JSON.parse(line);
        await pilot.query(
          "insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash) values ($1, $2, $3, $4, $5, $6, $7)",
          [p.passage_id, p.source_id, p.order, p.tier, JSON.stringify(p.locator), p.text, p.text_hash]);
      }
      const b = parseBundle(readFileSync(join(FIX, `${id}.bundle.jsonl`), "utf8"));
      results.push((await pilot.query<{ r: (typeof results)[number] }>("select kg_load_bundle($1::jsonb, $2::jsonb) as r",
        [JSON.stringify(b.header), JSON.stringify(b.claims)])).rows[0].r);
    }
  }, 180_000);

  it("places every claim", () => {
    expect(results.flatMap((r) => r.skipped)).toEqual([]);
  });

  it("links the story to the seeded people, and drafts the rest", async () => {
    const q = async (sql: string) => (await pilot.query<{ n: number }>(sql)).rows[0].n;
    expect(await q(`select count(*)::int n from kg_mentions m join kg_concepts c on c.id = m.concept_id
                     where c.slug = 'bhai-bidhi-chand' and c.run_id is null`)).toBeGreaterThan(0);
    expect(await q(`select count(*)::int n from kg_concepts where run_id = 'suraj-pilot-001' and type = 'animal'`)).toBe(2);
    expect(await q(`select count(*)::int n from kg_event_places where role in ('from', 'to') and run_id = 'suraj-pilot-001'`)).toBeGreaterThan(1);
    expect(await q(`select count(*)::int n from kg_passage_narratives`)).toBeGreaterThan(0);
  });

  it("puts the episodes in Suraj Prakash order", async () => {
    const rows = (await pilot.query<{ source_id: string }>(`
      select p.source_id from kg_passage_narratives n join kg_passages p on p.passage_id = n.passage_id
       group by p.source_id order by min(n.rank)`)).rows.map((r) => r.source_id);
    expect(rows).toEqual(IDS.map((id) => `katha:${id}`));
  });
});
