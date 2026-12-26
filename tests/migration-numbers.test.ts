/**
 * Every file in supabase/migrations has a number of its own. Two branches can each take the next free
 * one, and git merges them without a conflict because the file names differ.
 */
import { describe, it, expect } from "vitest";
import { readdirSync } from "node:fs";

const clashes = (files: string[]) => {
  const byNumber = new Map<string, string[]>();
  for (const f of files) byNumber.set(f.slice(0, 3), [...(byNumber.get(f.slice(0, 3)) ?? []), f]);
  return [...byNumber.values()].filter((fs) => fs.length > 1);
};
const files = readdirSync("supabase/migrations").filter((f) => f.endsWith(".sql")).sort();

describe("migration numbers", () => {
  it("spots two migrations with one number", () => {
    expect(clashes(["111_a.sql", "112_b.sql", "112_c.sql"])).toEqual([["112_b.sql", "112_c.sql"]]);
  });

  it("are used once each", () => {
    expect(clashes(files), "rename the unmerged one to the next free number").toEqual([]);
  });

  it("are three digits, then a lower-case name", () => {
    expect(files.filter((f) => !/^\d{3}_[a-z0-9_]+\.sql$/.test(f))).toEqual([]);
  });
});
