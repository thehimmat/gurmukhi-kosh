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
      "mata-damodari", "mata-nanaki", "mata-marvahi", "bhai-bidhi-chand", "lal-chand", "bhai-gurdas",
    ]));
    const places = await rows<{ slug: string; lat: number | null }>(
      "select c.slug, p.lat from kg_concepts c left join kg_places p on p.concept_id = c.id where c.type = 'place' order by c.slug");
    for (const slug of ["amritsar", "goindwal", "kartarpur", "kiratpur", "lahore", "gwalior"]) {
      expect(places.find((p) => p.slug === slug)?.lat, slug).toEqual(expect.any(Number));
    }
  });

  it("keeps the seed's claims as drafted (ai_draft), with the curator's review applied", async () => {
    for (const t of CLAIM_TABLES) {
      const [r] = await rows<{ n: number; drafted: number }>(`
        select count(*)::int as n, count(*) filter (where provenance = 'ai_draft')::int as drafted
          from ${t} where source_id = 'curator:seed'`);
      expect(r.n, t).toBeGreaterThan(0);
      expect(r.drafted, t).toBe(r.n);
    }
    // every seed date was reviewed: Correct -> approved, Unsure -> needs_work
    const [left] = await rows<{ n: number }>(
      "select count(*)::int as n from kg_dates where source_id = 'curator:seed' and review_status = 'unreviewed'");
    expect(left.n).toBe(0);
    const status = async (slug: string) =>
      (await rows<{ s: string }>(`select d.review_status as s from kg_dates d join kg_concepts c on c.id = d.concept_id
                                   where c.slug = $1 and d.source_id = 'curator:seed'`, [slug]))[0].s;
    expect(await status("birth-guru-arjan-dev")).toBe("approved");
    expect(await status("birth-guru-har-rai")).toBe("needs_work");
    expect(await status("death-bhai-gurdas")).toBe("needs_work");
  });

  it("cites each web source the curator checked, with its URL", async () => {
    const web = await rows<{ source_id: string; url: string }>("select source_id, url from kg_sources where kind = 'web'");
    expect(web.length).toBeGreaterThanOrEqual(10);
    expect(web.every((w) => w.url.startsWith("https://"))).toBe(true);
  });

  it("keeps each source's date side by side where they disagree", async () => {
    const dates = await rows<{ source_id: string; label: string; review_status: string }>(`
      select d.source_id, kg_date_label(d) as label, d.review_status from kg_dates d join kg_concepts c on c.id = d.concept_id
       where c.slug = 'birth-guru-har-rai' order by d.source_id`);
    expect(dates).toEqual([
      { source_id: "curator:seed", label: "Magh sudi 13, Samvat 1686", review_status: "needs_work" },
      { source_id: "web:basicsofsikhi-guru-har-rai", label: "Magh sudi 14, Samvat 1687", review_status: "needs_work" },
      { source_id: "web:sikhnet-98036", label: "Magh sudi 13, Samvat 1687", review_status: "needs_work" },
    ]);
    const gurdas = await rows<{ label: string }>(`
      select kg_date_label(d) as label from kg_dates d join kg_concepts c on c.id = d.concept_id
       where c.slug = 'death-bhai-gurdas' and d.source_id = 'web:searchgurbani-guru-hargobind'`);
    expect(gurdas).toEqual([{ label: "Bhadon sudi 5, Samvat 1686" }]);
  });

  it("records Ani Rai's disputed mother as one claim per source", async () => {
    const r = await rows<{ key: string; source_id: string }>(`
      select u.key, k.source_id from kg_union_children k join kg_unions u on u.id = k.union_id join kg_concepts c on c.id = k.child_id
       where c.slug = 'ani-rai' order by k.source_id`);
    expect(r).toEqual([
      { key: "hargobind-marvahi", source_id: "web:basicsofsikhi-guru-hargobind" },
      { key: "hargobind-nanaki", source_id: "web:searchgurbani-guru-hargobind" },
    ]);
  });

  it("adds what the review found: Lal Chand, Mata Ananti, Dhir Mal, Guru ki Wadali", async () => {
    const [lal] = await rows<{ label: string }>("select label from kg_concepts where slug = 'lal-chand'");
    expect(lal.label).toBe("ਲਾਲ ਚੰਦ");
    const { kg_whos_who: w } = (await rows<{ kg_whos_who: any }>("select kg_whos_who('guru-har-rai')"))[0];
    expect(w.parents.flatMap((u: any) => u.members.map((m: any) => m.slug)).sort()).toEqual(["baba-gurditta", "mata-ananti"]);
    expect(w.siblings).toContainEqual(expect.objectContaining({ slug: "dhir-mal", kind: "full" }));
    const { kg_whos_who: h } = (await rows<{ kg_whos_who: any }>("select kg_whos_who('guru-hargobind')"))[0];
    expect(h.events.find((e: any) => e.slug === "birth-guru-hargobind").place.slug).toBe("guru-ki-wadali");
    // about 7 km west of Amritsar, just south-east of Chheharta; approximate, still to review
    const [wadali] = await rows<{ lat: number; lng: number; precision: string; review_status: string }>(`
      select p.lat, p.lng, p.precision, p.review_status from kg_places p join kg_concepts c on c.id = p.concept_id
       where c.slug = 'guru-ki-wadali'`);
    expect(wadali).toEqual({ lat: 31.615, lng: 74.8, precision: "approximate", review_status: "needs_work" });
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

  it("leaves an unknown name unknown rather than guessing", async () => {
    // no source checked names Bhai Bidhi Chand's wife
    const { kg_whos_who: w } = (await rows<{ kg_whos_who: any }>("select kg_whos_who('bhai-bidhi-chand')"))[0];
    expect(w.unions).toHaveLength(1);
    expect(w.unions[0].partners).toEqual([]);
    expect(w.unions[0].children.map((c: any) => c.slug)).toEqual(["lal-chand"]);
  });

  it("uses Gurmukhi only for names with a known spelling, and English otherwise and for event titles", async () => {
    const GURMUKHI = /[\u0A00-\u0A7F]/;
    const [ananti] = await rows<{ label: string }>("select label from kg_concepts where slug = 'mata-ananti'");
    expect(ananti.label).toBe("Mata Ananti");   // no source spells her name in Gurmukhi yet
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
