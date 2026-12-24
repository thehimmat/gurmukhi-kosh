/**
 * Migration 107: merging duplicate concepts, renamed names, English names in the people views,
 * and place coordinates.
 *
 *   kg_merge_concept(from, into)   points everything at `into`, drops rows that would duplicate,
 *                                  keeps `from`'s name as an alternate name and remembers the old
 *                                  slug, so reloading an old bundle lands on `into`.
 *   kg_load_bundle                 a "renamed" assumed_name row is an alternate name.
 *   kg_people_graph                a person with no transliteration shows their English name.
 *   kg_set_place_coords(places)    fills coordinates only where a place has none.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

const SRC = "katha:22b0666bd316";
const P0 = `${SRC}#00000`;
const P1 = `${SRC}#00060`;

const ref = (slug: string, type: string, label: string, english: string, extra: object = {}) =>
  ({ slug, type, label, english, ...extra });
const HARGOBIND = ref("guru-hargobind", "person", "ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ", "Guru Hargobind");
const JETHA = ref("jetha", "person", "ਜੇਠਾ", "Jetha");
const BHAI_JETHA = ref("bhai-jetha", "person", "ਭਾਈ ਜੇਠਾ", "Bhai Jetha");
const DILBAGH = ref("dilbagh", "animal", "ਦਿਲਬਾਗ", "Dilbagh");
const KANGAR = ref("kangar", "place", "ਕਾਂਗੜ", "Kangar");
const BATTLE = ref("battle-at-kangar", "event", "Battle at Kangar", "Battle at Kangar", { event_type: "battle" });

const c = (kind: string, passage_id: string, subject_ref: object, extra: object = {}) =>
  ({ claim_id: Math.random().toString(16).slice(2, 14), kind, passage_id, subject_ref, evidence: "e", flags: [], notes: "", ...extra });
const header = (run: string) => ({ bundle_version: 1, run_id: run, source_id: SRC, extractor: "kg-extract 0.1", model: "claude" });

let db: PGlite;
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];
const n = async (sql: string, params: unknown[] = []) => (await one<{ n: number }>(`select count(*)::int as n from ${sql}`, params)).n;
const load = async (run: string, claims: object[]) =>
  (await one<{ r: { written: Record<string, number>; skipped: unknown[] } }>(
    "select kg_load_bundle($1::jsonb, $2::jsonb) as r", [JSON.stringify(header(run)), JSON.stringify(claims)])).r;
const id = async (slug: string) => (await one<{ id: number } | undefined>("select id from kg_concepts where slug = $1", [slug]))?.id;

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`
    insert into kg_sources (source_id, kind, title, tier) values ('${SRC}', 'katha', 'Suraj Podcast, episode 8', 'commentary');
    insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash) values
      ('${P0}', '${SRC}', 0, 'commentary', '{"start_ms":0}', 'p0', 'bbbbbbbbbbb0'),
      ('${P1}', '${SRC}', 1, 'commentary', '{"start_ms":60000}', 'p1', 'bbbbbbbbbbb1');
  `);
  await load("suraj-a", [
    c("person", P0, JETHA),
    c("association", P0, JETHA, { relation: "Sikh of", object_ref: HARGOBIND }),
    c("event", P0, BATTLE, { relation: "at", object_ref: KANGAR }),
  ]);
  await load("suraj-b", [
    c("person", P1, BHAI_JETHA),
    c("association", P1, BHAI_JETHA, { relation: "Sikh of", object_ref: HARGOBIND }),
    c("association", P1, BHAI_JETHA, { relation: "companion of", object_ref: JETHA }),
    c("event", P1, BATTLE, { relation: "participant", object_ref: BHAI_JETHA }),
    c("assumed_name", P1, ref("jan-bhai", "name", "ਜਾਨ ਭਾਈ", "Jan Bhai"), { relation: "renamed", object_ref: DILBAGH }),
  ]);
}, 120_000);

describe("107 access", () => {
  it("hides the merge and coordinates functions from anon and authenticated", async () => {
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role}`);
      try {
        await expect(db.query("select kg_merge_concept('a', 'b')")).rejects.toThrow(/permission denied/);
        await expect(db.query("select kg_set_place_coords('[]'::jsonb)")).rejects.toThrow(/permission denied/);
      } finally {
        await db.exec("reset role");
      }
    }
  });
});

describe("107 renamed names", () => {
  it("files a name someone else gave as an alternate name, not an assumed one", async () => {
    expect(await one(`select l.kind from kg_label_claims l join kg_concepts c on c.id = l.concept_id
                       where c.slug = 'dilbagh' and l.label = 'ਜਾਨ ਭਾਈ'`)).toEqual({ kind: "alt" });
  });
});

describe("107 English names in the people graph", () => {
  it("shows an extracted person's English name where there is no transliteration", async () => {
    const g = (await one<{ g: { people: { slug: string; translit: string | null }[] } }>("select kg_people_graph() as g")).g;
    expect(g.people.find((p) => p.slug === "jetha")?.translit).toBe("Jetha");
  });
});

describe("107 merging concepts", () => {
  let result: { moved: Record<string, number>; dropped: Record<string, number> };
  let jetha: number | undefined;
  beforeAll(async () => {
    jetha = await id("jetha");
    result = (await one<{ r: typeof result }>("select kg_merge_concept('bhai-jetha', 'jetha', 'test') as r")).r;
  });

  it("removes the duplicate and remembers where it went", async () => {
    expect(await id("bhai-jetha")).toBeUndefined();
    expect(await one("select into_id, note from kg_concept_redirects where from_slug = 'bhai-jetha'"))
      .toEqual({ into_id: jetha, note: "test" });
  });

  it("points its mentions and event roles at the concept kept", async () => {
    expect(await n("kg_mentions where concept_id = $1", [jetha])).toBe(2);
    expect(await n("kg_event_participants where person_id = $1", [jetha])).toBe(1);
    expect(result.moved["kg_mentions.concept_id"]).toBe(1);
  });

  it("keeps one row per claim source, and drops a relation to itself", async () => {
    // one row per source: both episodes' "Sikh of" claims came from the same recording
    expect(await n("kg_relations where from_concept = $1 and type = 'sikh_of'", [jetha])).toBe(1);
    expect(Object.keys(result.dropped)).toContain("kg_relations.from_concept");
    expect(await n("kg_relations where from_concept = $1 and to_concept = $1", [jetha])).toBe(0);
  });

  it("keeps the old name as an alternate name", async () => {
    expect(await n("kg_concept_labels where concept_id = $1 and label = 'ਭਾਈ ਜੇਠਾ' and kind = 'alt'", [jetha])).toBe(1);
  });

  it("sends a reloaded old bundle to the concept kept instead of making the duplicate again", async () => {
    await load("suraj-b", [c("person", P1, BHAI_JETHA)]);
    expect(await id("bhai-jetha")).toBeUndefined();
  });

  it("refuses to merge different types", async () => {
    await expect(db.query("select kg_merge_concept('kangar', 'jetha')")).rejects.toThrow(/different types/);
  });
});

describe("107 place coordinates", () => {
  it("fills a place with no coordinates, and never overwrites ones already set", async () => {
    const set = async (lat: number) => (await one<{ k: number }>("select kg_set_place_coords($1::jsonb) as k",
      [JSON.stringify([{ slug: "kangar", lat, lng: 75.233, precision: "settlement", modern: "Kangar, Bathinda" },
                       { slug: "not-loaded", lat: 1, lng: 1 }])])).k;
    expect(await set(30.496)).toBe(1);
    expect(await set(10)).toBe(0);
    expect(await one(`select p.lat, p.precision, p.modern_name from kg_places p join kg_concepts c on c.id = p.concept_id
                       where c.slug = 'kangar'`)).toEqual({ lat: 30.496, precision: "settlement", modern_name: "Kangar, Bathinda" });
  });
});
