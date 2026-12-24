/**
 * Migration 109: a place's kind (settlement, site, region, river, realm, generic) and what it lies
 * within; kg_set_place_coords fills them, and rows with no coordinates, without overwriting.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

let db: PGlite;
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];
const set = async (places: object[]) =>
  (await one<{ k: number }>("select kg_set_place_coords($1::jsonb) as k", [JSON.stringify(places)])).k;
const place = (slug: string) => one<{ kind: string | null; within: string | null; lat: number | null; precision: string | null }>(
  `select p.kind, w.slug as within, p.lat, p.precision from kg_places p join kg_concepts c on c.id = p.concept_id
     left join kg_concepts w on w.id = p.within where c.slug = $1`, [slug]);

beforeAll(async () => {
  db = await freshDb();
  await db.exec(`insert into kg_concepts (slug, type, label, provenance) values
    ('darshani-deori', 'place', 'ਦਰਸ਼ਨੀ ਡਿਉਢੀ', 'ai_draft'), ('satluj', 'place', 'ਸਤਲੁਜ', 'ai_draft'),
    ('gurpuri', 'place', 'ਗੁਰਪੁਰੀ', 'ai_draft')`);
}, 120_000);

describe("109 place kinds", () => {
  it("stores a site within another place", async () => {
    expect(await set([{ slug: "darshani-deori", lat: 31.6205, lng: 74.8766, precision: "exact", kind: "site", within: "harmandar" }])).toBe(1);
    expect(await place("darshani-deori")).toEqual({ kind: "site", within: "harmandar", lat: 31.6205, precision: "exact" });
  });

  it("stores a river or a realm with no coordinates", async () => {
    await set([{ slug: "satluj", kind: "river" }, { slug: "gurpuri", kind: "realm" }]);
    expect(await place("satluj")).toEqual({ kind: "river", within: null, lat: null, precision: null });
    expect((await place("gurpuri")).kind).toBe("realm");
  });

  it("gives a seeded place a kind without touching its coordinates", async () => {
    const before = await place("amritsar");
    await set([{ slug: "amritsar", lat: 1, lng: 1, kind: "settlement" }]);
    expect(await place("amritsar")).toEqual({ ...before, kind: "settlement" });
  });

  it("never overwrites a kind already set", async () => {
    await set([{ slug: "satluj", kind: "settlement" }]);
    expect((await place("satluj")).kind).toBe("river");
  });

  it("sends places out with their kind and what they are within", async () => {
    const g = (await one<{ g: { places: { slug: string; kind: string | null; within: string | null }[] } }>(
      "select kg_people_graph() as g")).g;
    expect(g.places.find((p) => p.slug === "darshani-deori")).toMatchObject({ kind: "site", within: "harmandar" });
  });
});
