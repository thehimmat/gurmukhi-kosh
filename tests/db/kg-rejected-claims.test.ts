/**
 * Migration 117: a rejected claim leaves nothing behind in the family tree or the timeline, and
 * undoing the rejection brings it back. Runs the seed (102) through kg_curate_claim (113),
 * kg_people_graph and the views' own shaping (lib/people.ts), as /admin/people does.
 */
import { describe, it, expect, beforeAll, beforeEach, afterEach } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { buildTimeline, buildTree, type PeopleGraph, type TimeWindow } from "@/lib/people";
import { freshDb } from "./replay";

const ALL: TimeWindow = { from: 1500, to: 1800, showUndated: true };
type Claim = { table: string; id: number; kind: string; other: string | null; other_label: string | null };

let db: PGlite;
const one = async <T>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows[0];
const graph = async () => (await one<{ g: PeopleGraph }>("select kg_people_graph() as g")).g;
/** A person's claims as the who's who panel lists them. */
const claims = async (slug: string, match: (c: Claim) => boolean) => {
  const found = (await one<{ c: Claim[] }>("select kg_claims_for($1) as c", [slug])).c.filter(match);
  expect(found.length).toBeGreaterThan(0);
  return found;
};
const curate = async (rows: Claim[], action: string) => {
  for (const r of rows) await one("select kg_curate_claim($1, $2, $3)", [r.table, r.id, action]);
};
const ids = (g: PeopleGraph, associations = false) => buildTree(g, ALL, new Set(), { associations }).elements.map((e) => e.data.id);
const timelineIds = (g: PeopleGraph) => {
  const t = buildTimeline(g, ALL);
  return [...t.items.map((i) => i.id), ...t.undated.map((u) => u.slug)];
};

beforeAll(async () => {
  db = await freshDb();
}, 120_000);
beforeEach(async () => { await db.exec("begin"); });
afterEach(async () => { await db.exec("rollback"); });

describe("117 family tree", () => {
  it("drops a union left with one person by a rejected child claim, and restores it", async () => {
    const before = await graph();
    const union = before.unions.find((u) => u.key === "bidhi-chand-wife")!;
    expect(ids(before)).toEqual(expect.arrayContaining([`union:${union.id}`, `unknown:${union.id}`, "bhai-bidhi-chand", "lal-chand"]));

    const parents = await claims("lal-chand", (c) => c.kind === "parents");
    await curate(parents, "reject");
    const after = ids(await graph());
    for (const id of [`union:${union.id}`, `unknown:${union.id}`, "bhai-bidhi-chand", "lal-chand"]) expect(after).not.toContain(id);

    await curate(parents, "restore");
    expect(await graph()).toEqual(before);
  });

  it("drops a childless union whose partner claim is rejected, without a '?' in its place", async () => {
    const u = (await one<{ id: number }>("insert into kg_unions (key) values ('test-pair') returning id")).id;
    await db.query(`insert into kg_union_members (union_id, person_id, source_id, provenance)
      select $1, c.id, (select source_id from kg_union_members limit 1), 'ai_draft' from kg_concepts c
       where c.slug in ('bhai-gurdas', 'bibi-viro')`, [u]);
    expect(ids(await graph())).toContain(`union:${u}`);
    const partner = await claims("bhai-gurdas", (c) => c.kind === "spouse" && c.other === "bibi-viro");
    await curate(partner, "reject");
    const after = ids(await graph());
    expect(after).not.toContain(`union:${u}`);
    expect(after).not.toContain(`unknown:${u}`);
    expect(after).not.toContain("bhai-gurdas");   // no family link left
    await curate(partner, "restore");
    expect(ids(await graph())).toContain(`union:${u}`);
  });

  it("keeps a union that still links two people, with '?' for the rejected partner", async () => {
    const wife = await claims("baba-gurditta", (c) => c.kind === "spouse" && c.other === "mata-ananti");
    await curate(wife, "reject");
    const g = await graph();
    const union = g.unions.find((u) => u.key === "gurditta-wife")!;
    expect(union.members.map((m) => m.slug)).toEqual(["baba-gurditta"]);
    expect(ids(g)).toContain(`unknown:${union.id}`);
    expect(ids(g)).not.toContain("mata-ananti");
  });

  it("keeps a union with one person when nothing in it was rejected", async () => {
    const u = (await one<{ id: number }>("insert into kg_unions (key) values ('test-lone') returning id")).id;
    await db.query(`insert into kg_union_members (union_id, person_id, source_id, provenance)
      select $1, c.id, (select source_id from kg_union_members limit 1), 'ai_draft' from kg_concepts c where c.slug = 'bhai-gurdas'`, [u]);
    expect((await graph()).unions.some((x) => x.id === u)).toBe(true);
  });

  it("drops a rejected association line, and restores it", async () => {
    const before = ids(await graph(), true).filter((i) => i.startsWith("assoc:"));
    const a = (await graph()).associations[0];
    const rows = await claims(a.from, (c) => c.kind === "relation" && c.other === a.to);
    await curate(rows, "reject");
    expect(ids(await graph(), true)).not.toContain(`assoc:${a.from}:${a.type}:${a.to}`);
    await curate(rows, "restore");
    expect(ids(await graph(), true).filter((i) => i.startsWith("assoc:"))).toEqual(before);
  });
});

describe("117 timeline", () => {
  it("drops an event once everyone in it is rejected, and restores it", async () => {
    const before = await graph();
    const part = await claims("guru-hargobind", (c) => c.kind === "event" && c.other === "battle-kartarpur");
    expect(timelineIds(before)).toContain("battle-kartarpur");
    await curate(part, "reject");
    expect(timelineIds(await graph())).not.toContain("battle-kartarpur");
    await curate(part, "restore");
    expect(await graph()).toEqual(before);
  });

  it("keeps an event while anyone is left in it", async () => {
    await curate(await claims("bhai-gurdas", (c) => c.other === "compilation-adi-granth"), "reject");
    const g = await graph();
    expect(timelineIds(g)).toContain("compilation-adi-granth");
    expect(g.events.find((e) => e.slug === "compilation-adi-granth")!.participants.map((p) => p.slug)).toEqual(["guru-arjan-dev"]);
  });

  it("keeps an event that never named anyone", async () => {
    await db.exec("delete from kg_event_participants where event_id = (select id from kg_concepts where slug = 'battle-kartarpur')");
    expect(timelineIds(await graph())).toContain("battle-kartarpur");
  });

  it("drops a guruship band, and lists a life as undated, when those claims are rejected", async () => {
    await curate(await claims("guru-har-rai", (c) => c.kind === "event"), "reject");
    const t = buildTimeline(await graph(), ALL);
    expect(t.items.map((i) => i.id)).not.toContain("guruship-guru-har-rai");
    expect(t.items.map((i) => i.id)).not.toContain("life:guru-har-rai");
    expect(t.undated.map((u) => u.slug)).toContain("guru-har-rai");   // still there to open and undo
  });
});

describe("117 names", () => {
  const shownName = async () => (await graph()).people.find((p) => p.slug === "bhai-gurdas")!.translit!;
  const claimName = async (label: string, source: number) => {
    await db.query(`insert into kg_label_claims (concept_id, label, kind, source_id, provenance)
      select c.id, $1, 'alt', (select source_id from kg_sources order by source_id offset $2 limit 1), 'ai_draft'
        from kg_concepts c where c.slug = 'bhai-gurdas'`, [label, source]);
  };

  it("stops showing a name once every claim to it is rejected, and restores it", async () => {
    const name = await shownName();
    await claimName(name, 0);
    await claimName(name, 1);
    const rows = await claims("bhai-gurdas", (c) => c.kind === "name" && c.other_label === name);
    expect(rows).toHaveLength(2);
    await curate(rows.slice(0, 1), "reject");
    expect(await shownName()).toBe(name);      // the other source still says so
    await curate(rows, "reject");
    expect(await shownName()).not.toBe(name);
    await curate(rows, "restore");
    expect(await shownName()).toBe(name);
  });
});

it("117 stays curator-only", async () => {
  await db.exec("set local role anon");
  await expect(db.query("select kg_people_graph()")).rejects.toThrow(/permission denied/);
});
