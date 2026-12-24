/**
 * Writes a /admin/people fixture from a local replay plus kg-extract bundles, so the views can be
 * previewed with extracted claims without the production database.
 *   npx tsx scripts/kg-preview-fixture.ts <out.json> <runs dir>...
 */
import { writeFileSync } from "node:fs";
import { freshDb } from "../tests/db/replay";
import { findBundles, parseBundle } from "../pipeline/graph/bundles";
import { readFileSync } from "node:fs";

async function main() {
  const [out, ...dirs] = process.argv.slice(2);
  const db = await freshDb();
  for (const file of findBundles(dirs)) {
    const { header, claims } = parseBundle(readFileSync(file, "utf8"));
    const src = String(header.source_id);
    await db.query("insert into kg_sources (source_id, kind, title, tier) values ($1,'katha',$1,'commentary') on conflict do nothing", [src]);
    const pids = [...new Set(claims.map((c) => String((c as { passage_id: string }).passage_id)))].sort();
    for (const [i, pid] of pids.entries()) {
      const sec = Number(pid.split("#")[1]);
      await db.query(
        "insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash) values ($1,$2,$3,'commentary',$4,'x',$5) on conflict do nothing",
        [pid, src, sec, JSON.stringify({ start_ms: sec * 1000 }), (pid.replace(/\W/g, "") + "000000000000").slice(-12)]);
      void i;
    }
    const r = (await db.query<{ r: unknown }>("select kg_load_bundle($1::jsonb,$2::jsonb) as r", [JSON.stringify(header), JSON.stringify(claims)])).rows[0].r;
    console.log(file, JSON.stringify(r).slice(0, 160));
  }
  const graph = (await db.query<{ g: unknown }>("select kg_people_graph() as g")).rows[0].g;
  const slugs = (await db.query<{ slug: string }>("select slug from kg_concepts where type = 'person' order by slug")).rows;
  const whosWho: Record<string, unknown> = {};
  for (const { slug } of slugs) whosWho[slug] = (await db.query<{ w: unknown }>("select kg_whos_who($1) as w", [slug])).rows[0].w;
  writeFileSync(out, JSON.stringify({ graph, whosWho }));
  console.log(`wrote ${out}: ${slugs.length} people`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
