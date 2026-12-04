/**
 * Migration 096: the curator's work-level language varieties (confirmed 2026-12-03, the table in #433),
 * plus two Dasam shabad-level claims: Zafarnāmah (Persian) and Chaṇḍī dī Vār (Old Panjabi).
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, applyFrom } from "./replay";

const MIGRATION = "096_work_language_varieties.sql";

type Claim = { code: string; scope: string; shabad_id: number | null; variety: string; provenance: string };
const CLAIMS = `
  select s.code, c.scope, c.shabad_id, c.variety, c.provenance
    from language_variety_claims c join sources s on s.id = c.source_fk
   order by s.rank, c.scope desc, c.shabad_id nulls first, c.variety`;

const WORK_LEVEL: [string, string[]][] = [
  ["sggs_banidb_v2", ["gatha", "lahndi", "old_panjabi", "persian", "sahaskriti", "sant_bhasha"]],
  ["dasam_banidb_v2", ["braj"]],
  ["sarbloh_budha_dal", ["braj"]],
  ["bhai_gurdas_banidb_v2", ["old_panjabi"]],
  ["gurdas_singh_vaar_2008", ["old_panjabi"]],
  ["nand_lal_ghazals", ["persian"]],
  ["gur_sobha_iss", ["braj"]],
];

describe("096 on a database without the Dasam text (fresh replay)", () => {
  let db: PGlite;
  beforeAll(async () => {
    db = await freshDb({ before: MIGRATION });
    await applyFrom(db, MIGRATION);
  }, 300_000);

  it("asserts each work's varieties, as the curator, with no citation", async () => {
    const rows = (await db.query<Claim>(CLAIMS)).rows;
    const work = rows.filter((r) => r.scope === "work");
    for (const [code, varieties] of WORK_LEVEL)
      expect(work.filter((r) => r.code === code).map((r) => r.variety).sort()).toEqual(varieties);
    expect(work).toHaveLength(12);
    expect(new Set(rows.map((r) => r.provenance))).toEqual(new Set(["human_verified"]));
  });

  it("skips the shabad claims when none of the named Dasam shabads is loaded", async () => {
    expect((await db.query<Claim>(CLAIMS)).rows.filter((r) => r.scope === "shabad")).toEqual([]);
  });

  it("adds nothing when run again", async () => {
    const before = (await db.query<Claim>(CLAIMS)).rows.length;
    await applyFrom(db, MIGRATION);
    expect((await db.query<Claim>(CLAIMS)).rows.length).toBe(before);
  });
});

describe("096 on a database with the Dasam text", () => {
  let db: PGlite;
  beforeAll(async () => {
    db = await freshDb({ before: MIGRATION });
    // BaniDB shabad ids: 7738–7740 are Chaṇḍī dī Vār (angs 119–127), 12797 is Zafarnāmah (angs 1389–1394).
    await db.exec(`
      insert into shabads (id, ang_start) values (7738, 119), (7739, 120), (7740, 120), (12797, 1389);
      insert into lines (source_fk, verse_id, shabad_id, ang, line_no, gurmukhi)
      select s.id, v.verse_id, v.shabad_id, v.ang, 1, v.g
        from sources s, (values (80052, 7738, 119, 'ਚੰਡੀ ਦੀ ਵਾਰ ॥'), (80093, 7739, 120, 'ਦੋਹਰਾ ॥'),
                               (80096, 7740, 120, 'ਪਉੜੀ ॥'), (140154, 12797, 1389, 'ੴ ਹੁਕਮ ਸਤਿ ॥'))
             v(verse_id, shabad_id, ang, g)
       where s.code = 'dasam_banidb_v2';
    `);
    await applyFrom(db, MIGRATION);
  }, 300_000);

  it("claims Old Panjabi for Chaṇḍī dī Vār and Persian for Zafarnāmah, on the Dasam source", async () => {
    const shabad = (await db.query<Claim>(CLAIMS)).rows.filter((r) => r.scope === "shabad");
    expect(shabad.map((r) => [r.code, r.shabad_id, r.variety])).toEqual([
      ["dasam_banidb_v2", 7738, "old_panjabi"],
      ["dasam_banidb_v2", 7739, "old_panjabi"],
      ["dasam_banidb_v2", 7740, "old_panjabi"],
      ["dasam_banidb_v2", 12797, "persian"],
    ]);
  });
});

describe("096 when the Dasam text is loaded but a named shabad is missing", () => {
  it("fails rather than claiming part of a work", async () => {
    const db = await freshDb({ before: MIGRATION });
    await db.exec(`
      insert into shabads (id, ang_start) values (7738, 119);
      insert into lines (source_fk, verse_id, shabad_id, ang, line_no, gurmukhi)
      select id, 80052, 7738, 119, 1, 'ਚੰਡੀ ਦੀ ਵਾਰ ॥' from sources where code = 'dasam_banidb_v2';
    `);
    await expect(applyFrom(db, MIGRATION)).rejects.toThrow(/096/);
  }, 300_000);
});
