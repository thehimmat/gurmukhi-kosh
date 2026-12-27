/**
 * Migration 095: one kosh, tagged along separate dimensions (docs/adr/001-one-kosh-tagged-dimensions.md).
 * Standing on every source; language-variety and date claims that must carry a citation or a curator's
 * assertion; Mahan Kosh–derived etymology attributed to Mahan Kosh, with heuristic lookups marked;
 * an empty paradigm layer reserved on lexemes.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, applyFrom } from "./replay";

let db: PGlite;
const rows = async <T>(sql: string) => (await db.query<T>(sql)).rows;
const one = async <T>(sql: string) => (await db.query<{ v: T }>(sql)).rows[0]?.v;

beforeAll(async () => {
  db = await freshDb({ before: "095_kosh_dimensions.sql" });
  // Etymology as it stands before 095: the Mahan Kosh pipeline's rule_derived rows carry no
  // source_code; Shackle's imported rows do.
  await db.exec(`
    insert into words (id, gurmukhi) values (900001, 'ਹੁਕਮੁ'), (900002, 'ਨਾਮੁ'), (900003, 'ਸੇਬ');
    insert into etymology (word_id, order_index, origin_language, root_form, derivation_note, source_text, provenance, source_code) values
      (900001, 1, 'Arabic',   'حکم',  'Platts: order, command', 'ਅ਼. [حکم]', 'rule_derived', null),
      (900002, 1, 'Sanskrit', 'नामन्', 'Monier-Williams: a name', 'ਸੰ. नामन्', 'rule_derived', null),
      (900003, 1, 'Persian',  'سیب',  null, 'ਫ਼ਾ. [سیب]', 'rule_derived', null),
      (900002, 2, 'Sanskrit', 'nāman', null, 'Skt nāman', 'imported', 'shackle');
  `);
  await applyFrom(db, "095_kosh_dimensions.sql");
}, 300_000);

describe("095: standing", () => {
  it("gives every existing source its standing", async () => {
    expect(await rows("select code, standing from sources order by rank")).toEqual([
      { code: "sggs_banidb_v2", standing: "gurbani" },
      { code: "dasam_banidb_v2", standing: "gurbani" },
      { code: "chandi_charitar_2_dg", standing: "gurbani" },
      { code: "sarbloh_budha_dal", standing: "gurbani" },
      { code: "bhai_gurdas_banidb_v2", standing: "kirtan_approved" },
      { code: "gurdas_singh_vaar_2008", standing: "sikh_literature" },
      { code: "nand_lal_ghazals", standing: "kirtan_approved" },
      { code: "gur_sobha_iss", standing: "sikh_literature" },
      { code: "suraj_prakash_rara", standing: "sikh_literature" },
    ]);
  });

  it("requires a standing on new sources, consistent with the coarse tier", async () => {
    const ins = (tier: string, standing: string | null) =>
      db.exec(`insert into sources (code, name, slug, kind, tier, standing)
               values ('t_${tier}_${standing}', 'T', 't-${tier}-${(standing ?? "none").replace(/_/g, "-")}', 'commentary', '${tier}', ${standing ? `'${standing}'` : "null"})`);
    await expect(ins("reference", null)).rejects.toThrow();
    await expect(ins("gurbani", "commentary")).rejects.toThrow();
    await expect(ins("historical", "gurbani")).rejects.toThrow();
    await expect(ins("reference", "commentary")).resolves.toBeDefined();
  });
});

describe("095: language-variety and date claims", () => {
  it("seeds the controlled vocabulary", async () => {
    const codes = (await rows<{ code: string }>("select code from language_varieties")).map((r) => r.code);
    for (const c of ["old_panjabi", "lahndi", "sant_bhasha", "braj", "sahaskriti", "gatha", "persian", "sanskrit", "modern_panjabi", "english"])
      expect(codes).toContain(c);
  });

  it("starts empty: nothing is asserted on anyone's behalf", async () => {
    // As 095 leaves it; the curator's first claims arrive in 096.
    const after095 = await freshDb({ before: "096_work_language_varieties.sql" });
    const count = async (t: string) => (await after095.query<{ v: number }>(`select count(*)::int as v from ${t}`)).rows[0].v;
    expect(await count("language_variety_claims")).toBe(0);
    expect(await count("date_claims")).toBe(0);
  }, 300_000);

  it("refuses a claim with neither a citation nor a curator's assertion", async () => {
    await expect(db.exec(`insert into language_variety_claims (source_fk, scope, variety, provenance)
                          values (1, 'work', 'braj', 'imported')`)).rejects.toThrow();
    await expect(db.exec(`insert into language_variety_claims (source_fk, scope, variety, provenance)
                          values (1, 'work', 'braj', 'ai_draft')`)).rejects.toThrow();
    await expect(db.exec(`insert into language_variety_claims (source_fk, scope, variety, provenance)
                          values (1, 'work', 'braj', 'human_verified')`)).resolves.toBeDefined();
    await expect(db.exec(`insert into date_claims (source_fk, scope, year_from, year_to, provenance, citation)
                          values (1, 'work', 1604, 1604, 'imported', 'Test citation')`)).resolves.toBeDefined();
    await expect(db.exec(`insert into date_claims (source_fk, scope, year_from, year_to, provenance)
                          values (1, 'work', 1604, 1604, 'rule_derived')`)).rejects.toThrow();
  });

  it("ties a narrower scope to its target", async () => {
    await expect(db.exec(`insert into language_variety_claims (source_fk, scope, variety, provenance)
                          values (1, 'shabad', 'persian', 'human_verified')`)).rejects.toThrow();
    await expect(db.exec(`insert into date_claims (source_fk, scope, year_from, year_to, provenance, citation)
                          values (1, 'work', 1700, 1600, 'imported', 'x')`)).rejects.toThrow();
  });

  it("is readable by the public only for public sources", async () => {
    await db.exec(`insert into language_variety_claims (source_fk, scope, variety, provenance)
                   values (7, 'work', 'braj', 'human_verified')`); // Gur Sobha: curator-only
    await db.exec("set role anon");
    try {
      expect(await one<number>("select count(*)::int as v from language_variety_claims where source_fk = 7")).toBe(0);
      expect(await one<number>("select count(*)::int as v from language_variety_claims where source_fk = 1")).toBeGreaterThan(0);
      await expect(db.exec(`insert into language_variety_claims (source_fk, scope, variety, provenance)
                            values (1, 'work', 'braj', 'human_verified')`)).rejects.toThrow();
    } finally {
      await db.exec("reset role");
    }
  });
});

describe("095: etymology", () => {
  it("attributes the Mahan Kosh pipeline's rows to Mahan Kosh, leaving cited rows alone", async () => {
    expect(await rows("select word_id, order_index, source_code from etymology where word_id between 900001 and 900003 order by 1, 2")).toEqual([
      { word_id: 900001, order_index: 1, source_code: "mahan_kosh" },
      { word_id: 900002, order_index: 1, source_code: "mahan_kosh" },
      { word_id: 900002, order_index: 2, source_code: "shackle" },
      { word_id: 900003, order_index: 1, source_code: "mahan_kosh" },
    ]);
  });

  it("marks how a root's gloss was found: exact headword (Monier-Williams) or homograph heuristic (Steingass/Platts)", async () => {
    expect(await rows("select word_id, order_index, lookup_basis from etymology where word_id between 900001 and 900003 order by 1, 2")).toEqual([
      { word_id: 900001, order_index: 1, lookup_basis: "heuristic_homograph" },
      { word_id: 900002, order_index: 1, lookup_basis: "exact_headword" },
      { word_id: 900002, order_index: 2, lookup_basis: null },
      { word_id: 900003, order_index: 1, lookup_basis: null },
    ]);
  });
});

describe("095: paradigm layer (reserved)", () => {
  it("adds an empty paradigm_classes table and a nullable lexemes.paradigm_class", async () => {
    expect(await one<number>("select count(*)::int as v from paradigm_classes")).toBe(0);
    expect(await one<string>(`select is_nullable as v from information_schema.columns
                              where table_name = 'lexemes' and column_name = 'paradigm_class'`)).toBe("YES");
  });
});
