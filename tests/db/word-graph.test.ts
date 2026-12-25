/**
 * Migration 098: the word graph and the mention tagger.
 *
 * kg_word_neighbours(word) reads a word's neighbours live from data the Kosh already has: spellings
 * that fold together, words from the same etymological root, collocates, words linked to the same
 * concept, and curated word relations. Nothing is copied, so it grows as the Kosh does.
 *
 * kg_tag_mentions(source_id) marks, in a source's passages, every concept whose word or label occurs
 * there, as rule_derived and unreviewed. The loader runs it after each load, so the knowledge side
 * grows as katha and scans arrive.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { freshDb } from "./replay";

const MIGRATIONS = join(__dirname, "../../supabase/migrations");

const SRC = "katha:00a4c4aa6d1d";

async function seed(db: PGlite) {
  await db.exec(`
    insert into words (gurmukhi, search_fold) values
      ('ਹੁਕਮੁ', 'ਹੁਕਮ'), ('ਹੁਕਮਿ', 'ਹੁਕਮ'), ('ਹੁਕਮੈ', 'ਹੁਕਮ'), ('ਰਜਾਈ', 'ਰਜਾਈ'), ('ਭਾਣਾ', 'ਭਾਣਾ'),
      ('ਚਲਣਾ', 'ਚਲਣਾ'), ('ਹਉਮੈ', 'ਹਉਮੈ'), ('ਨਾਮੁ', 'ਨਾਮ'), ('ਮਾਇਆ', 'ਮਾਇਆ');
    insert into etymology (word_id, origin_language, root_form)
      select id, 'Arabic', 'حکم' from words where gurmukhi in ('ਹੁਕਮੁ', 'ਹੁਕਮਿ');
    insert into collocations (word_a_id, word_b_id, window_size, pair_count, pmi)
      select a.id, b.id, 3, 40, 6.5 from words a, words b where a.gurmukhi = 'ਹੁਕਮਿ' and b.gurmukhi = 'ਰਜਾਈ';
    insert into collocations (word_a_id, word_b_id, window_size, pair_count, pmi)
      select a.id, b.id, 3, 2, 0.4 from words a, words b where a.gurmukhi = 'ਹੁਕਮਿ' and b.gurmukhi = 'ਚਲਣਾ';

    insert into kg_concepts (slug, type, label, tradition) values
      ('hukam', 'doctrine', 'ਹੁਕਮੁ', 'sikh'), ('bhana', 'doctrine', 'ਭਾਣਾ', 'sikh'),
      ('haumai', 'doctrine', 'ਹਉਮੈ', 'sikh'), ('maya', 'doctrine', 'ਮਾਇਆ', 'sikh');
    insert into kg_lexeme_concepts (word_id, concept_id, provenance)
      select w.id, c.id, 'ai_draft' from words w join kg_concepts c
        on (w.gurmukhi in ('ਹੁਕਮੁ', 'ਹੁਕਮਿ') and c.slug = 'hukam') or (w.gurmukhi = 'ਭਾਣਾ' and c.slug = 'bhana');
    insert into kg_relations (from_concept, to_concept, type, provenance)
      select a.id, b.id, 'close_to', 'ai_draft' from kg_concepts a, kg_concepts b where a.slug = 'hukam' and b.slug = 'bhana';
    insert into kg_word_relations (from_word, to_word, type, source_code, provenance)
      select a.id, b.id, 'synonym', 'mahan_kosh', 'imported' from words a, words b
       where a.gurmukhi = 'ਹੁਕਮੁ' and b.gurmukhi = 'ਭਾਣਾ';

    insert into kg_sources (source_id, kind, title, tier) values ('${SRC}', 'katha', 'Hukam', 'commentary');
    insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash) values
      ('${SRC}#00000', '${SRC}', 0, 'commentary', '{}', 'ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ, ਇਹ ਹਉਮੈ ਦਾ ਦਾਰੂ ਹੈ।', '000000000001'),
      ('${SRC}#00060', '${SRC}', 1, 'commentary', '{}', '> ਨਾਨਕ ਲਿਖਿਆ ਨਾਲਿ ॥ ਮਾਇਆ ਦਾ ਮੋਹ', '000000000002');
    insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash, translation_of) values
      ('${SRC}#00000.en', '${SRC}', 0, 'translation', '{}', 'Hukam, haumai, maya.', '000000000003', '${SRC}#00000');
  `);
}

let db: PGlite;
beforeAll(async () => {
  // Before the seed (099), so these fixtures' concepts are the only ones.
  db = await freshDb({ before: "099_seed_concepts.sql" });
  await seed(db);
  // The tagger as 100 rewrote it, on these fixtures (100 replaces only the function).
  await db.exec(readFileSync(join(MIGRATIONS, "100_tag_mentions_faster.sql"), "utf8"));
}, 120_000);

type Neighbour = { word: string; relation: string; basis: string; weight: number | null };
const neighbours = async (word: string) =>
  (await db.query<Neighbour>("select word, relation, basis, weight from kg_word_neighbours($1)", [word])).rows;

describe("098 word graph", () => {
  it("finds spellings of the same word through the search fold", async () => {
    const rows = (await neighbours("ਹੁਕਮੁ")).filter((r) => r.relation === "spelling");
    expect(rows.map((r) => r.word).sort()).toEqual(["ਹੁਕਮਿ", "ਹੁਕਮੈ"]);
  });

  it("finds words from the same etymological root, naming the root", async () => {
    const rows = (await neighbours("ਹੁਕਮੁ")).filter((r) => r.relation === "same_root");
    expect(rows).toEqual([{ word: "ਹੁਕਮਿ", relation: "same_root", basis: "Arabic حکم", weight: null }]);
  });

  it("finds collocates with a PMI of at least 1, strongest first", async () => {
    const rows = (await neighbours("ਹੁਕਮਿ")).filter((r) => r.relation === "collocate");
    expect(rows).toEqual([{ word: "ਰਜਾਈ", relation: "collocate", basis: "40 times within 3 words", weight: 6.5 }]);
  });

  it("finds curated relations from either end, naming who asserts them", async () => {
    expect((await neighbours("ਹੁਕਮੁ")).filter((r) => r.relation === "synonym")).toEqual([
      { word: "ਭਾਣਾ", relation: "synonym", basis: "mahan_kosh", weight: null },
    ]);
    expect((await neighbours("ਭਾਣਾ")).filter((r) => r.relation === "synonym").map((r) => r.word)).toEqual(["ਹੁਕਮੁ"]);
  });

  it("finds words for the same concept and for concepts one step away", async () => {
    const rows = await neighbours("ਹੁਕਮੁ");
    expect(rows.filter((r) => r.relation === "same_concept")).toEqual([
      { word: "ਹੁਕਮਿ", relation: "same_concept", basis: "hukam", weight: null },
    ]);
    expect(rows.filter((r) => r.relation === "related_concept")).toEqual([
      { word: "ਭਾਣਾ", relation: "related_concept", basis: "hukam close_to bhana", weight: null },
    ]);
  });

  it("returns nothing for a word the Kosh does not have", async () => {
    expect(await neighbours("ਅਣਹੋਂਦ")).toEqual([]);
  });

  it("refuses a word relation to itself or of an unknown type", async () => {
    await expect(
      db.exec(`insert into kg_word_relations (from_word, to_word, type, source_code, provenance)
               select id, id, 'synonym', 'x', 'imported' from words where gurmukhi = 'ਹੁਕਮੁ'`),
    ).rejects.toThrow();
    await expect(
      db.exec(`insert into kg_word_relations (from_word, to_word, type, source_code, provenance)
               select a.id, b.id, 'rhymes_with', 'x', 'imported' from words a, words b
                where a.gurmukhi = 'ਹੁਕਮੁ' and b.gurmukhi = 'ਰਜਾਈ'`),
    ).rejects.toThrow();
  });
});

describe("098 mention tagger", () => {
  it("tags concepts by their linked words and by their own labels, in original and commentary passages only", async () => {
    const { rows } = await db.query<{ n: number }>(`select kg_tag_mentions('${SRC}') as n`);
    expect(rows[0].n).toBe(3);
    const { rows: tagged } = await db.query<{ passage_id: string; slug: string; tagger: string; provenance: string; review_status: string }>(
      `select m.passage_id, c.slug, m.tagger, m.provenance, m.review_status
         from kg_mentions m join kg_concepts c on c.id = m.concept_id order by m.passage_id, c.slug`,
    );
    expect(tagged).toEqual([
      { passage_id: `${SRC}#00000`, slug: "haumai", tagger: "lemma_rule", provenance: "rule_derived", review_status: "unreviewed" },
      { passage_id: `${SRC}#00000`, slug: "hukam", tagger: "lemma_rule", provenance: "rule_derived", review_status: "unreviewed" },
      { passage_id: `${SRC}#00060`, slug: "maya", tagger: "lemma_rule", provenance: "rule_derived", review_status: "unreviewed" },
    ]);
  });

  it("is safe to run again and leaves the curator's decisions alone", async () => {
    await db.exec(`update kg_mentions set review_status = 'rejected'
                    where concept_id = (select id from kg_concepts where slug = 'maya')`);
    const { rows } = await db.query<{ n: number }>(`select kg_tag_mentions('${SRC}') as n`);
    expect(rows[0].n).toBe(0);
    const { rows: still } = await db.query<{ review_status: string }>(
      "select review_status from kg_mentions where concept_id = (select id from kg_concepts where slug = 'maya')",
    );
    expect(still).toEqual([{ review_status: "rejected" }]);
  });

  it("is curator-only", async () => {
    await db.exec("set role anon");
    try {
      await expect(db.query(`select kg_tag_mentions('${SRC}')`)).rejects.toThrow(/permission denied/);
      await expect(db.query("select * from kg_word_neighbours('ਹੁਕਮੁ')")).rejects.toThrow(/permission denied/);
      await expect(db.query("select * from kg_word_relations")).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("reset role");
    }
  });
});
