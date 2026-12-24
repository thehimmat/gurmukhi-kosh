/**
 * Migration 110: written texts (the Suraj Prakash verse, Vir Singh's commentary) as sources, and
 * claims drafted from them loading like any other bundle.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

const VERSE = "text:sp-r7-025";
const P = `${VERSE}#031`;

let db: PGlite;
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

describe("110 text sources", () => {
  it("takes a text source and its verse passages", async () => {
    await db.query(`insert into kg_sources (source_id, kind, person, work, title, language, tier)
                    values ($1, 'text', 'Kavi Santokh Singh', 'Suraj Prakash', 'Suraj Prakash, Ras 7, aṇshū 25', 'braj', 'original')`, [VERSE]);
    await db.query(`insert into kg_passages (passage_id, source_id, ord, tier, language, locator, text, text_hash)
                    values ($1, $2, 31, 'original', 'braj', '{"section":"R7","anshu":25,"verse":31}', 'ਗੁਲਬਾਗ ਦਿਲਬਾਗ ॥੩੧॥', 'ddddddddddd1')`, [P, VERSE]);
    expect((await one<{ n: number }>("select count(*)::int as n from kg_passages where source_id = $1", [VERSE])).n).toBe(1);
  });

  it("refuses a text source id that doesn't say it is a text", async () => {
    await expect(db.query(`insert into kg_sources (source_id, kind, title, tier) values ('sp-r7-026', 'text', 't', 'original')`))
      .rejects.toThrow(/check/);
  });

  it("loads a bundle drafted from the verse", async () => {
    const header = { bundle_version: 1, run_id: "sp-pilot-test", source_id: VERSE, extractor: "kg-extract 0.1", model: "claude",
                     narrative: [{ section: "R7", anshu: 25 }] };
    const claims = [{ claim_id: "aaaaaaaaaaaa", kind: "animal", passage_id: P, evidence: "ਗੁਲਬਾਗ", flags: [], notes: "",
                      subject_ref: { slug: "gulbag", type: "animal", label: "ਗੁਲਬਾਗ", english: "Gulbagh" } }];
    const r = (await one<{ r: { written: Record<string, number> } }>("select kg_load_bundle($1::jsonb, $2::jsonb) as r",
      [JSON.stringify(header), JSON.stringify(claims)])).r;
    expect(r.written.kg_mentions).toBe(1);
  });
});
