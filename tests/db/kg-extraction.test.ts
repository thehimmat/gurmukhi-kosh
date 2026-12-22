/**
 * Migration 105: what the extraction pilot and the four main views need (design: "Theme Knowledge
 * Graph: Design Plan", sections "Extraction pilot: Suraj Podcast" and "The four main views").
 *
 *   groups and animals   a `group` concept type; events take people, animals or groups
 *   names as claims      kg_label_claims: who calls whom what, per source and passage, including
 *                        an assumed name tied to the event it was used in
 *   whereabouts          `stay` events; a manner (physical, esoteric, unknown) on each event place
 *   story order          kg_passage_narratives: which Suraj Prakash rās and aṇshū a passage
 *                        retells, ranked by kg_narrative_rank
 *   undated order        kg_event_order: "this happened before that", per source
 *   dated associations   kg_dates on a relation (start and end)
 *   extraction runs      kg_extraction_runs; run_id and machine flags on every claim row;
 *                        kg_rollback_run removes a run unless the curator has built on it
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

const SRC = "katha:11a0666bd316";
const P1 = `${SRC}#00000`;
const P2 = `${SRC}#00048`;
const CUR = "curator:test";
const RUN = "suraj-pilot-001";

const TABLES = ["kg_label_claims", "kg_passage_narratives", "kg_event_order", "kg_extraction_runs"];
const FUNCTIONS = ["kg_narrative_rank('suraj_prakash', 'R7', 25)", `kg_rollback_run('${RUN}')`];

async function seed(db: PGlite) {
  await db.exec(`
    insert into kg_sources (source_id, kind, title, tier) values ('${SRC}', 'katha', 'Suraj Podcast, episode 2', 'commentary');
    insert into kg_sources (source_id, kind, title) values ('${CUR}', 'curator', 'Test fixture');
    insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash) values
      ('${P1}', '${SRC}', 0, 'commentary', '{"start_ms":0}', 'Mata Damodari had passed.', 'aaaaaaaaaaaa'),
      ('${P2}', '${SRC}', 1, 'commentary', '{"start_ms":48000}', 'Bakht Mal and Tara Chand.', 'bbbbbbbbbbbb');

    insert into kg_extraction_runs (run_id, corpus, extractor, model) values ('${RUN}', 'suraj_podcast', 'kg-extract 0.1', 'claude-opus-5-5');

    insert into kg_concepts (slug, type, label) values
      ('t-bidhi-chand', 'person', 'ਬਿਧੀ ਚੰਦ'), ('t-shah-jahan', 'person', 'ਸ਼ਾਹ ਜਹਾਨ'), ('t-lahore', 'place', 'ਲਾਹੌਰ'),
      ('t-kangar', 'place', 'ਕਾਂਗੜ'), ('t-doctrine', 'doctrine', 'ਸਿਧਾਂਤ');
    insert into kg_concepts (slug, type, label, provenance, run_id) values
      ('t-kabul-sangat', 'group', 'ਕਾਬਲ ਦੀ ਸੰਗਤ', 'ai_draft', '${RUN}'),
      ('t-gulbag', 'animal', 'ਗੁਲਬਾਗ', 'ai_draft', '${RUN}'),
      ('t-theft', 'event', 'ਘੋੜਿਆਂ ਦੀ ਚੋਰੀ', 'ai_draft', '${RUN}'),
      ('t-stay-lahore', 'event', 'ਬਿਧੀ ਚੰਦ ਲਾਹੌਰ ਵਿਚ', 'ai_draft', '${RUN}'),
      ('t-death-damodari', 'event', 'ਮਾਤਾ ਦਮੋਦਰੀ ਦਾ ਚਲਾਣਾ', 'ai_draft', '${RUN}');
    insert into kg_events (concept_id, event_type, provenance)
      select id, t, 'ai_draft' from (values ('t-theft', 'other'), ('t-stay-lahore', 'stay'), ('t-death-damodari', 'death')) v (s, t)
        join kg_concepts on slug = v.s;
  `);
}

let db: PGlite;
beforeAll(async () => {
  db = await freshDb();
  await seed(db);
}, 120_000);

const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];
const id = async (slug: string) => (await one<{ id: number }>("select id::int from kg_concepts where slug = $1", [slug])).id;

describe("105 extraction: access", () => {
  for (const role of ["anon", "authenticated"]) {
    it(`hides every new table and function from ${role}`, async () => {
      await db.exec(`set role ${role}`);
      try {
        for (const t of TABLES) await expect(db.query(`select * from ${t}`), t).rejects.toThrow(/permission denied/);
        for (const f of FUNCTIONS) await expect(db.query(`select * from ${f}`), f).rejects.toThrow(/permission denied/);
      } finally {
        await db.exec("reset role");
      }
    });
  }

  it("lets service_role read every new table", async () => {
    await db.exec("set role service_role");
    try {
      for (const t of TABLES) await db.query(`select * from ${t}`);
    } finally {
      await db.exec("reset role");
    }
  });
});

describe("105 groups and animals", () => {
  it("adds the group type under entity", async () => {
    expect(await one("select parent from kg_concept_types where code = 'group'")).toEqual({ parent: "entity" });
  });

  it("lets people, animals and groups take part in events, and nothing else", async () => {
    await db.exec(`insert into kg_event_participants (event_id, person_id, role, source_id, passage_id, provenance, run_id)
      select e.id, p.id, v.r, '${SRC}', '${P2}', 'ai_draft', '${RUN}'
        from (values ('t-bidhi-chand', 'thief'), ('t-gulbag', 'stolen'), ('t-kabul-sangat', 'witness')) v (p, r)
        join kg_concepts p on p.slug = v.p, kg_concepts e where e.slug = 't-theft'`);
    await expect(db.exec(`insert into kg_event_participants (event_id, person_id, role, source_id, provenance)
      select e.id, p.id, 'subject', '${SRC}', 'ai_draft' from kg_concepts e, kg_concepts p
       where e.slug = 't-theft' and p.slug = 't-lahore'`)).rejects.toThrow(/person, animal or group/);
    await expect(db.exec(`insert into kg_event_participants (event_id, person_id, role, source_id, provenance)
      select e.id, p.id, 'subject', '${SRC}', 'ai_draft' from kg_concepts e, kg_concepts p
       where e.slug = 't-theft' and p.slug = 't-doctrine'`)).rejects.toThrow(/person, animal or group/);
  });

  it("still keeps unions to people", async () => {
    await expect(db.exec(`insert into kg_unions (key) values ('t-u1');
      insert into kg_union_members (union_id, person_id, source_id, provenance)
      select u.id, c.id, '${SRC}', 'ai_draft' from kg_unions u, kg_concepts c where u.key = 't-u1' and c.slug = 't-gulbag'`))
      .rejects.toThrow(/person/);
  });

  it("adds the relation types the gold set uses", async () => {
    for (const t of ["member_of", "leads", "based_at", "owned_by", "sikh_of"]) {
      expect(await one("select category from kg_relation_types where code = $1", [t]), t).toEqual({ category: "association" });
    }
    await db.exec(`insert into kg_relations (from_concept, to_concept, type, source_id, passage_id, provenance, run_id)
      select a.id, b.id, 'owned_by', '${SRC}', '${P2}', 'ai_draft', '${RUN}' from kg_concepts a, kg_concepts b
       where a.slug = 't-gulbag' and b.slug = 't-shah-jahan'`);
  });
});

describe("105 names as claims", () => {
  it("records an assumed name with its source, passage and the event it was used in", async () => {
    await db.exec(`insert into kg_label_claims (concept_id, label, kind, context_event, source_id, passage_id, provenance, run_id)
      select p.id, 'ਕਸੇਰਾ', 'assumed', e.id, '${SRC}', '${P2}', 'ai_draft', '${RUN}' from kg_concepts p, kg_concepts e
       where p.slug = 't-bidhi-chand' and e.slug = 't-stay-lahore'`);
    expect(await one("select kind, review_status from kg_label_claims where label = 'ਕਸੇਰਾ'"))
      .toEqual({ kind: "assumed", review_status: "unreviewed" });
  });

  it("keeps one row per source and passage, so two sources can each give a spelling", async () => {
    const ins = (src: string, passage: string | null) => db.exec(`insert into kg_label_claims (concept_id, label, kind, source_id, passage_id, provenance)
      select id, 'ਬਿਧੀਚੰਦ', 'alt', '${src}', ${passage ? `'${passage}'` : "null"}, 'ai_draft' from kg_concepts where slug = 't-bidhi-chand'`);
    await ins(SRC, P1);
    await ins(CUR, null);
    await expect(ins(SRC, P1)).rejects.toThrow();
  });

  it("needs a source, a known kind, and an event as context", async () => {
    await expect(db.exec(`insert into kg_label_claims (concept_id, label, kind, provenance)
      select id, 'x', 'alt', 'ai_draft' from kg_concepts where slug = 't-bidhi-chand'`)).rejects.toThrow();
    await expect(db.exec(`insert into kg_label_claims (concept_id, label, kind, source_id, provenance)
      select id, 'x', 'nickname', '${SRC}', 'ai_draft' from kg_concepts where slug = 't-bidhi-chand'`)).rejects.toThrow();
    await expect(db.exec(`insert into kg_label_claims (concept_id, label, kind, context_event, source_id, provenance)
      select p.id, 'x', 'assumed', l.id, '${SRC}', 'ai_draft' from kg_concepts p, kg_concepts l
       where p.slug = 't-bidhi-chand' and l.slug = 't-lahore'`)).rejects.toThrow(/event/);
  });
});

describe("105 whereabouts", () => {
  it("has a stay event type and a manner on each event place, unknown by default", async () => {
    await db.exec(`insert into kg_event_places (event_id, place_id, source_id, passage_id, provenance, run_id)
      select e.id, p.id, '${SRC}', '${P2}', 'ai_draft', '${RUN}' from kg_concepts e, kg_concepts p where e.slug = 't-stay-lahore' and p.slug = 't-lahore'`);
    expect(await one(`select manner from kg_event_places ep join kg_concepts e on e.id = ep.event_id where e.slug = 't-stay-lahore'`))
      .toEqual({ manner: "unknown" });
    await db.exec(`insert into kg_event_places (event_id, place_id, source_id, passage_id, provenance, manner, run_id)
      select e.id, p.id, '${SRC}', '${P1}', 'ai_draft', 'esoteric', '${RUN}' from kg_concepts e, kg_concepts p where e.slug = 't-stay-lahore' and p.slug = 't-kangar'`);
    await expect(db.exec(`update kg_event_places set manner = 'astral' where true`)).rejects.toThrow();
  });
});

describe("105 story order", () => {
  it("ranks Suraj Prakash sections in reading order", async () => {
    const rank = async (s: string, a: number) =>
      Number((await one<{ r: string }>("select kg_narrative_rank('suraj_prakash', $1, $2) as r", [s, a])).r);
    expect(await rank("NP1", 73)).toBeLessThan(await rank("NP2", 1));
    expect(await rank("NP2", 57)).toBeLessThan(await rank("R1", 1));
    expect(await rank("R7", 25)).toBeLessThan(await rank("R7", 26));
    expect(await rank("R9", 60)).toBeLessThan(await rank("R10", 1));
    expect(await rank("R12", 68)).toBeLessThan(await rank("T1", 1));
    expect(await rank("T6", 58)).toBeLessThan(await rank("A1", 1));
    await expect(db.query("select kg_narrative_rank('suraj_prakash', 'R13', 1)")).rejects.toThrow();
    await expect(db.query("select kg_narrative_rank('suraj_prakash', 'R7', 0)")).rejects.toThrow();
  });

  it("records which aṇshū a passage retells, possibly more than one", async () => {
    await db.exec(`insert into kg_passage_narratives (passage_id, work, section, anshu, provenance) values
      ('${P1}', 'suraj_prakash', 'R7', 25, 'rule_derived'), ('${P2}', 'suraj_prakash', 'R7', 25, 'rule_derived'),
      ('${P2}', 'suraj_prakash', 'R7', 26, 'rule_derived')`);
    await expect(db.exec(`insert into kg_passage_narratives (passage_id, work, section, anshu, provenance)
      values ('${P1}', 'suraj_prakash', 'R99', 1, 'rule_derived')`)).rejects.toThrow();
    expect(await one("select count(*)::int as n from kg_passage_narratives where passage_id = $1", [P2])).toEqual({ n: 2 });
  });
});

describe("105 undated order and dated associations", () => {
  it("records that one event came before another, per source", async () => {
    await db.exec(`insert into kg_event_order (earlier_event, later_event, source_id, passage_id, provenance, run_id)
      select a.id, b.id, '${SRC}', '${P1}', 'ai_draft', '${RUN}' from kg_concepts a, kg_concepts b
       where a.slug = 't-death-damodari' and b.slug = 't-theft'`);
    await expect(db.exec(`insert into kg_event_order (earlier_event, later_event, source_id, provenance)
      select a.id, a.id, '${SRC}', 'ai_draft' from kg_concepts a where a.slug = 't-theft'`)).rejects.toThrow();
    await expect(db.exec(`insert into kg_event_order (earlier_event, later_event, source_id, provenance)
      select a.id, b.id, '${SRC}', 'ai_draft' from kg_concepts a, kg_concepts b where a.slug = 't-theft' and b.slug = 't-lahore'`))
      .rejects.toThrow(/event/);
  });

  it("puts start and end dates on an association", async () => {
    const rel = (await one<{ id: number }>("select id::int from kg_relations where type = 'owned_by'")).id;
    await db.exec(`insert into kg_dates (relation_id, point, samvat_approx, source_id, passage_id, provenance, run_id) values
      (${rel}, 'start', '1685~', '${SRC}', '${P2}', 'ai_draft', '${RUN}'), (${rel}, 'end', '1686~', '${SRC}', '${P2}', 'ai_draft', '${RUN}')`);
    expect(await one(`select count(*)::int as n from kg_dates where relation_id = ${rel}`)).toEqual({ n: 2 });
    // a date belongs to exactly one thing
    await expect(db.exec(`insert into kg_dates (relation_id, concept_id, samvat_approx, source_id, provenance)
      select ${rel}, id, '1685', '${CUR}', 'human_verified' from kg_concepts where slug = 't-theft'`)).rejects.toThrow();
  });
});

describe("105 extraction runs", () => {
  it("takes only known machine flags", async () => {
    await db.exec(`update kg_label_claims set flags = '{name_from_context,spelling_unverified}' where label = 'ਕਸੇਰਾ'`);
    await expect(db.exec(`update kg_label_claims set flags = '{whatever}' where label = 'ਕਸੇਰਾ'`)).rejects.toThrow();
  });

  it("refuses to roll back a run the curator has approved part of", async () => {
    await db.exec(`update kg_relations set review_status = 'approved' where type = 'owned_by' and run_id = '${RUN}'`);
    await expect(db.query(`select kg_rollback_run('${RUN}')`)).rejects.toThrow(/approved/);
    await db.exec(`update kg_relations set review_status = 'unreviewed' where type = 'owned_by' and run_id = '${RUN}'`);
  });

  it("refuses to roll back a run whose draft concepts others now cite", async () => {
    await db.exec(`insert into kg_relations (from_concept, to_concept, type, source_id, provenance)
      select a.id, b.id, 'based_at', '${CUR}', 'human_verified' from kg_concepts a, kg_concepts b
       where a.slug = 't-kabul-sangat' and b.slug = 't-lahore'`);
    await expect(db.query(`select kg_rollback_run('${RUN}')`)).rejects.toThrow(/cite/);
    await db.exec(`delete from kg_relations where type = 'based_at' and source_id = '${CUR}'`);
  });

  it("rolls back a run: its rows and its draft concepts go, everything else stays", async () => {
    const before = await one<{ n: number }>("select count(*)::int as n from kg_concepts where run_id is null");
    const r = await one<{ removed: Record<string, number> }>(`select kg_rollback_run('${RUN}') as removed`);
    expect(r.removed.kg_concepts).toBe(5);
    expect(r.removed.kg_label_claims).toBe(1);
    for (const t of ["kg_concepts", "kg_label_claims", "kg_relations", "kg_event_participants", "kg_event_order"]) {
      expect(await one(`select count(*)::int as n from ${t} where run_id = '${RUN}'`), t).toEqual({ n: 0 });
    }
    expect(await one("select count(*)::int as n from kg_concepts where run_id is null")).toEqual(before);
    expect(await one("select status from kg_extraction_runs where run_id = $1", [RUN])).toEqual({ status: "rolled_back" });
    expect(await one("select count(*)::int as n from kg_label_claims where source_id = $1", [CUR])).toEqual({ n: 1 });
    expect(await id("t-bidhi-chand")).toBeGreaterThan(0);
  });
});
