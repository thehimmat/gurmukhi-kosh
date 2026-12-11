/**
 * Migration 102: a small, unverified seed for the people views: Guru Ram Das through Guru Har Rai,
 * Guru Hargobind's three unions, Bhai Bidhi Chand and his son, Bhai Gurdas, and six places.
 *
 * Drafted from memory, not from a source: every claim cites curator:seed and is ai_draft and
 * unreviewed, for the curator to confirm, correct or reject. Re-running adds nothing and leaves
 * reviewed rows alone.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, applyFrom } from "./replay";

const MIGRATION = "102_kg_people_seed.sql";
let db: PGlite;

beforeAll(async () => {
  db = await freshDb({ before: MIGRATION });
  await applyFrom(db, MIGRATION);
}, 120_000);

const rows = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;
const CLAIM_TABLES = ["kg_union_members", "kg_union_children", "kg_event_participants", "kg_event_places", "kg_dates"];

describe("102 people seed", () => {
  it("seeds the people and places asked for", async () => {
    const people = (await rows<{ slug: string }>("select slug from kg_concepts where type = 'person' order by slug")).map((r) => r.slug);
    expect(people).toEqual(expect.arrayContaining([
      "guru-ram-das", "guru-arjan-dev", "guru-hargobind", "guru-har-rai", "baba-gurditta", "guru-tegh-bahadur",
      "mata-damodari", "mata-nanaki", "mata-marvahi", "bhai-bidhi-chand", "bhai-bidhi-chand-son", "bhai-gurdas",
    ]));
    const places = await rows<{ slug: string; lat: number | null }>(
      "select c.slug, p.lat from kg_concepts c left join kg_places p on p.concept_id = c.id where c.type = 'place' order by c.slug");
    for (const slug of ["amritsar", "goindwal", "kartarpur", "kiratpur", "lahore", "gwalior"]) {
      expect(places.find((p) => p.slug === slug)?.lat, slug).toEqual(expect.any(Number));
    }
  });

  it("marks every claim unverified and cites the curator seed", async () => {
    for (const t of CLAIM_TABLES) {
      const [r] = await rows<{ n: number; ok: number }>(`
        select count(*)::int as n,
               count(*) filter (where source_id = 'curator:seed' and provenance = 'ai_draft'
                                  and review_status = 'unreviewed')::int as ok from ${t}`);
      expect(r.n, t).toBeGreaterThan(0);
      expect(r.ok, t).toBe(r.n);
    }
    const [rel] = await rows<{ n: number; ok: number }>(`
      select count(*)::int as n, count(*) filter (where provenance = 'ai_draft' and review_status = 'unreviewed')::int as ok
        from kg_relations where source_id = 'curator:seed'`);
    expect(rel.n).toBeGreaterThan(0);
    expect(rel.ok).toBe(rel.n);
    const [places] = await rows<{ bad: number }>(
      "select count(*)::int as bad from kg_places where provenance <> 'ai_draft' or review_status <> 'unreviewed'");
    expect(places.bad).toBe(0);
  });

  it("gives Guru Hargobind three unions, each child hanging off its own", async () => {
    const { kg_whos_who: w } = (await rows<{ kg_whos_who: any }>("select kg_whos_who('guru-hargobind')"))[0];
    const partners = w.unions.map((u: any) => u.partners.map((p: any) => p.slug)).flat().sort();
    expect(partners).toEqual(["mata-damodari", "mata-marvahi", "mata-nanaki"]);
    const childrenOf = (mata: string) =>
      w.unions.find((u: any) => u.partners.some((p: any) => p.slug === mata)).children.map((c: any) => c.slug);
    expect(childrenOf("mata-nanaki")).toContain("guru-tegh-bahadur");
    expect(childrenOf("mata-damodari")).toContain("baba-gurditta");
  });

  it("works out full and half siblings from the unions", async () => {
    const sib = async (slug: string) =>
      Object.fromEntries((await rows<{ slug: string; kind: string }>("select slug, kind from kg_siblings($1)", [slug])).map((r) => [r.slug, r.kind]));
    expect(await sib("guru-arjan-dev")).toMatchObject({ "prithi-chand": "full" });
    expect(await sib("baba-gurditta")).toMatchObject({ "guru-tegh-bahadur": "half" });
  });

  it("leaves unsure names unknown rather than guessing", async () => {
    // Baba Gurditta's wife and Bhai Bidhi Chand's son's name are not seeded
    const { kg_whos_who: w } = (await rows<{ kg_whos_who: any }>("select kg_whos_who('baba-gurditta')"))[0];
    expect(w.unions).toHaveLength(1);
    expect(w.unions[0].partners).toEqual([]);
    expect(w.unions[0].children.map((c: any) => c.slug)).toEqual(["guru-har-rai"]);
    const [son] = await rows<{ notes: string }>("select notes from kg_concepts where slug = 'bhai-bidhi-chand-son'");
    expect(son.notes).toMatch(/name/i);
  });

  it("uses Gurmukhi only for names it knows, and English for placeholders and event titles", async () => {
    const GURMUKHI = /[\u0A00-\u0A7F]/;
    const [son] = await rows<{ label: string }>("select label from kg_concepts where slug = 'bhai-bidhi-chand-son'");
    expect(son.label).toBe("Bhai Bidhi Chand's son");
    const events = await rows<{ slug: string; label: string }>(
      "select c.slug, c.label from kg_concepts c join kg_events e on e.concept_id = c.id");
    expect(events.length).toBeGreaterThan(0);
    for (const e of events) expect(e.label, e.slug).not.toMatch(GURMUKHI);
    expect(events.find((e) => e.slug === "birth-guru-hargobind")?.label).toBe("Birth of Guru Hargobind");
    const [guru] = await rows<{ label: string }>("select label from kg_concepts where slug = 'guru-hargobind'");
    expect(guru.label).toMatch(GURMUKHI);
  });

  it("dates everything in Bikrami: lifespans and guruships in Samvat", async () => {
    const { kg_whos_who: w } = (await rows<{ kg_whos_who: any }>("select kg_whos_who('guru-arjan-dev')"))[0];
    expect(w.lifespan).toMatchObject({ birth_label: "Vaisakh vadi 7, Samvat 1620", death_label: "Jeth sudi 4, Samvat 1663" });
    const [g] = await rows<{ l: string }>("select kg_event_date_label(id) as l from kg_concepts where slug = 'guruship-guru-arjan-dev'");
    expect(g.l).toBe("from Samvat 1638 to Samvat 1663");
  });

  it("puts four guruship bands on the timeline", async () => {
    const r = await rows<{ slug: string }>(
      "select slug from kg_in_window(1557, 1757, false) where event_type = 'guruship'");
    expect(r).toHaveLength(4);
  });

  it("adds nothing on a second run and leaves reviewed rows alone", async () => {
    const count = async () =>
      Object.fromEntries(await Promise.all(
        ["kg_concepts", "kg_concept_labels", "kg_unions", "kg_relations", "kg_places", "kg_events", ...CLAIM_TABLES].map(
          async (t) => [t, (await rows<{ n: number }>(`select count(*)::int as n from ${t}`))[0].n],
        ),
      ));
    await db.exec(`update kg_dates set review_status = 'approved' where id = (select min(id) from kg_dates)`);
    const before = await count();
    await applyFrom(db, MIGRATION);
    expect(await count()).toEqual(before);
    expect((await rows<{ s: string }>("select review_status as s from kg_dates where id = (select min(id) from kg_dates)"))[0].s)
      .toBe("approved");
  });
});
