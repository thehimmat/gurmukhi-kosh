/**
 * Migration 097: the knowledge graph (design: "Theme Knowledge Graph: Design Plan").
 *
 * Sources and passages arrive from the katha and scan pipelines' passage files; concepts are typed
 * and labelled in every script; mentions, claims and relations are attributed and carry the Kosh's
 * provenance and review_status. Curator-only throughout.
 *
 * The acceptance test is question 1D from the plan: "What is the deeper meaning of ਨਾਮੁ, across
 * katha and writing?" — answered from definition claims by more than one source, reached through
 * any spelling of the word, with its neighbouring concepts.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

const TABLES = [
  "kg_concept_types", "kg_concepts", "kg_concept_labels", "kg_lexeme_concepts", "kg_sources",
  "kg_passages", "kg_passage_history", "kg_anchors", "kg_mentions", "kg_relations", "kg_claims",
  "kg_claim_links", "kg_divergence_judgements",
];
const FUNCTIONS = ["kg_concepts_for_word(text)", "kg_concept_definitions(text)", "kg_concept_neighbours(text)"];

const MASKEEN = "katha:00a4c4aa6d1d";
const GARAB = "scan:garab-ganjani-teeka";

async function seed(db: PGlite) {
  await db.exec(`
    insert into words (gurmukhi) values ('ਨਾਮੁ'), ('ਨਾਉ'), ('ਨਾਮ');
    insert into lexemes (root_word_id, gloss_en) select id, 'name; the Name' from words where gurmukhi = 'ਨਾਮੁ';
    insert into lexemes (root_word_id, gloss_en) select id, 'name' from words where gurmukhi = 'ਨਾਉ';

    insert into kg_concepts (slug, type, label, tradition) values
      ('naam', 'doctrine', 'ਨਾਮੁ', 'sikh'),
      ('simran', 'practice', 'ਸਿਮਰਨੁ', 'sikh'),
      ('nama-japa-vedantic', 'practice', 'नामजप', 'vedantic'),
      ('maskeen', 'person', 'ਗਿਆਨੀ ਸੰਤ ਸਿੰਘ ਮਸਕੀਨ', 'sikh'),
      ('santokh-singh', 'person', 'ਭਾਈ ਸੰਤੋਖ ਸਿੰਘ', 'sikh');
    insert into kg_concept_labels (concept_id, label, variety, kind)
      select id, 'Nām', 'english', 'alt' from kg_concepts where slug = 'naam';
    -- Both spellings' lexemes point at the one concept: the word is not the concept.
    insert into kg_lexeme_concepts (lexeme_id, concept_id, provenance)
      select l.id, c.id, 'human_verified' from lexemes l, kg_concepts c where c.slug = 'naam';
    insert into kg_relations (from_concept, to_concept, type, provenance)
      select a.id, b.id, 'practised_by', 'human_verified'
        from kg_concepts a, kg_concepts b where a.slug = 'naam' and b.slug = 'simran';
    insert into kg_relations (from_concept, to_concept, type, provenance)
      select a.id, b.id, 'close_to', 'human_verified'
        from kg_concepts a, kg_concepts b where a.slug = 'naam' and b.slug = 'nama-japa-vedantic';

    insert into kg_sources (source_id, kind, person, title, date, date_basis, language, tier, speaker_concept)
      select '${MASKEEN}', 'katha', 'maskeen', 'Karmi Apo Apni', '1992-08-18', 'filename', 'modern_panjabi',
             'commentary', id from kg_concepts where slug = 'maskeen';
    insert into kg_sources (source_id, kind, person, title, edition, language, tier, speaker_concept)
      select '${GARAB}', 'scan', 'ਭਾਈ ਸੰਤੋਖ ਸਿੰਘ', 'ਗਰਬ ਗੰਜਨੀ ਟੀਕਾ', '2006-12', 'braj', 'commentary', id
        from kg_concepts where slug = 'santokh-singh';

    insert into kg_passages (passage_id, source_id, ord, tier, language, locator, text, text_hash) values
      ('${MASKEEN}#00058', '${MASKEEN}', 1, 'commentary', 'modern_panjabi', '{"start_ms":58000,"end_ms":114000}',
       'ਨਾਮ ਕੋਈ ਸ਼ਬਦ ਨਹੀਂ, ਹਸਤੀ ਦਾ ਅਹਿਸਾਸ ਹੈ।', 'aaaaaaaaaaaa'),
      ('${GARAB}#p0021l008', '${GARAB}', 12, 'commentary', 'braj', '{"page_start":21,"line_start":8,"page_end":21}',
       'ਨਾਮ ਸੋ ਪਰਮਾਤਮਾ ਕੋ ਸ੍ਵਰੂਪ ਹੈ', 'bbbbbbbbbbbb');
    insert into kg_passages (passage_id, source_id, ord, tier, language, locator, text, text_hash, translation_of) values
      ('${MASKEEN}#00058.en', '${MASKEEN}', 1, 'translation', 'english', '{"start_ms":58000,"end_ms":114000}',
       'Naam is not a word; it is the felt sense of being.', 'cccccccccccc', '${MASKEEN}#00058');

    insert into kg_mentions (passage_id, concept_id, tagger, provenance)
      select p, c.id, 'lemma_rule', 'rule_derived'
        from unnest(array['${MASKEEN}#00058', '${GARAB}#p0021l008']) p, kg_concepts c where c.slug = 'naam';

    insert into kg_claims (passage_id, kind, subject_concept, statement, provenance)
      select '${MASKEEN}#00058', 'definition', id, 'Naam is the felt awareness of existence, not a word.', 'ai_draft'
        from kg_concepts where slug = 'naam';
    insert into kg_claims (passage_id, kind, subject_concept, statement, provenance)
      select '${GARAB}#p0021l008', 'definition', id, 'Naam is the very form of the Paramatma.', 'ai_draft'
        from kg_concepts where slug = 'naam';
  `);
}

let db: PGlite;
beforeAll(async () => {
  // Before the seed (099), so these fixtures' concepts are the only ones.
  db = await freshDb({ before: "099_seed_concepts.sql" });
  await seed(db);
}, 120_000);

const id = async (slug: string) =>
  (await db.query<{ id: number }>("select id::int from kg_concepts where slug = $1", [slug])).rows[0].id;

describe("097 knowledge graph: access", () => {
  for (const role of ["anon", "authenticated"]) {
    it(`hides every table and function from ${role}`, async () => {
      await db.exec(`set role ${role}`);
      try {
        for (const t of TABLES) {
          await expect(db.query(`select * from ${t}`), t).rejects.toThrow(/permission denied/);
        }
        for (const f of FUNCTIONS) {
          const call = f.replace("(text)", "('ਨਾਮੁ')");
          await expect(db.query(`select * from ${call}`), f).rejects.toThrow(/permission denied/);
        }
      } finally {
        await db.exec("reset role");
      }
    });
  }

  it("lets service_role read every table", async () => {
    await db.exec("set role service_role");
    try {
      for (const t of TABLES) await db.query(`select * from ${t}`);
    } finally {
      await db.exec("reset role");
    }
  });

  it("registers the graph's material as curator-only", async () => {
    const { rows } = await db.query<{ visibility: string }>(
      "select visibility from source_rights where code = 'knowledge_graph'",
    );
    expect(rows).toEqual([{ visibility: "curator" }]);
  });
});

describe("097 knowledge graph: concepts", () => {
  it("seeds a type hierarchy, so a category is a filter", async () => {
    const { rows } = await db.query<{ code: string }>(
      "select code from kg_concept_types where parent = 'entity' order by code",
    );
    expect(rows.map((r) => r.code)).toEqual(
      expect.arrayContaining(["animal", "person", "place", "plant", "text", "institution"]),
    );
    const { rows: ideas } = await db.query<{ code: string }>(
      "select code from kg_concept_types where parent = 'idea' order by code",
    );
    expect(ideas.map((r) => r.code)).toEqual(expect.arrayContaining(["doctrine", "practice", "virtue", "title"]));
  });

  it("rejects an unknown type and a duplicate slug", async () => {
    await expect(db.exec("insert into kg_concepts (slug, type, label) values ('x', 'bogus', 'x')")).rejects.toThrow();
    await expect(db.exec("insert into kg_concepts (slug, type, label) values ('naam', 'doctrine', 'x')")).rejects.toThrow();
  });

  it("keeps traditions apart: a close_to link, never a merge", async () => {
    await expect(
      db.exec("insert into kg_concepts (slug, type, label, tradition) values ('y', 'doctrine', 'y', 'everything')"),
    ).rejects.toThrow();
  });

  it("refuses a relation to itself and an unknown relation type", async () => {
    const naam = await id("naam");
    await expect(
      db.exec(`insert into kg_relations (from_concept, to_concept, type, provenance) values (${naam}, ${naam}, 'close_to', 'human_verified')`),
    ).rejects.toThrow();
    await expect(
      db.exec(`insert into kg_relations (from_concept, to_concept, type, provenance) values (${naam}, ${await id("simran")}, 'is_obviously', 'human_verified')`),
    ).rejects.toThrow();
  });
});

describe("097 knowledge graph: sources and passages", () => {
  it("refuses a source id outside the katha: and scan: namespaces", async () => {
    await expect(
      db.exec("insert into kg_sources (source_id, kind, title, tier) values ('web:x', 'katha', 'x', 'commentary')"),
    ).rejects.toThrow();
  });

  it("refuses a date with no basis", async () => {
    await expect(
      db.exec("insert into kg_sources (source_id, kind, title, tier, date) values ('katha:aaaaaaaaaaaa', 'katha', 'x', 'commentary', '1990-01-01')"),
    ).rejects.toThrow();
  });

  it("requires a translation to point at a passage of the same source, and only a translation", async () => {
    await expect(
      db.exec(`insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash)
               values ('${MASKEEN}#00114.en', '${MASKEEN}', 2, 'translation', '{}', 'x', 'dddddddddddd')`),
    ).rejects.toThrow();
    await expect(
      db.exec(`insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash, translation_of)
               values ('${GARAB}#p0021l008.en', '${GARAB}', 12, 'translation', '{}', 'x', 'eeeeeeeeeeee', '${MASKEEN}#00058')`),
    ).rejects.toThrow();
    await expect(
      db.exec(`insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash, translation_of)
               values ('${MASKEEN}#00200', '${MASKEEN}', 3, 'commentary', '{}', 'x', 'ffffffffffff', '${MASKEEN}#00058')`),
    ).rejects.toThrow();
  });

  it("keeps the old text when a passage's wording is corrected", async () => {
    await db.exec(`update kg_passages set text = 'ਨਾਮ ਸੋ ਪਰਮਾਤਮਾ ਕੋ ਸ੍ਵਰੂਪ ਹੈ।', text_hash = '111111111111'
                   where passage_id = '${GARAB}#p0021l008'`);
    const { rows } = await db.query<{ text_hash: string }>(
      `select text_hash from kg_passage_history where passage_id = '${GARAB}#p0021l008'`,
    );
    expect(rows).toEqual([{ text_hash: "bbbbbbbbbbbb" }]);
  });

  it("deletes everything under a source with it", async () => {
    await db.exec(`insert into kg_sources (source_id, kind, title, tier) values ('katha:ffffffffffff', 'katha', 'x', 'commentary');
                   insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash)
                     values ('katha:ffffffffffff#00000', 'katha:ffffffffffff', 0, 'commentary', '{}', 'x', '222222222222');
                   delete from kg_sources where source_id = 'katha:ffffffffffff'`);
    const { rows } = await db.query("select 1 from kg_passages where source_id = 'katha:ffffffffffff'");
    expect(rows).toEqual([]);
  });
});

describe("097 knowledge graph: anchors", () => {
  it("links a quote to a Kosh line by its permanent ref, or keeps it unlinked with the outside id", async () => {
    await db.exec(`insert into line_refs (ref) values ('b7k2qp');
                   insert into kg_anchors (passage_id, ord, relation, kind, text, external_id, line_ref)
                     values ('${MASKEEN}#00058', 0, 'quotes', 'gurbani', 'ਕਰਮੀ ਆਪੋ ਆਪਣੀ', 'shabados:AAA1', 'b7k2qp'),
                            ('${MASKEEN}#00058', 1, 'quotes', 'other', 'a couplet', null, null)`);
    await expect(
      db.exec(`insert into kg_anchors (passage_id, ord, relation, kind, text, line_ref)
               values ('${MASKEEN}#00058', 2, 'quotes', 'gurbani', 'x', 'zzzzzz')`),
    ).rejects.toThrow();
  });
});

describe("097 knowledge graph: claims, influence and divergence", () => {
  it("gives a claim exactly one subject", async () => {
    await expect(
      db.exec(`insert into kg_claims (passage_id, kind, statement, provenance) values ('${MASKEEN}#00058', 'definition', 'x', 'ai_draft')`),
    ).rejects.toThrow();
  });

  it("refuses a claim kind outside definition, account, origin and purpose", async () => {
    await expect(
      db.exec(`insert into kg_claims (passage_id, kind, subject_concept, statement, provenance)
               values ('${MASKEEN}#00058', 'rumour', ${await id("naam")}, 'x', 'ai_draft')`),
    ).rejects.toThrow();
  });

  it("grades every influence link by its evidence, and flags one that runs backwards in time", async () => {
    const claims = (
      await db.query<{ id: number; source_id: string }>(
        "select c.id::int, p.source_id from kg_claims c join kg_passages p using (passage_id) order by c.id",
      )
    ).rows;
    const maskeen = claims.find((c) => c.source_id === MASKEEN)!.id;
    const garab = claims.find((c) => c.source_id === GARAB)!.id;
    await expect(
      db.exec(`insert into kg_claim_links (from_claim, to_claim, type, evidence, provenance)
               values (${maskeen}, ${garab}, 'derives_from', 'hunch', 'ai_draft')`),
    ).rejects.toThrow();
    await db.exec(`update kg_sources set date = '1999-01-01', date_basis = 'test' where source_id = '${GARAB}';
                   insert into kg_claim_links (from_claim, to_claim, type, evidence, provenance)
                   values (${maskeen}, ${garab}, 'derives_from', 'similarity', 'ai_draft')`);
    const { rows } = await db.query<{ from_claim: number }>("select from_claim::int from kg_claim_link_date_conflicts");
    expect(rows).toEqual([{ from_claim: maskeen }]);
    await db.exec(`update kg_sources set date = null, date_basis = null where source_id = '${GARAB}'`);
    expect((await db.query("select * from kg_claim_link_date_conflicts")).rows).toEqual([]);
  });

  it("takes a divergence judgement only from the curator, with reasoning", async () => {
    const naam = await id("naam");
    await expect(
      db.exec(`insert into kg_divergence_judgements (concept_id, source_id, judgement, reasoning, provenance)
               values (${naam}, '${MASKEEN}', 'distortion', 'model says so', 'ai_draft')`),
    ).rejects.toThrow();
    await expect(
      db.exec(`insert into kg_divergence_judgements (concept_id, source_id, judgement, reasoning, provenance)
               values (${naam}, '${MASKEEN}', 'school', '  ', 'human_verified')`),
    ).rejects.toThrow();
    await db.exec(`insert into kg_divergence_judgements (concept_id, source_id, judgement, reasoning, provenance)
                   values (${naam}, '${MASKEEN}', 'school', 'Consistent with his lineage; cites the text.', 'human_verified')`);
  });
});

describe("097 knowledge graph: acceptance test 1D, the deeper meaning of ਨਾਮੁ", () => {
  it("finds the concept from any spelling of the word", async () => {
    for (const word of ["ਨਾਮੁ", "ਨਾਉ"]) {
      const { rows } = await db.query<{ slug: string }>("select slug from kg_concepts_for_word($1)", [word]);
      expect(rows.map((r) => r.slug), word).toEqual(["naam"]);
    }
    expect((await db.query("select * from kg_concepts_for_word('ਨਾਮ')")).rows).toEqual([]);
    await db.exec(`insert into kg_lexeme_concepts (word_id, concept_id, provenance)
                   select w.id, c.id, 'ai_draft' from words w, kg_concepts c where w.gurmukhi = 'ਨਾਮ' and c.slug = 'naam'`);
    const { rows } = await db.query<{ slug: string }>("select slug from kg_concepts_for_word('ਨਾਮ')");
    expect(rows.map((r) => r.slug)).toEqual(["naam"]);
  });

  it("gathers each source's definition, with where to read it, oldest dated source first", async () => {
    const { rows } = await db.query<{
      source_id: string; person: string; kind: string; statement: string; passage_id: string;
      locator: Record<string, number>; text: string; translation: string | null; review_status: string;
    }>("select * from kg_concept_definitions('naam')");
    expect(rows.map((r) => [r.source_id, r.person])).toEqual([
      [MASKEEN, "maskeen"],
      [GARAB, "ਭਾਈ ਸੰਤੋਖ ਸਿੰਘ"],
    ]);
    expect(rows[0].locator).toEqual({ start_ms: 58000, end_ms: 114000 });
    expect(rows[0].translation).toBe("Naam is not a word; it is the felt sense of being.");
    expect(rows[1].translation).toBeNull();
    expect(rows.every((r) => r.review_status === "unreviewed")).toBe(true);
  });

  it("names the neighbouring concepts, and says which tradition each belongs to", async () => {
    const { rows } = await db.query<{ slug: string; type: string; tradition: string; direction: string }>(
      "select slug, type, tradition, direction from kg_concept_neighbours('naam') order by slug",
    );
    expect(rows).toEqual([
      { slug: "nama-japa-vedantic", type: "close_to", tradition: "vedantic", direction: "out" },
      { slug: "simran", type: "practised_by", tradition: "sikh", direction: "out" },
    ]);
  });
});
