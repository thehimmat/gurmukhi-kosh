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
  "kg_event_places", "kg_event_participants", "kg_dates", "kg_relation_types",
];
const FUNCTIONS = [
  "kg_edtf_bounds('1580')", "kg_siblings('ann')", "kg_whos_who('ann')", "kg_in_window(1557, 1757, true)",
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

    -- ann: born Vaisakh vadi 7, Samvat 1620 (amanta, counted from Chet); died c. Samvat 1663
    insert into kg_dates (concept_id, samvat, bk_month, paksha, tithi, year_start, month_system, as_written, source_id, provenance)
      select id, 1620, 2, 'vadi', 7, 'chet', 'amanta', 'ਵੈਸਾਖ ਵਦੀ 7, 1620', '${SRC}', 'human_verified'
        from kg_concepts where slug = 'ann-birth';
    insert into kg_dates (concept_id, samvat_approx, source_id, provenance)
      select c.id, v.a, '${SRC}', 'human_verified'
        from (values ('ann-death', '1663'), ('ben-birth', '1657'), ('fuzzy-battle', '1637~'), ('decade-event', '169X')) v (s, a)
        join kg_concepts c on c.slug = v.s;
    insert into kg_dates (concept_id, samvat_approx, source_id, provenance, review_status)
      select id, '1607', '${SRC}', 'human_verified', 'rejected' from kg_concepts where slug = 'rejected-event';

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
    await expect(db.exec("insert into kg_sources (source_id, kind, title) values ('blog:x', 'curator', 'x')")).rejects.toThrow();
    await expect(db.exec("insert into kg_sources (source_id, kind, title) values ('katha:bbbbbbbbbbbb', 'katha', 'x')")).rejects.toThrow();
  });

  it("takes web sources, each with its URL", async () => {
    await db.exec(`insert into kg_sources (source_id, kind, title, tier, url)
                     values ('web:example-page', 'web', 'An example page', 'commentary', 'https://example.org/page')`);
    await expect(db.exec("insert into kg_sources (source_id, kind, title, tier) values ('web:no-url', 'web', 'x', 'commentary')")).rejects.toThrow();
    await expect(db.exec("insert into kg_sources (source_id, kind, title, tier, url) values ('web:x', 'katha', 'x', 'commentary', 'https://x.org')")).rejects.toThrow();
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
    await expect(db.exec(`insert into kg_dates (concept_id, samvat, provenance)
      select id, 1657, 'ai_draft' from kg_concepts where slug = 'undated-event'`)).rejects.toThrow();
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

  it("is only a parser here: the graph's dates are Bikrami, and keep no Gregorian column", async () => {
    const cols = (await db.query<{ column_name: string; data_type: string }>(
      "select column_name, data_type from information_schema.columns where table_name = 'kg_dates'")).rows;
    expect(cols.filter((c) => c.data_type === "date")).toEqual([]);
    expect(cols.map((c) => c.column_name)).not.toContain("edtf");
  });
});

describe("101 time: overlap with a window, in Samvat years", () => {
  const inWindow = async (from: number, to: number, undated = true) =>
    (
      await db.query<{ slug: string; kind: string; undated: boolean }>(
        "select slug, kind, undated from kg_in_window($1, $2, $3) order by kind, slug",
        [from, to, undated],
      )
    ).rows;
  const slugs = async (from: number, to: number, undated = true) => (await inWindow(from, to, undated)).map((r) => r.slug);

  it("keeps a fuzzy date while its widened end still overlaps", async () => {
    expect(await slugs(1639.5, 1647, false)).toContain("fuzzy-battle");     // 1637~ reaches into 1639
    expect(await slugs(1640.5, 1647, false)).not.toContain("fuzzy-battle");
  });

  it("treats 169X as the whole decade", async () => {
    expect(await slugs(1699.5, 1699.6, false)).toContain("decade-event");
    expect(await slugs(1700.5, 1710, false)).not.toContain("decade-event");
  });

  it("spans a person from birth to death", async () => {
    expect(await slugs(1647, 1648, false)).toContain("ann");
    expect(await slugs(1665, 1667, false)).not.toContain("ann");
  });

  it("bounds a life with no death date by the 110-year cap, for filtering only", async () => {
    expect(await slugs(1757, 1762, false)).toContain("ben");     // born Samvat 1657
    expect(await slugs(1769, 1777, false)).not.toContain("ben");
  });

  it("returns undated items flagged, or hides them", async () => {
    const all = await inWindow(1557, 1757, true);
    expect(all).toEqual(expect.arrayContaining([
      { slug: "undated-event", kind: "event", undated: true },
      { slug: "loner", kind: "person", undated: true },
    ]));
    expect(await slugs(1557, 1757, false)).not.toContain("undated-event");
  });

  it("ignores rejected dates", async () => {
    expect(await inWindow(1606, 1608, true)).toContainEqual({ slug: "rejected-event", kind: "event", undated: true });
  });

  it("includes dated unions", async () => {
    await db.exec(`insert into kg_dates (union_id, samvat_approx, source_id, provenance)
      select id, '1617', '${SRC}', 'ai_draft' from kg_unions where key = 'u1'`);
    const rows = await inWindow(1617.2, 1617.8, false);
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
    await db.exec(`insert into kg_dates (union_id, samvat_approx, source_id, provenance)
      select id, '1612~', '${SRC2}', 'ai_draft' from kg_unions where key = 'u3'`);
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
    expect(w.lifespan).toMatchObject({ earliest: 1620.1417, latest: 1664, birth_label: "Vaisakh vadi 7, Samvat 1620", death_label: "Samvat 1663" });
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

describe("101 dates: strictly Bikrami", () => {
  // Each test gets its own event, so the window tests above are untouched.
  let n = 0;
  const event = async () => {
    const slug = `bk-${++n}`;
    await db.exec(`insert into kg_concepts (slug, type, label) values ('${slug}', 'event', '${slug}');
                   insert into kg_events (concept_id, event_type, provenance) select id, 'other', 'ai_draft' from kg_concepts where slug = '${slug}';`);
    return slug;
  };
  const addDate = async (slug: string, cols: Record<string, unknown>) => {
    const keys = Object.keys(cols);
    const r = await db.query<{ id: number }>(
      `insert into kg_dates (concept_id, ${keys.join(", ")}, source_id, provenance)
       select id, ${keys.map((_, i) => `$${i + 2}`).join(", ")}, '${SRC}', 'ai_draft' from kg_concepts where slug = $1 returning id::int`,
      [slug, ...keys.map((k) => cols[k])],
    );
    return r.rows[0].id;
  };
  const pos = async (id: number) =>
    one<{ earliest: number; latest: number; solid_from: number | null; solid_to: number | null }>(
      "select earliest::float8, latest::float8, solid_from::float8, solid_to::float8 from kg_dates where id = $1", [id]);
  const label = async (id: number) => (await one<{ l: string }>("select kg_date_label(d) as l from kg_dates d where id = $1", [id])).l;

  it("places a lunar date at its day within the Samvat year, and labels it", async () => {
    const id = await addDate(await event(), {
      samvat: 1723, bk_month: 10, paksha: "sudi", tithi: 7, year_start: "chet", as_written: "ਪੋਹ ਸੁਦੀ 7, 1723",
    });
    expect(await pos(id)).toEqual({ earliest: 1723.7667, latest: 1723.7694, solid_from: 1723.7667, solid_to: 1723.7694 });
    expect(await label(id)).toBe("Poh sudi 7, Samvat 1723");
  });

  it("widens a vadi date over both month systems when the system is unknown, but not a sudi date", async () => {
    const slug = await event();
    const amanta = await pos(await addDate(slug, { samvat: 1620, bk_month: 2, paksha: "vadi", tithi: 7, year_start: "chet", month_system: "amanta" }));
    const purnimanta = await pos(await addDate(slug, { samvat: 1620, bk_month: 2, paksha: "vadi", tithi: 7, year_start: "chet", month_system: "purnimanta" }));
    const unknown = await pos(await addDate(slug, { samvat: 1620, bk_month: 2, paksha: "vadi", tithi: 7, year_start: "chet" }));
    expect(purnimanta.earliest).toBeLessThan(amanta.earliest);   // the dark half comes first in purnimanta
    expect(unknown).toMatchObject({ earliest: purnimanta.earliest, latest: amanta.latest, solid_from: null });
  });

  it("puts Chet to Assu a year later when the samvat starts at Kartik, and spans both when unknown", async () => {
    const slug = await event();
    const chet = await pos(await addDate(slug, { samvat: 1620, bk_month: 2, year_start: "chet" }));
    const kartik = await pos(await addDate(slug, { samvat: 1620, bk_month: 2, year_start: "kartik" }));
    const unknown = await pos(await addDate(slug, { samvat: 1620, bk_month: 2 }));
    expect(kartik.earliest).toBeCloseTo(chet.earliest + 1, 4);
    expect(unknown).toMatchObject({ earliest: chet.earliest, latest: kartik.latest });
    const poh = await pos(await addDate(slug, { samvat: 1620, bk_month: 10 }));   // Katak to Phaggan: no shift
    expect(poh).toMatchObject({ earliest: 1620.75, latest: 1620.8333 });
  });

  it("stores a solar date and a whole samvat", async () => {
    const slug = await event();
    const solar = await addDate(slug, { calendar: "bikrami_solar", samvat: 1723, bk_month: 10, pravishte: 23, year_start: "chet" });
    expect(await label(solar)).toBe("23 Poh, Samvat 1723");
    expect(await pos(await addDate(slug, { samvat: 1700, year_start: "chet" }))).toMatchObject({ earliest: 1700, latest: 1701 });
  });

  it("takes year-level approximations in EDTF syntax, and labels them in words", async () => {
    const slug = await event();
    const cases: [string, string, number, number][] = [
      ["1670~", "c. Samvat 1670", 1668, 1673],
      ["1670?", "Samvat 1670?", 1665, 1676],
      ["167X", "Samvat 1670s", 1670, 1680],
      ["1631/1638", "Samvat 1631–1638", 1631, 1639],
      ["[1693,1694]", "Samvat 1693 or 1694", 1693, 1695],
      ["[1666..1676]", "some time in Samvat 1666–1676", 1666, 1677],
    ];
    for (const [a, l, lo, hi] of cases) {
      const id = await addDate(slug, { samvat_approx: a });
      expect(await label(id), a).toBe(l);
      expect(await pos(id), a).toMatchObject({ earliest: lo, latest: hi });
    }
  });

  it("refuses what is not a Bikrami date", async () => {
    const slug = await event();
    const bad: Record<string, unknown>[] = [
      { samvat: 1723, bk_month: 10, paksha: "sudi", tithi: 7, pravishte: 23 },  // lunar and solar at once
      { bk_month: 10 },                                                         // no samvat
      { samvat: 1723, samvat_approx: "1723" },                                  // both
      { samvat: 1723, bk_month: 13 },
      { samvat: 1723, bk_month: 10, paksha: "sudi", tithi: 16 },
      { samvat: 1723, bk_month: 10, tithi: 7 },                                 // tithi without sudi/vadi
      { samvat_approx: "1723", bk_month: 10 },
      { samvat_approx: "1723-04" },                                             // Gregorian-style month
      { samvat_approx: "circa 1723" },
    ];
    for (const b of bad) await expect(addDate(slug, b), JSON.stringify(b)).rejects.toThrow();
  });

  it("dates a span by its start and end, and reads them together", async () => {
    const slug = await event();
    await addDate(slug, { point: "start", samvat: 1638, bk_month: 6, paksha: "sudi", tithi: 3, year_start: "chet" });
    await addDate(slug, { point: "end", samvat: 1663, bk_month: 3, paksha: "sudi", tithi: 4, year_start: "chet" });
    expect(await one("select kg_event_date_label(id) as l from kg_concepts where slug = $1", [slug]))
      .toEqual({ l: "from Bhadon sudi 3, Samvat 1638 to Jeth sudi 4, Samvat 1663" });
    const w = await one<{ earliest: number; latest: number; solid_from: number; solid_to: number }>(
      "select earliest::float8, latest::float8, solid_from::float8, solid_to::float8 from kg_in_window(0, 3000, false) where slug = $1", [slug]);
    expect(w.earliest).toBeCloseTo(1638.4222, 3);
    expect(w.latest).toBeCloseTo(1663.1778, 3);
    expect(w.solid_from).toBeCloseTo(1638.425, 3);    // certain from the day after it starts
    expect(w.solid_to).toBeCloseTo(1663.175, 3);      // to the day it ends
  });

  it("labels dates in who's who and the people graph", async () => {
    const slug = await event();
    await addDate(slug, { samvat: 1723, bk_month: 10, paksha: "sudi", tithi: 7, year_start: "chet" });
    await db.exec(`insert into kg_event_participants (event_id, person_id, role, source_id, provenance)
                     select e.id, p.id, 'host', '${SRC}', 'ai_draft' from kg_concepts e, kg_concepts p
                      where e.slug = '${slug}' and p.slug = 'loner'`);
    const { w } = await one<{ w: Record<string, any> }>("select kg_whos_who('loner') as w");
    expect(w.events.find((e: any) => e.slug === slug).date_label).toBe("Poh sudi 7, Samvat 1723");
    const { g } = await one<{ g: Record<string, any[]> }>("select kg_people_graph() as g");
    expect(g.events.find((e: any) => e.slug === slug).date_label).toBe("Poh sudi 7, Samvat 1723");
  });
});
