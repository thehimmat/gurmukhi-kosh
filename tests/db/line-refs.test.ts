/**
 * Migration 094 (#244): every line has a short public `ref` that never changes and is never given to
 * another line, so permalinks survive a source reload.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb, applyFrom } from "./replay";
import { linesLoadSql, type LoadLine } from "../../pipeline/shared/load-sql";

const MIGRATION = "094_line_refs.sql";
// A letter first, so a ref can never be mistaken for a numeric line id.
const REF = /^[a-hjkmnp-tv-z][0-9a-hjkmnp-tv-z]{5}$/;

const sggs: LoadLine[] = [
  { verse_id: 1, ang: 1, line_no: 1, shabad_id: null, gurmukhi: "ਸਤਿ ਨਾਮੁ ਕਰਤਾ ॥" },
  { verse_id: 2, ang: 1, line_no: 2, shabad_id: null, gurmukhi: "ਗੁਰ ਪ੍ਰਸਾਦਿ ॥੧॥" },
];
const ghazals: LoadLine[] = [{ verse_id: 1, ang: 1, line_no: 1, shabad_id: null, gurmukhi: "ਗੁਪਤੁ ਬਚਨੁ ॥੧॥" }];

type Row = { id: number; ref: string; seq: number; code: string; verse_id: number; external_refs: Record<string, number> };

let db: PGlite;
const load = (code: string, lines: LoadLine[]) => db.exec(linesLoadSql(code, lines).sql);
const rows = async () =>
  (await db.query<Row>(
    `select l.id, l.ref, l.seq, s.code, l.verse_id, l.external_refs
       from lines l join sources s on s.id = l.source_fk order by s.code, l.verse_id`
  )).rows;
const refOf = async (code: string, verse: number) => (await rows()).find((r) => r.code === code && r.verse_id === verse)!.ref;
const issued = async () => (await db.query<{ n: number }>("select count(*)::int as n from line_refs")).rows[0].n;
const sourceFk = (code: string) => `(select id from sources where code = '${code}')`;

beforeAll(async () => {
  db = await freshDb({ before: MIGRATION });
  await load("sggs_banidb_v2", sggs);
  await load("nand_lal_ghazals", ghazals);
  await applyFrom(db, MIGRATION);
}, 120_000);

describe("line refs (094)", () => {
  it("backfills a unique ref and the reading order onto every existing line", async () => {
    const all = await rows();
    expect(all).toHaveLength(3);
    for (const r of all) {
      expect(r.ref).toMatch(REF);
      expect(Number(r.seq)).toBe(r.verse_id);
    }
    expect(new Set(all.map((r) => r.ref)).size).toBe(3);
  });

  it("records BaniDB's verse id for BaniDB sources only", async () => {
    const all = await rows();
    expect(all.find((r) => r.code === "sggs_banidb_v2" && r.verse_id === 2)!.external_refs).toEqual({ banidb: 2 });
    expect(all.find((r) => r.code === "nand_lal_ghazals")!.external_refs).toEqual({});
  });

  it("keeps refs when a source load is re-run, without issuing more", async () => {
    const before = await rows();
    const count = await issued();
    await load("sggs_banidb_v2", sggs);
    expect(await rows()).toEqual(before);
    expect(await issued()).toBe(count);
  });

  it("keeps the ref through an upsert, as the BaniDB ingest does", async () => {
    const ref = await refOf("sggs_banidb_v2", 1);
    await db.exec(`insert into lines (source_fk, verse_id, ang, line_no, gurmukhi)
      values (${sourceFk("sggs_banidb_v2")}, 1, 1, 1, 'ਸਤਿ ਨਾਮੁ ॥')
      on conflict (source_fk, verse_id) do update set gurmukhi = excluded.gurmukhi`);
    expect(await refOf("sggs_banidb_v2", 1)).toBe(ref);
  });

  it("gives a newly loaded line its own ref", async () => {
    await load("sggs_banidb_v2", [{ verse_id: 3, ang: 1, line_no: 3, shabad_id: null, gurmukhi: "ਆਦਿ ਸਚੁ ॥" }]);
    const ref = await refOf("sggs_banidb_v2", 3);
    expect(ref).toMatch(REF);
    expect((await rows()).filter((r) => r.ref === ref)).toHaveLength(1);
  });

  it("rejects changing or clearing a ref", async () => {
    await expect(db.exec("update lines set ref = 'zzzzzz' where verse_id = 2")).rejects.toThrow(/immutable/);
    await expect(db.exec("update lines set ref = null where verse_id = 2")).rejects.toThrow(/immutable/);
  });

  it("gives a deleted line its ref back when the same line is loaded again", async () => {
    const ref = await refOf("nand_lal_ghazals", 1);
    await db.exec(`delete from word_occurrences where line_id in (select id from lines where source_fk = ${sourceFk("nand_lal_ghazals")});
      delete from lines where source_fk = ${sourceFk("nand_lal_ghazals")}`);
    await load("nand_lal_ghazals", ghazals);
    expect(await refOf("nand_lal_ghazals", 1)).toBe(ref);
  });

  it("never gives a deleted line's ref to different text", async () => {
    const ref = await refOf("nand_lal_ghazals", 1);
    await db.exec(`delete from word_occurrences where line_id in (select id from lines where source_fk = ${sourceFk("nand_lal_ghazals")});
      delete from lines where source_fk = ${sourceFk("nand_lal_ghazals")}`);
    await load("nand_lal_ghazals", [{ ...ghazals[0], gurmukhi: "ਬਚਨੁ ਗੁਪਤੁ ॥੧॥" }]);
    expect(await refOf("nand_lal_ghazals", 1)).not.toBe(ref);
    await expect(db.exec(`insert into lines (source_fk, verse_id, ang, line_no, gurmukhi, ref)
      values (${sourceFk("nand_lal_ghazals")}, 9, 1, 9, 'ਨਾਮੁ ॥', '${ref}')`)).rejects.toThrow(/already issued/);
  });

  it("lets the API roles read refs but not the registry", async () => {
    await db.exec("set role anon");
    try {
      const r = await db.query<{ ref: string }>("select ref from lines where verse_id = 2");
      expect(r.rows[0].ref).toMatch(REF);
      await expect(db.query("select * from line_refs")).rejects.toThrow(/permission denied/);
    } finally {
      await db.exec("reset role");
    }
  });

  it("issues refs to a load by the service role", async () => {
    await db.exec("set role service_role");
    try {
      await load("sggs_banidb_v2", [{ verse_id: 4, ang: 1, line_no: 4, shabad_id: null, gurmukhi: "ਜੁਗਾਦਿ ਸਚੁ ॥" }]);
    } finally {
      await db.exec("reset role");
    }
    expect(await refOf("sggs_banidb_v2", 4)).toMatch(REF);
  });
});
