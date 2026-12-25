/**
 * Writes tests/fixtures/kg-people.json: what kg_people_graph() and kg_whos_who() return for the
 * people seed (migration 102), from a local replay of the migrations. The view tests use it, and
 * /admin/people reads it in development when KG_PEOPLE_FIXTURE is set (no database needed).
 *
 *   npx tsx scripts/kg-people-fixture.ts
 */
import { writeFileSync } from "node:fs";
import { freshDb } from "../tests/db/replay";

const OUT = "tests/fixtures/kg-people.json";

async function main() {
  const db = await freshDb();
  const graph = (await db.query<{ g: unknown }>("select kg_people_graph() as g")).rows[0].g;
  const slugs = (await db.query<{ slug: string }>("select slug from kg_concepts where type = 'person' order by slug")).rows;
  const whosWho: Record<string, unknown> = {};
  for (const { slug } of slugs) {
    whosWho[slug] = (await db.query<{ w: unknown }>("select kg_whos_who($1) as w", [slug])).rows[0].w;
  }
  writeFileSync(OUT, JSON.stringify({ graph, whosWho }, null, 1) + "\n");
  console.log(`wrote ${OUT}: ${slugs.length} people`);
  await db.close();
  process.exit(0);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
