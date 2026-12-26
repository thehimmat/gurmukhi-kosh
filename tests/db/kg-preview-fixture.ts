/**
 * Writes a /admin/people fixture from a local replay plus kg-extract bundles, so the views can be
 * previewed with extracted claims without the production database.
 *   npx tsx tests/db/kg-preview-fixture.ts <out.json> <runs dir>... [--passages <dir>...]
 * With --passages, each bundle's source is loaded from the passage-file folder for it found under
 * those dirs (katha-transcripts passages/, kg-extract sources/sp/), so excerpts are real; otherwise a
 * stand-in passage is made for each one a claim cites.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { freshDb } from "./replay";
import { findBundles, parseBundle } from "../../pipeline/graph/bundles";
import { buildRows, parsePassageFile } from "../../pipeline/graph/rows";

function passageDir(sourceId: string, roots: string[]): string | null {
  const id = sourceId.split(":")[1];
  for (const r of roots) {
    for (const d of [join(r, id), join(r, `text-${id}`)]) if (existsSync(join(d, "source.json"))) return d;
  }
  return null;
}

async function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf("--passages");
  const roots = at >= 0 ? args.slice(at + 1) : [];
  const [out, ...dirs] = at >= 0 ? args.slice(0, at) : args;
  const db = await freshDb();
  for (const file of findBundles(dirs)) {
    const { header, claims } = parseBundle(readFileSync(file, "utf8"));
    const src = String(header.source_id);
    const dir = passageDir(src, roots);
    if (dir) {
      const file = parsePassageFile(readFileSync(join(dir, "source.json"), "utf8"), readFileSync(join(dir, "passages.jsonl"), "utf8"));
      const rows = buildRows(file.source, file.passages);
      const s = rows.source;
      await db.query(`insert into kg_sources (source_id, kind, person, work, title, language, tier, raw)
                      values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict do nothing`,
        [s.source_id, s.kind, s.person, s.work, s.title, s.language, s.tier, JSON.stringify(s.raw)]);
      for (const p of rows.passages) {
        await db.query(`insert into kg_passages (passage_id, source_id, ord, tier, language, locator, text, text_hash)
                        values ($1,$2,$3,$4,$5,$6,$7,$8) on conflict do nothing`,
          [p.passage_id, p.source_id, p.ord, p.tier, p.language, JSON.stringify(p.locator), p.text, p.text_hash]);
      }
    } else {
      await db.query("insert into kg_sources (source_id, kind, title, tier) values ($1,$2,$1,'commentary') on conflict do nothing",
        [src, src.split(":")[0]]);
      const pids = [...new Set(claims.map((c) => String((c as { passage_id: string }).passage_id)))].sort();
      for (const pid of pids) {
        const sec = Number(pid.split("#")[1].split("-")[0]);
        await db.query(
          "insert into kg_passages (passage_id, source_id, ord, tier, locator, text, text_hash) values ($1,$2,$3,'commentary',$4,'x',$5) on conflict do nothing",
          [pid, src, sec, JSON.stringify({ start_ms: sec * 1000 }), (pid.replace(/\W/g, "") + "000000000000").slice(-12)]);
      }
    }
    const r = (await db.query<{ r: unknown }>("select kg_load_bundle($1::jsonb,$2::jsonb) as r", [JSON.stringify(header), JSON.stringify(claims)])).rows[0].r;
    console.log(file, dir ? "(passages)" : "", JSON.stringify(r).slice(0, 120));
  }
  const graph = (await db.query<{ g: unknown }>("select kg_people_graph() as g")).rows[0].g;
  const slugs = (await db.query<{ slug: string }>("select slug from kg_concepts where type = 'person' order by slug")).rows;
  const whosWho: Record<string, unknown> = {};
  const claims: Record<string, unknown> = {};
  for (const { slug } of slugs) {
    whosWho[slug] = (await db.query<{ w: unknown }>("select kg_whos_who($1) as w", [slug])).rows[0].w;
    claims[slug] = (await db.query<{ c: unknown }>("select kg_claims_for($1) as c", [slug])).rows[0].c;
  }
  writeFileSync(out, JSON.stringify({ graph, whosWho, claims }));
  console.log(`wrote ${out}: ${slugs.length} people`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
