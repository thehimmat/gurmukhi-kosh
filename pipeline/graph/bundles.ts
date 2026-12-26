/**
 * Load kg-extract claims bundles into the knowledge graph (migrations 105, 106).
 *
 *   npm run load:kg-bundles -- <bundle.jsonl | dir> [...] [--dry-run]
 *
 * Each bundle is one recording's drafted claims (thehimmat/kg-extract): a header line, then one
 * claim per line. Each goes to kg_replace_bundle (migration 114) in one call with the sha256 of its
 * file, so a bundle loads whole or not at all. An unchanged bundle is skipped; a changed one (kg-extract
 * rebuilt it) replaces the unreviewed rows its earlier version loaded, so no stale link stays. The recording's passages must already be in the graph
 * (the nightly graph refresh loads them). Claims the loader can't place are listed, not fatal.
 * A run is taken back out with kg_rollback_run('<run id>').
 *
 * Then it fills coordinates for named places that have none from pipeline/graph/places.json
 * (kg_set_place_coords, migration 107), so new places from the extraction land on the map.
 *
 * --dry-run reads and checks the bundles and writes nothing.
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (in .env.local or the environment).
 */
import { config } from "dotenv";
config({ path: ".env.local" });

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export type BundleHeader = { run_id: string; source_id: string; bundle_version: number; [k: string]: unknown };
export type Bundle = { header: BundleHeader; claims: Record<string, unknown>[] };

/** Parses one bundle file. Throws on a missing header, a bad version or a claim with no passage. */
export function parseBundle(text: string): Bundle {
  const lines = text.split("\n").filter((l) => l.trim());
  if (!lines.length) throw new Error("empty bundle");
  const header = JSON.parse(lines[0]) as BundleHeader;
  if (header.bundle_version !== 1) throw new Error(`unknown bundle_version ${header.bundle_version}`);
  if (!header.run_id || !header.source_id) throw new Error("bundle header needs run_id and source_id");
  const claims = lines.slice(1).map((l, i) => {
    const c = JSON.parse(l) as Record<string, unknown>;
    if (typeof c.passage_id !== "string" || !c.passage_id.startsWith(`${header.source_id}#`)) {
      throw new Error(`claim ${i + 1} cites ${String(c.passage_id)}, not a passage of ${header.source_id}`);
    }
    return c;
  });
  return { header, claims };
}

/** The sha256 of a bundle file's text: kg_replace_bundle skips a bundle it has loaded with this hash. */
export function bundleHash(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

export function findBundles(paths: string[]): string[] {
  return paths.flatMap((p) =>
    statSync(p).isDirectory()
      ? readdirSync(p).filter((n) => n.endsWith(".bundle.jsonl")).sort().map((n) => join(p, n))
      : [p]);
}

export type PlaceCoords = {
  slug: string; lat?: number; lng?: number; precision?: string; modern?: string; notes?: string;
  kind?: string; within?: string;
};

const KINDS = ["settlement", "site", "region", "river", "realm", "generic"];
const PRECISIONS = ["exact", "settlement", "region", "approximate", "uncertain"];

/**
 * Reads the places list; throws on a place without a slug, coordinates out of range or given
 * only half, or an unknown precision or kind.
 */
export function parsePlaces(text: string): PlaceCoords[] {
  const places = (JSON.parse(text) as { places: PlaceCoords[] }).places;
  for (const p of places) {
    const hasLat = p.lat !== undefined, hasLng = p.lng !== undefined;
    if (!p.slug || hasLat !== hasLng || (hasLat && !(Math.abs(p.lat!) <= 90 && Math.abs(p.lng!) <= 180))) {
      throw new Error(`bad place ${JSON.stringify(p)}`);
    }
    if (p.precision && !PRECISIONS.includes(p.precision)) throw new Error(`bad precision for ${p.slug}: ${p.precision}`);
    if (p.kind && !KINDS.includes(p.kind)) throw new Error(`bad kind for ${p.slug}: ${p.kind}`);
  }
  return places;
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const paths = args.filter((a) => a !== "--dry-run");
  if (!paths.length || paths.some((p) => !existsSync(p))) {
    console.error("usage: bundles.ts <bundle.jsonl | dir> [...] [--dry-run]");
    process.exit(1);
  }
  const { supabaseAdmin } = dryRun ? { supabaseAdmin: null } : await import("../shared/db");
  const db = supabaseAdmin ? supabaseAdmin() : null;
  let failed = 0;
  for (const file of findBundles(paths)) {
    try {
      const text = readFileSync(file, "utf8");
      const b = parseBundle(text);
      if (!db) {
        console.log(`${file}: ${b.claims.length} claims for ${b.header.source_id} (run ${b.header.run_id}), dry run`);
        continue;
      }
      const { data, error } = await db.rpc("kg_replace_bundle", {
        p_header: b.header, p_claims: b.claims, p_sha256: bundleHash(text),
      });
      if (error) throw new Error(error.message);
      const r = data as {
        unchanged?: boolean; written?: Record<string, number>; removed?: Record<string, number>;
        kept_reviewed?: number; skipped?: { claim_id: string; reason: string }[];
      };
      if (r.unchanged) continue;
      const removed = r.removed && Object.keys(r.removed).length ? ` removed ${JSON.stringify(r.removed)}` : "";
      const kept = r.kept_reviewed ? ` kept ${r.kept_reviewed} reviewed` : "";
      console.log(`${file}: ${JSON.stringify(r.written ?? {})}${removed}${kept}`);
      for (const s of r.skipped ?? []) console.log(`  skipped ${s.claim_id}: ${s.reason}`);
    } catch (e) {
      failed++;
      console.error(`${file}: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (db) {
    const places = parsePlaces(readFileSync("pipeline/graph/places.json", "utf8"));
    const { data, error } = await db.rpc("kg_set_place_coords", { p_places: places });
    if (error) {
      failed++;
      console.error(`places: ${error.message}`);
    } else console.log(`places: coordinates filled for ${data}`);
  }
  if (failed) process.exit(1);
}

if (process.argv[1] && process.argv[1].endsWith("bundles.ts")) main();
