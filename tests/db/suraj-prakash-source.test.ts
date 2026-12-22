/**
 * Migration 104: Suraj Prakash (Rara Sahib typed text) as a curator-only corpus (source_rights 069,
 * corpora 070), with its shabads. The typed text is reserved to its typist, so it stays hidden from the
 * public until he gives permission.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";
import { linesLoadSql } from "../../pipeline/shared/load-sql";
import { wordText } from "../../pipeline/suraj-prakash/lines";

let db: PGlite;
beforeAll(async () => {
  db = await freshDb();
  // two made-up rows, as the build would write them
  await db.exec(linesLoadSql("suraj_prakash_rara", [
    { verse_id: 1, ang: 2, line_no: 1, shabad_id: 940001, gurmukhi: "ਪਰਖ ਦੀ ਪਹਿਲੀ ਤੁਕ ॥" },
    { verse_id: 2, ang: 2, line_no: 2, shabad_id: 940001, gurmukhi: "ਇਹ ਪਰਖ ਦੀ ਤੁਕ ਲਿਖਯਤੇ ॥" },
  ], wordText).sql);
}, 120_000);

const one = async <T>(sql: string) => (await db.query<{ v: T }>(sql)).rows[0]?.v;

describe("104: Suraj Prakash", () => {
  it("is a curator-only historical source read after Sri Gur Sobha", async () => {
    const s = (await db.query<Record<string, unknown>>(
      `select s.slug, s.kind, s.tier, s.rank, s.page_unit, s.searched_by_default, r.visibility, r.rights_status
         from sources s join source_rights r on r.code = s.code where s.code = 'suraj_prakash_rara'`,
    )).rows[0];
    expect(s).toEqual({ slug: "suraj-prakash", kind: "poetry", tier: "historical", rank: 60, page_unit: "Page",
      searched_by_default: false, visibility: "curator", rights_status: "pending" });
  });

  it("has a shabad for each of the 1,281 aṇshū, by Kavi Santokh Singh", async () => {
    expect(await one<number>("select count(*)::int as v from shabads where id between 940001 and 941281 and writer_english = 'Kavi Santokh Singh'"))
      .toBe(1281);
    expect(await one<number>("select count(*)::int as v from shabads s join sources src on src.id = s.source_fk where src.code = 'suraj_prakash_rara'"))
      .toBe(1281);
  });

  it("is hidden from the public, lines, shabads and words alike", async () => {
    await db.exec("set role anon");
    try {
      expect(await one<number>("select count(*)::int as v from sources where code = 'suraj_prakash_rara'")).toBe(0);
      expect(await one<number>("select count(*)::int as v from shabads where id between 940001 and 941281")).toBe(0);
      expect(await one<number>("select count(*)::int as v from lines where shabad_id = 940001")).toBe(0);
      expect(await one<number>("select count(*)::int as v from search_lines_contains('ਲਿਖਯਤੇ')")).toBe(0);
    } finally {
      await db.exec("reset role");
    }
  });

  it("shows once published", async () => {
    const fresh = await freshDb();
    await fresh.exec(linesLoadSql("suraj_prakash_rara", [
      { verse_id: 1, ang: 2, line_no: 1, shabad_id: 940001, gurmukhi: "ਇਹ ਪਰਖ ਦੀ ਤੁਕ ਲਿਖਯਤੇ ॥" },
    ], wordText).sql);
    await fresh.exec("update source_rights set visibility = 'public', rights_status = 'permitted' where code = 'suraj_prakash_rara'");
    await fresh.exec("set role anon");
    expect((await fresh.query<{ n: number }>("select count(*)::int as n from search_lines_contains('ਲਿਖਯਤੇ')")).rows[0].n).toBe(1);
  });
});
