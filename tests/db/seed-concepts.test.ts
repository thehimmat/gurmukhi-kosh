/**
 * Migration 099: starter concepts, grounded in Mahan Kosh. Each concept links to the listed
 * spellings that exist in words, and to the Mahan Kosh definitions of those spellings; all of it
 * unreviewed. Re-running adds nothing.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, applyFrom } from "./replay";

const MIGRATION = "099_seed_concepts.sql";
let db: PGlite;

beforeAll(async () => {
  db = await freshDb({ before: MIGRATION });
  await db.exec(`
    insert into words (gurmukhi) values ('ਨਾਮੁ'), ('ਨਾਉ'), ('ਹਉਮੈ'), ('ਕਾਮ'), ('ਬਾਬਾ');
    insert into definitions (word_id, dict_source_id, entry_gurmukhi, definition_text)
      select w.id, ds.id, 'ਨਾਮੁ', 'ਸੰਗ੍ਯਾ- ਨਾਮ। ਸੰਗ੍ਯਾ…' from words w, dict_sources ds
       where w.gurmukhi = 'ਨਾਮੁ' and ds.code = 'mahan_kosh';
  `);
  await applyFrom(db, MIGRATION);
}, 120_000);

const slugsFor = async (word: string) =>
  (await db.query<{ slug: string }>("select slug from kg_concepts_for_word($1)", [word])).rows.map((r) => r.slug);

describe("099 seed concepts", () => {
  it("seeds the starter set, every one unreviewed and labelled in English", async () => {
    const { rows } = await db.query<{ n: number; drafted: number; labelled: number }>(`
      select count(*)::int as n,
             count(*) filter (where provenance = 'ai_draft' and review_status = 'unreviewed')::int as drafted,
             count(*) filter (where exists (select 1 from kg_concept_labels l
                                             where l.concept_id = c.id and l.variety = 'english'))::int as labelled
        from kg_concepts c`);
    expect(rows[0].n).toBeGreaterThanOrEqual(45);
    expect(rows[0].drafted).toBe(rows[0].n);
    expect(rows[0].labelled).toBe(rows[0].n);
  });

  it("covers every category the acceptance questions need", async () => {
    const { rows } = await db.query<{ type: string }>("select distinct type from kg_concepts order by type");
    expect(rows.map((r) => r.type)).toEqual(
      expect.arrayContaining(["doctrine", "practice", "virtue", "vice", "epithet", "title", "institution", "person", "place"]),
    );
  });

  it("links the spellings that exist, and only those", async () => {
    expect(await slugsFor("ਨਾਮੁ")).toEqual(["naam"]);
    expect(await slugsFor("ਨਾਉ")).toEqual(["naam"]);
    expect(await slugsFor("ਹਉਮੈ")).toEqual(["haumai"]);
    expect(await slugsFor("ਬਾਬਾ")).toEqual(["baba"]);
    expect(await slugsFor("ਕਾਮ")).toEqual([]); // "work" is the common sense; left out
  });

  it("links the Mahan Kosh definition of a seeded spelling as the concept's starting meaning", async () => {
    const { rows } = await db.query<{ slug: string; provenance: string }>(`
      select c.slug, lc.provenance from kg_lexeme_concepts lc
        join kg_concepts c on c.id = lc.concept_id where lc.definition_id is not null`);
    expect(rows).toEqual([{ slug: "naam", provenance: "rule_derived" }]);
  });

  it("drafts the first relations among them", async () => {
    const { rows } = await db.query<{ a: string; type: string; b: string }>(`
      select a.slug as a, r.type, b.slug as b from kg_relations r
        join kg_concepts a on a.id = r.from_concept join kg_concepts b on b.id = r.to_concept
       where b.slug = 'panj-chor' order by a.slug`);
    expect(rows.map((r) => r.a)).toEqual(["ahankar", "kaam", "krodh", "lobh", "moh"]);
    expect(rows.every((r) => r.type === "part_of")).toBe(true);
  });

  it("adds nothing when run again", async () => {
    const count = async () =>
      (await db.query<{ n: string }>(
        "select (select count(*) from kg_concepts) + (select count(*) from kg_concept_labels) + (select count(*) from kg_lexeme_concepts) + (select count(*) from kg_relations) as n",
      )).rows[0].n;
    const before = await count();
    await applyFrom(db, MIGRATION);
    expect(await count()).toBe(before);
  });
});
