/**
 * Migration 101: people, places and time in the knowledge graph (design: "Theme Knowledge Graph:
 * Design Plan", section "People, places and time").
 *
 * People, places and events are kg_concepts. A union is one marriage or partnership; members and
 * children hang off it, so a person can have several spouses and each child knows which union it
 * came from. Siblings are worked out from shared unions, never stored. Every edge and date is an
 * attributed claim (source, passage, provenance, review status), like kg_relations.
 *
 * Fixture (all from one test source unless said otherwise):
 *
 *   u1 (named):       pita + ma1 -> ann, ben
 *   u2 (named):       pita + ma2 -> cal
 *   u3 (placeholder): ?          -> ann, dev      ("dev is the brother of ann", nothing more)
 *   u4, u5 (named):   pita + ma1 -> eve (u4), fay (u5)   two rows for one couple: same parents
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

const SRC = "curator:test";
const SRC2 = "curator:test2";

const TABLES = [
  "kg_places", "kg_unions", "kg_union_members", "kg_union_children", "kg_union_merges", "kg_events",
  "kg_event_places", "kg_event_participants", "kg_dates", "kg_relation_types", "kg_date_conversions",
];
const FUNCTIONS = [
  "kg_edtf_bounds('1580')", "kg_siblings('ann')", "kg_whos_who('ann')", "kg_in_window('1500-01-01', '1700-01-01', true)",
  "kg_merge_union(1, 2)", "kg_people_graph()",
];

async function seed(db: PGlite) {
  await db.exec(`
    insert into kg_sources (source_id, kind, title) values
      ('${SRC}', 'curator', 'Test fixture'), ('${SRC2}', 'curator', 'Second test fixture');

    insert into kg_concepts (slug, type, label) values
      ('pita', 'person', 'ਪਿਤਾ'), ('ma1', 'person', 'ਮਾਂ ਇਕ'), ('ma2', 'person', 'ਮਾਂ ਦੋ'),
      ('ann', 'person', 'ਅੰਨ'), ('ben', 'person', 'ਬੈਨ'), ('cal', 'person', 'ਕੈਲ'), ('dev', 'person', 'ਦੇਵ'),
      ('eve', 'person', 'ਈਵ'), ('fay', 'person', 'ਫੇ'), ('loner', 'person', 'ਇਕੱਲਾ'),
      ('ghar', 'place', 'ਘਰ'), ('test-doctrine', 'doctrine', 'ਸਿਧਾਂਤ'),
      ('ann-birth', 'event', 'ਅੰਨ ਦਾ ਜਨਮ'), ('ann-death', 'event', 'ਅੰਨ ਦਾ ਚਲਾਣਾ'),
      ('ben-birth', 'event', 'ਬੈਨ ਦਾ ਜਨਮ'),
      ('fuzzy-battle', 'event', 'ਜੰਗ'), ('decade-event', 'event', 'ਦਹਾਕਾ'), ('undated-event', 'event', 'ਬਿਨਾ ਤਾਰੀਖ'),
      ('rejected-event', 'event', 'ਰੱਦ');

    insert into kg_unions (key, is_placeholder) values
      ('u1', false), ('u2', false), ('u3', true), ('u4', false), ('u5', false);

    insert into kg_union_members (union_id, person_id, source_id, provenance)
      select u.id, c.id, '${SRC}', 'human_verified'
        from (values ('u1', 'pita'), ('u1', 'ma1'), ('u2', 'pita'), ('u2', 'ma2'),
                     ('u4', 'pita'), ('u4', 'ma1'), ('u5', 'pita'), ('u5', 'ma1')) v (u, p)
        join kg_unions u on u.key = v.u join kg_concepts c on c.slug = v.p;
    insert into kg_union_children (union_id, child_id, birth_order, source_id, provenance)
      select u.id, c.id, v.o, '${SRC}', 'human_verified'
        from (values ('u1', 'ann', 1), ('u1', 'ben', 2), ('u2', 'cal', null), ('u3', 'ann', null),
                     ('u3', 'dev', null), ('u4', 'eve', null), ('u5', 'fay', null)) v (u, p, o)
        join kg_unions u on u.key = v.u join kg_concepts c on c.slug = v.p;

    insert into kg_places (concept_id, lat, lng, modern_name, precision, provenance)
      select id, 31.62, 74.88, 'Home town', 'settlement', 'human_verified' from kg_concepts where slug = 'ghar';

    insert into kg_events (concept_id, event_type, provenance)
      select id, t, 'human_verified'
        from (values ('ann-birth', 'birth'), ('ann-death', 'death'), ('ben-birth', 'birth'),
                     ('fuzzy-battle', 'battle'), ('decade-event', 'other'), ('undated-event', 'other'),
                     ('rejected-event', 'other')) v (s, t)
        join kg_concepts on slug = v.s;
    insert into kg_event_participants (event_id, person_id, role, source_id, provenance)
      select e.id, p.id, v.r, '${SRC}', 'human_verified'
        from (values ('ann-birth', 'ann', 'subject'), ('ann-death', 'ann', 'subject'),
                     ('ben-birth', 'ben', 'subject'), ('fuzzy-battle', 'ann', 'combatant')) v (e, p, r)
        join kg_concepts e on e.slug = v.e join kg_concepts p on p.slug = v.p;
    insert into kg_event_places (event_id, place_id, source_id, provenance)
      select e.id, p.id, '${SRC}', 'human_verified' from kg_concepts e, kg_concepts p
       where e.slug = 'ann-birth' and p.slug = 'ghar';

    insert into kg_dates (concept_id, edtf, as_written, source_id, provenance)
      select c.id, v.d, v.b, '${SRC}', 'human_verified'
        from (values ('ann-birth', '1563-04-15', 'ਵੈਸਾਖ ਵਦੀ 7, 1620'), ('ann-death', '1606', null),
                     ('ben-birth', '1600', null), ('fuzzy-battle', '1580~', null), ('decade-event', '163X', null))
               v (s, d, b)
        join kg_concepts c on c.slug = v.s;
    insert into kg_dates (concept_id, edtf, source_id, provenance, review_status)
      select id, '1550', '${SRC}', 'human_verified', 'rejected' from kg_concepts where slug = 'rejected-event';

    -- associations reuse kg_relations: two sources say ann served pita
    insert into kg_relations (from_concept, to_concept, type, source_id, provenance)
      select a.id, b.id, 'served', s, 'ai_draft'
        from kg_concepts a, kg_concepts b, unnest(array['${SRC}', '${SRC2}']) s
       where a.slug = 'ann' and b.slug = 'pita';
    insert into kg_relations (from_concept, to_concept, type, source_id, provenance)
      select a.id, b.id, 'companion_of', '${SRC}', 'ai_draft'
        from kg_concepts a, kg_concepts b where a.slug = 'cal' and b.slug = 'ann';

    -- a passage that mentions ann
    insert into kg_sources (source_id, kind, title, tier) values ('katha:aaaaaaaaaaaa', 'katha', 'A katha', 'commentary');
    insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash)
      values ('katha:aaaaaaaaaaaa#00001', 'katha:aaaaaaaaaaaa', 0, 'commentary', '{"start_ms":0}', 'ਅੰਨ ਦੀ ਸਾਖੀ', 'aaaaaaaaaaaa');
    insert into kg_mentions (passage_id, concept_id, tagger, provenance)
      select 'katha:aaaaaaaaaaaa#00001', id, 'curator', 'human_verified' from kg_concepts where slug = 'ann';
  `);
}

let db: PGlite;
beforeAll(async () => {
  db = await freshDb({ before: "102_kg_people_seed.sql" });
  await seed(db);
}, 120_000);

const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];
const unionId = async (key: string) => (await one<{ id: number }>("select id::int from kg_unions where key = $1", [key])).id;
const siblings = async (slug: string) =>
  Object.fromEntries(
    (await db.query<{ slug: string; kind: string }>("select slug, kind from kg_siblings($1) order by slug", [slug])).rows.map(
      (r) => [r.slug, r.kind],
    ),
  );

describe("101 people: access", () => {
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

describe("101 people: schema", () => {
  it("takes curator sources with no tier, and still refuses other namespaces", async () => {
    expect(await one("select kind, tier from kg_sources where source_id = $1", [SRC])).toEqual({ kind: "curator", tier: null });
    await expect(db.exec("insert into kg_sources (source_id, kind, title) values ('web:x', 'curator', 'x')")).rejects.toThrow();
    await expect(db.exec("insert into kg_sources (source_id, kind, title) values ('katha:bbbbbbbbbbbb', 'katha', 'x')")).rejects.toThrow();
  });

  it("adds the association types to kg_relations", async () => {
    for (const t of ["served", "companion_of", "met", "fought_with"]) {
      await db.exec(`begin; insert into kg_relations (from_concept, to_concept, type, source_id, provenance)
        select a.id, b.id, '${t}', '${SRC2}', 'ai_draft' from kg_concepts a, kg_concepts b where a.slug = 'ben' and b.slug = 'dev';
        rollback;`);
    }
  });

  it("checks the types at each end of an edge", async () => {
    // a place cannot be a child, a doctrine cannot be a partner, a person cannot be an event's place
    await expect(db.exec(`insert into kg_union_children (union_id, child_id, source_id, provenance)
      select u.id, c.id, '${SRC}', 'ai_draft' from kg_unions u, kg_concepts c where u.key = 'u1' and c.slug = 'ghar'`)).rejects.toThrow(/person/);
    await expect(db.exec(`insert into kg_union_members (union_id, person_id, source_id, provenance)
      select u.id, c.id, '${SRC}', 'ai_draft' from kg_unions u, kg_concepts c where u.key = 'u1' and c.slug = 'test-doctrine'`)).rejects.toThrow(/person/);
    await expect(db.exec(`insert into kg_event_places (event_id, place_id, source_id, provenance)
      select e.id, p.id, '${SRC}', 'ai_draft' from kg_concepts e, kg_concepts p where e.slug = 'ben-birth' and p.slug = 'ann'`)).rejects.toThrow(/place/);
  });

  it("requires a source on every edge and date", async () => {
    await expect(db.exec(`insert into kg_union_children (union_id, child_id, provenance)
      select u.id, c.id, 'ai_draft' from kg_unions u, kg_concepts c where u.key = 'u2' and c.slug = 'dev'`)).rejects.toThrow();
    await expect(db.exec(`insert into kg_dates (concept_id, edtf, provenance)
      select id, '1600', 'ai_draft' from kg_concepts where slug = 'undated-event'`)).rejects.toThrow();
  });

  it("keeps lat and long together and in range", async () => {
    await expect(db.exec(`update kg_places set lat = null where true`)).rejects.toThrow();
    await expect(db.exec(`update kg_places set lat = 91 where true`)).rejects.toThrow();
  });

  it("labels earlier names and transliterations", async () => {
    await db.exec(`insert into kg_concept_labels (concept_id, label, kind)
      select id, 'Old Home', 'former' from kg_concepts where slug = 'ghar';
      insert into kg_concept_labels (concept_id, label, kind)
      select id, 'Ghar', 'transliteration' from kg_concepts where slug = 'ghar';`);
  });
});

describe("101 relation types: a table, not a fixed list", () => {
  it("keeps each type's wording for both directions, and its category", async () => {
    expect(await one("select label, inverse_label, category, is_symmetric as symmetric from kg_relation_types where code = 'served'"))
      .toEqual({ label: "served", inverse_label: "served by", category: "association", symmetric: false });
    expect(await one("select label, is_symmetric as symmetric from kg_relation_types where code = 'fought_with'"))
      .toEqual({ label: "fought alongside", symmetric: true });
    expect(await one("select category from kg_relation_types where code = 'close_to'")).toEqual({ category: "concept" });
  });

  it("adds a type with a row, no migration needed", async () => {
    await db.exec(`insert into kg_relation_types (code, label, inverse_label, category)
                     values ('studied_under', 'studied under', 'taught', 'association');
                   insert into kg_relations (from_concept, to_concept, type, source_id, provenance)
                     select a.id, b.id, 'studied_under', '${SRC}', 'ai_draft'
                       from kg_concepts a, kg_concepts b where a.slug = 'ben' and b.slug = 'pita';`);
    expect(await one(`select count(*)::int as n from kg_relations where type = 'studied_under'`)).toEqual({ n: 1 });
  });

  it("refuses a relation of a type the table doesn't have, and deleting a type in use", async () => {
    await expect(db.exec(`insert into kg_relations (from_concept, to_concept, type, source_id, provenance)
      select a.id, b.id, 'is_obviously', '${SRC}', 'ai_draft' from kg_concepts a, kg_concepts b where a.slug = 'ben' and b.slug = 'pita'`))
      .rejects.toThrow();
    await expect(db.exec("delete from kg_relation_types where code = 'served'")).rejects.toThrow();
  });

  it("rewords a type everywhere by editing its row", async () => {
    await db.exec("update kg_relation_types set label = 'in the service of', inverse_label = 'served by' where code = 'served'");
    try {
      const { w } = await one<{ w: Record<string, any> }>("select kg_whos_who('ann') as w");
      expect(w.associations).toContainEqual(expect.objectContaining({ slug: "pita", type: "served", relation: "in the service of", category: "association" }));
      const { w: p } = await one<{ w: Record<string, any> }>("select kg_whos_who('pita') as w");
      expect(p.associations).toContainEqual(expect.objectContaining({ slug: "ann", type: "served", direction: "in", relation: "served by" }));
      const { g } = await one<{ g: Record<string, any[]> }>("select kg_people_graph() as g");
      expect(g.associations).toContainEqual(expect.objectContaining({ from: "ann", to: "pita", relation: "in the service of", symmetric: false }));
    } finally {
      await db.exec("update kg_relation_types set label = 'served' where code = 'served'");
    }
  });
});

describe("101 time: EDTF bounds", () => {
  const cases: [string, string, string][] = [
    ["1580", "1580-01-01", "1580-12-31"],
    ["1580~", "1578-01-01", "1582-12-31"],         // approximate: +-2 years
    ["1580?", "1575-01-01", "1585-12-31"],         // uncertain: +-5 years
    ["1580%", "1575-01-01", "1585-12-31"],         // both: the wider
    ["163X", "1630-01-01", "1639-12-31"],          // any year in the 1630s
    ["16XX", "1600-01-01", "1699-12-31"],
    ["1580-04", "1580-04-01", "1580-04-30"],
    ["1580-02", "1580-02-01", "1580-02-29"],       // proleptic Gregorian leap year
    ["1580-XX", "1580-01-01", "1580-12-31"],
    ["1581-09-01", "1581-09-01", "1581-09-01"],
    ["1581-09-XX", "1581-09-01", "1581-09-30"],
    ["1574/1581", "1574-01-01", "1581-12-31"],     // an interval
    ["1606-05-30/1644~", "1606-05-30", "1646-12-31"],
    ["[1609..1612]", "1609-01-01", "1612-12-31"],  // one of a range
    ["[1609,1617]", "1609-01-01", "1617-12-31"],   // one of a set
  ];
  for (const [edtf, earliest, latest] of cases) {
    it(`reads ${edtf}`, async () => {
      expect(await one("select earliest::text, latest::text from kg_edtf_bounds($1)", [edtf])).toEqual({ earliest, latest });
    });
  }

  it("marks the certain part: the middle of an interval, or an exact day", async () => {
    const solid = async (e: string) => one("select solid_from::text, solid_to::text from kg_edtf_bounds($1)", [e]);
    expect(await solid("1581/1606")).toEqual({ solid_from: "1581-12-31", solid_to: "1606-01-01" });
    expect(await solid("1581-09-01")).toEqual({ solid_from: "1581-09-01", solid_to: "1581-09-01" });
    expect(await solid("1581-09-01~")).toEqual({ solid_from: null, solid_to: null });
    expect(await solid("1580")).toEqual({ solid_from: null, solid_to: null });
  });

  it("leaves an open end open", async () => {
    expect(await one("select earliest::text, latest::text from kg_edtf_bounds('1600/..')")).toEqual({ earliest: "1600-01-01", latest: null });
    expect(await one("select earliest::text, latest::text from kg_edtf_bounds('../1600')")).toEqual({ earliest: null, latest: "1600-12-31" });
  });

  for (const bad of ["", "sometime", "1580-13", "1580-02-30", "15", "1606/1574", "../.."]) {
    it(`refuses "${bad}"`, async () => {
      await expect(db.query("select * from kg_edtf_bounds($1)", [bad])).rejects.toThrow();
    });
  }

  it("fills a date's earliest and latest from its EDTF and keeps the Bikrami date as given", async () => {
    expect(
      await one(`select d.earliest::text, d.latest::text, d.as_written from kg_dates d join kg_concepts c on c.id = d.concept_id
                  where c.slug = 'ann-birth'`),
    ).toEqual({ earliest: "1563-04-15", latest: "1563-04-15", as_written: "ਵੈਸਾਖ ਵਦੀ 7, 1620" });
    await expect(db.exec(`insert into kg_dates (concept_id, edtf, source_id, provenance)
      select id, 'circa then', '${SRC}', 'ai_draft' from kg_concepts where slug = 'undated-event'`)).rejects.toThrow();
  });
});

describe("101 time: overlap with a window", () => {
  const inWindow = async (from: string, to: string, undated = true) =>
    (
      await db.query<{ slug: string; kind: string; undated: boolean }>(
        "select slug, kind, undated from kg_in_window($1, $2, $3) order by kind, slug",
        [from, to, undated],
      )
    ).rows;
  const slugs = async (from: string, to: string, undated = true) => (await inWindow(from, to, undated)).map((r) => r.slug);

  it("keeps a fuzzy date while its widened end still overlaps", async () => {
    expect(await slugs("1582-06-01", "1590-01-01", false)).toContain("fuzzy-battle");   // 1580~ reaches 1582
    expect(await slugs("1583-01-01", "1590-01-01", false)).not.toContain("fuzzy-battle");
  });

  it("treats 163X as the whole decade", async () => {
    expect(await slugs("1639-06-01", "1639-07-01", false)).toContain("decade-event");
    expect(await slugs("1640-01-01", "1650-01-01", false)).not.toContain("decade-event");
  });

  it("spans a person from birth to death", async () => {
    expect(await slugs("1590-01-01", "1591-01-01", false)).toContain("ann");
    expect(await slugs("1607-01-01", "1610-01-01", false)).not.toContain("ann");
  });

  it("bounds a life with no death date by the 110-year cap, for filtering only", async () => {
    expect(await slugs("1700-01-01", "1705-01-01", false)).toContain("ben");     // born 1600
    expect(await slugs("1711-01-01", "1720-01-01", false)).not.toContain("ben");
  });

  it("returns undated items flagged, or hides them", async () => {
    const all = await inWindow("1500-01-01", "1700-01-01", true);
    expect(all).toEqual(expect.arrayContaining([
      { slug: "undated-event", kind: "event", undated: true },
      { slug: "loner", kind: "person", undated: true },
    ]));
    expect(await slugs("1500-01-01", "1700-01-01", false)).not.toContain("undated-event");
  });

  it("ignores rejected dates", async () => {
    const rows = await inWindow("1549-01-01", "1551-01-01", true);
    expect(rows).toContainEqual({ slug: "rejected-event", kind: "event", undated: true });
  });

  it("includes dated unions", async () => {
    await db.exec(`insert into kg_dates (union_id, edtf, source_id, provenance)
      select id, '1560', '${SRC}', 'ai_draft' from kg_unions where key = 'u1'`);
    const rows = await inWindow("1560-01-01", "1560-12-31", false);
    expect(rows.filter((r) => r.kind === "union").map((r) => r.slug)).toEqual(["u1"]);
  });
});

describe("101 kin: siblings are worked out, not stored", () => {
  it("tells full, half and unknown apart", async () => {
    expect(await siblings("ann")).toEqual({ ben: "full", cal: "half", dev: "unknown", eve: "full", fay: "full" });
    expect(await siblings("cal")).toEqual({ ann: "half", ben: "half", eve: "half", fay: "half" });
    expect(await siblings("dev")).toEqual({ ann: "unknown" });
  });

  it("counts two named unions of the same couple as full siblings", async () => {
    expect((await siblings("eve")).fay).toBe("full");
  });

  it("has no siblings for someone with no parents", async () => {
    expect(await siblings("loner")).toEqual({});
  });

  it("ignores rejected kin claims", async () => {
    await db.exec(`update kg_union_children set review_status = 'rejected'
                    where child_id = (select id from kg_concepts where slug = 'cal')`);
    expect(await siblings("ann")).not.toHaveProperty("cal");
    await db.exec(`update kg_union_children set review_status = 'unreviewed'
                    where child_id = (select id from kg_concepts where slug = 'cal')`);
  });
});

describe("101 kin: merging a placeholder", () => {
  it("refuses to merge a union into itself or into a merged union", async () => {
    await expect(db.query("select kg_merge_union($1, $1)", [await unionId("u3")])).rejects.toThrow();
  });

  it("moves every claim, keeps its source, logs the merge, and upgrades the siblings", async () => {
    // A second source places dev with ann's parents: merge the placeholder into u1.
    await db.exec(`insert into kg_dates (union_id, edtf, source_id, provenance)
      select id, '1555~', '${SRC2}', 'ai_draft' from kg_unions where key = 'u3'`);
    const u1 = await unionId("u1");
    const u3 = await unionId("u3");
    const devRow = await one<{ id: number; source_id: string; provenance: string }>(
      `select k.id::int, k.source_id, k.provenance from kg_union_children k join kg_concepts c on c.id = k.child_id
        where k.union_id = $1 and c.slug = 'dev'`, [u3],
    );

    const moved = await one<{ kg_merge_union: number }>("select kg_merge_union($1, $2)", [u3, u1]);
    // dev's child claim and the union date move; ann's placeholder claim is an exact duplicate of
    // her u1 claim (same source, no passage), so it is dropped and counted
    expect(moved.kg_merge_union).toBe(2);
    expect(await one("select from_union::int, into_union::int, moved::int, dropped::int from kg_union_merges"))
      .toEqual({ from_union: u3, into_union: u1, moved: 2, dropped: 1 });

    expect(await one("select id::int, source_id, provenance, union_id::int from kg_union_children where id = $1", [devRow.id]))
      .toEqual({ ...devRow, union_id: u1 });
    expect(await one("select merged_into::int from kg_unions where id = $1", [u3])).toEqual({ merged_into: u1 });
    expect(await one("select count(*)::int as n from kg_dates where union_id = $1", [u1])).toEqual({ n: 2 });
    expect(await one("select count(*)::int as n from kg_union_children where union_id = $1", [u3])).toEqual({ n: 0 });

    expect(await siblings("dev")).toMatchObject({ ann: "full", ben: "full" });
  });

  it("refuses to merge a union that has already been merged", async () => {
    await expect(db.query("select kg_merge_union($1, $2)", [await unionId("u3"), await unionId("u2")])).rejects.toThrow(/merged/);
  });

  it("drops only an exact duplicate claim (same person, source and passage) and keeps the target's", async () => {
    // u4 and u5 are the same couple: merging them collapses the duplicate member rows.
    const u4 = await unionId("u4");
    const u5 = await unionId("u5");
    await db.query("select kg_merge_union($1, $2)", [u5, u4]);
    expect(await one("select count(*)::int as n from kg_union_members where union_id = $1", [u4])).toEqual({ n: 2 });
    expect(await one("select dropped::int from kg_union_merges where from_union = $1", [u5])).toEqual({ dropped: 2 });
    expect(await one("select count(*)::int as n from kg_union_children where union_id = $1", [u4])).toEqual({ n: 2 });
  });
});

describe("101 who's who", () => {
  it("returns a person, their edges one step out, and the passages that mention them", async () => {
    const { kg_whos_who: w } = await one<{ kg_whos_who: Record<string, any> }>("select kg_whos_who('ann')");
    expect(w.person).toMatchObject({ slug: "ann", label: "ਅੰਨ", type: "person" });
    expect(w.lifespan).toMatchObject({ earliest: "1563-04-15", latest: "1606-12-31" });
    expect(w.parents.flatMap((u: any) => u.members.map((m: any) => m.slug)).sort()).toEqual(["ma1", "pita"]);
    expect(w.siblings).toEqual(expect.arrayContaining([{ slug: "ben", label: "ਬੈਨ", kind: "full" }]));
    expect(w.associations).toContainEqual(
      expect.objectContaining({ slug: "pita", type: "served", direction: "out", sources: 2 }),
    );
    expect(w.associations).toContainEqual(expect.objectContaining({ slug: "cal", type: "companion_of", direction: "in", sources: 1 }));
    expect(w.events.map((e: any) => e.slug).sort()).toEqual(["ann-birth", "ann-death", "fuzzy-battle"]);
    expect(w.events.find((e: any) => e.slug === "ann-birth")).toMatchObject({ role: "subject", place: { slug: "ghar" } });
    expect(w.passages).toEqual([expect.objectContaining({ passage_id: "katha:aaaaaaaaaaaa#00001", title: "A katha" })]);
  });

  it("lists a parent's unions with partners and children", async () => {
    const { kg_whos_who: w } = await one<{ kg_whos_who: Record<string, any> }>("select kg_whos_who('pita')");
    const childrenWith = (partner: string) =>
      w.unions
        .filter((u: any) => u.partners.some((p: any) => p.slug === partner))
        .flatMap((u: any) => u.children.map((c: any) => c.slug))
        .sort();
    expect(w.unions).toHaveLength(3); // u1, u2, u4 (u3 and u5 were merged away)
    expect(w.unions.every((u: any) => !u.partners.some((p: any) => p.slug === "pita"))).toBe(true);
    expect(childrenWith("ma1")).toEqual(["ann", "ben", "dev", "eve", "fay"]);
    expect(childrenWith("ma2")).toEqual(["cal"]);
  });

  it("returns null for an unknown slug", async () => {
    expect(await one("select kg_whos_who('nobody') as w")).toEqual({ w: null });
  });
});

describe("101 people graph (for the views)", () => {
  it("returns every person, union, place, event and association, with merged unions left out", async () => {
    const { kg_people_graph: g } = await one<{ kg_people_graph: Record<string, any[]> }>("select kg_people_graph()");
    expect(g.people.map((p) => p.slug)).toEqual(expect.arrayContaining(["ann", "pita", "loner"]));
    expect(g.unions.map((u) => u.key)).not.toContain("u3");
    expect(g.places).toContainEqual(expect.objectContaining({ slug: "ghar", lat: 31.62, lng: 74.88 }));
    expect(g.events.find((e) => e.slug === "ann-birth")).toMatchObject({ place: "ghar", participants: [{ slug: "ann", role: "subject" }] });
    expect(g.associations).toContainEqual(expect.objectContaining({ from: "ann", to: "pita", type: "served", sources: 2 }));
  });
});

describe("101 Bikrami dates: the source's date is the record", () => {
  // Each test gets its own event, so the window tests above are untouched.
  const event = async (slug: string) => {
    await db.exec(`insert into kg_concepts (slug, type, label) values ('${slug}', 'event', '${slug}');
                   insert into kg_events (concept_id, event_type, provenance) select id, 'other', 'ai_draft' from kg_concepts where slug = '${slug}';`);
  };
  const addDate = async (slug: string, cols: Record<string, unknown>) => {
    const keys = Object.keys(cols);
    const vals = keys.map((k) => cols[k]);
    const r = await db.query<{ id: number }>(
      `insert into kg_dates (concept_id, ${keys.join(", ")}, source_id, provenance)
       select id, ${keys.map((_, i) => `$${i + 2}`).join(", ")}, '${SRC}', 'ai_draft' from kg_concepts where slug = $1 returning id::int`,
      [slug, ...vals],
    );
    return r.rows[0].id;
  };
  const bounds = async (id: number) =>
    one<{ earliest: string; latest: string }>("select earliest::text, latest::text from kg_dates where id = $1", [id]);

  it("stores a lunar Bikrami date as given, with no EDTF, and gives it rough Gregorian bounds", async () => {
    await event("bk-poh");
    const id = await addDate("bk-poh", {
      calendar: "bikrami_lunar", samvat: 1723, bk_month: 10, paksha: "sudi", tithi: 7, year_start: "chet",
      as_written: "ਪੋਹ ਸੁਦੀ 7, 1723",
    });
    const b = await bounds(id);
    expect(b.earliest <= "1666-12-22" && b.latest >= "1667-01-05").toBe(true);   // wide enough
    expect(b.latest < "1667-06-01" && b.earliest > "1666-06-01").toBe(true);     // but only a few months
    expect(await one("select kg_date_label(d) as l from kg_dates d where id = $1", [id])).toEqual({ l: "Poh sudi 7, Samvat 1723" });
  });

  it("widens Chet to Assu by a year when the year's start (Chet or Kartik) is unknown", async () => {
    await event("bk-vaisakh");
    const known = await addDate("bk-vaisakh", { calendar: "bikrami_lunar", samvat: 1620, bk_month: 2, paksha: "vadi", tithi: 7, year_start: "chet" });
    const unknown = await addDate("bk-vaisakh", { calendar: "bikrami_lunar", samvat: 1620, bk_month: 2, paksha: "vadi", tithi: 7, year_start: "unknown" });
    expect((await bounds(known)).latest < "1564-01-01").toBe(true);
    expect((await bounds(unknown)).latest > "1564-04-01").toBe(true);
    expect((await bounds(unknown)).earliest).toBe((await bounds(known)).earliest);
  });

  it("stores a solar date (pravishte) and a date with only a year", async () => {
    await event("bk-solar");
    const solar = await addDate("bk-solar", { calendar: "bikrami_solar", samvat: 1723, bk_month: 10, pravishte: 23, year_start: "chet" });
    expect(await one("select kg_date_label(d) as l from kg_dates d where id = $1", [solar])).toEqual({ l: "23 Poh, Samvat 1723" });
    const yearOnly = await addDate("bk-solar", { calendar: "bikrami_lunar", samvat: 1700, year_start: "unknown" });
    const b = await bounds(yearOnly);
    expect(b.earliest.slice(0, 4)).toBe("1643");
    expect(Number(b.latest.slice(0, 4))).toBe(1644);
  });

  it("refuses a Bikrami date that mixes lunar and solar days, lacks a samvat, or is out of range", async () => {
    await event("bk-bad");
    await expect(addDate("bk-bad", { calendar: "bikrami_lunar", samvat: 1723, bk_month: 10, paksha: "sudi", tithi: 7, pravishte: 23 })).rejects.toThrow();
    await expect(addDate("bk-bad", { calendar: "bikrami_lunar", bk_month: 10 })).rejects.toThrow();
    await expect(addDate("bk-bad", { calendar: "bikrami_lunar", samvat: 1723, bk_month: 13 })).rejects.toThrow();
    await expect(addDate("bk-bad", { calendar: "bikrami_lunar", samvat: 1723, bk_month: 10, paksha: "sudi", tithi: 16 })).rejects.toThrow();
    await expect(addDate("bk-bad", { calendar: "bikrami_lunar", samvat: 1723, edtf: "1666" })).rejects.toThrow();
    await expect(addDate("bk-bad", { calendar: "gregorian" })).rejects.toThrow();   // a Gregorian date needs its EDTF
  });

  it("narrows the bounds to the conversion candidates, skipping rejected ones and weekday mismatches", async () => {
    await event("bk-conv");
    const id = await addDate("bk-conv", { calendar: "bikrami_lunar", samvat: 1723, bk_month: 10, paksha: "sudi", tithi: 7, weekday: 6 });
    const coarse = await bounds(id);
    // two readings: 22 Dec 1666 (Julian) = 1 Jan 1667 (Gregorian), a Saturday; and a day later, a Sunday
    await db.query(`insert into kg_date_conversions (date_id, jdn, reading, method, provenance)
                    values ($1, 2329920, '{"month_system":"purnimanta"}', 'test', 'computed'),
                           ($1, 2329921, '{"month_system":"amanta"}', 'test', 'computed')`, [id]);
    expect(await one("select gregorian::text, julian, weekday, weekday_matches from kg_date_conversions where date_id = $1 and jdn = 2329920", [id]))
      .toEqual({ gregorian: "1667-01-01", julian: "1666-12-22", weekday: 6, weekday_matches: true });
    // the Sunday candidate contradicts the source's Saturday, so only 1 Jan counts
    expect(await bounds(id)).toEqual({ earliest: "1667-01-01", latest: "1667-01-01" });
    await db.query("update kg_date_conversions set review_status = 'rejected' where date_id = $1 and jdn = 2329920", [id]);
    expect(await bounds(id)).toEqual(coarse);   // nothing usable left: back to the rough bounds
  });

  it("converts a Julian date to Gregorian bounds", async () => {
    await event("bk-julian");
    const id = await addDate("bk-julian", { calendar: "julian", edtf: "1704-12-22" });
    expect(await bounds(id)).toEqual({ earliest: "1705-01-02", latest: "1705-01-02" });
    expect(await one("select kg_date_label(d) as l from kg_dates d where id = $1", [id])).toEqual({ l: "1704-12-22 (Julian)" });
    expect(await one("select kg_julian_to_gregorian(1699, 3, 29)::text as g")).toEqual({ g: "1699-04-08" });
  });

  it("labels Bikrami dates in who's who and the people graph", async () => {
    await db.exec(`insert into kg_event_participants (event_id, person_id, role, source_id, provenance)
                     select e.id, p.id, 'subject', '${SRC}', 'ai_draft' from kg_concepts e, kg_concepts p
                      where e.slug = 'bk-poh' and p.slug = 'loner'`);
    const { w } = await one<{ w: Record<string, any> }>("select kg_whos_who('loner') as w");
    expect(w.events.find((e: any) => e.slug === "bk-poh").date_label).toBe("Poh sudi 7, Samvat 1723");
    const { g } = await one<{ g: Record<string, any[]> }>("select kg_people_graph() as g");
    expect(g.events.find((e: any) => e.slug === "bk-poh").date_label).toBe("Poh sudi 7, Samvat 1723");
  });
});
