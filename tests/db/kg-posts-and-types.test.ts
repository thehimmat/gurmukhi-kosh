/**
 * Migration 111: an officer or general of someone serves them; in_charge_of is for what a person runs.
 */
import { describe, it, expect, beforeAll } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { freshDb } from "./replay";

let db: PGlite;
const code = async (w: string) => (await db.query<{ c: string | null }>("select kg_bundle_relation_type($1) as c", [w])).rows[0].c;

beforeAll(async () => {
  db = await freshDb();
}, 120_000);

describe("111 posts", () => {
  it("maps an officer or general of someone to served", async () => {
    expect(await code("officer of")).toBe("served");
    expect(await code("General of")).toBe("served");
    expect(await code("employed by")).toBe("served");
  });

  it("keeps in_charge_of for what someone runs", async () => {
    expect(await code("in charge of")).toBe("in_charge_of");
    expect(await code("darogha of")).toBe("in_charge_of");
    expect(await code("commander of")).toBe("in_charge_of");
  });
});
