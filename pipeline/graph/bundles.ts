/**
 * Load kg-extract claims bundles into the knowledge graph (migrations 105, 106).
 *
 *   npm run load:kg-bundles -- <bundle.jsonl | dir> [...] [--dry-run]
 *
 * Each bundle is one recording's drafted claims (thehimmat/kg-extract): a header line, then one
 * claim per line. Each goes to kg_load_bundle in one call, so a bundle loads whole or not at all,
 * and loading it again writes nothing new. The recording's passages must already be in the graph
 * (the nightly graph refresh loads them). Claims the loader can't place are listed, not fatal.
 * A run is taken back out with kg_rollback_run('<run id>').
 *
 * --dry-run reads and checks the bundles and writes nothing.
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (in .env.local or the environment).
 */
import { config } from "dotenv";
config({ path: ".env.local" });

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

export function findBundles(paths: string[]): string[] {
  return paths.flatMap((p) =>
    statSync(p).isDirectory()
      ? readdirSync(p).filter((n) => n.endsWith(".bundle.jsonl")).sort().map((n) => join(p, n))
      : [p]);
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
      const b = parseBundle(readFileSync(file, "utf8"));
      if (!db) {
        console.log(`${file}: ${b.claims.length} claims for ${b.header.source_id} (run ${b.header.run_id}), dry run`);
        continue;
      }
      const { data, error } = await db.rpc("kg_load_bundle", { p_header: b.header, p_claims: b.claims });
      if (error) throw new Error(error.message);
      const r = data as { written: Record<string, number>; skipped: { claim_id: string; reason: string }[] };
      console.log(`${file}: ${JSON.stringify(r.written)}`);
      for (const s of r.skipped) console.log(`  skipped ${s.claim_id}: ${s.reason}`);
    } catch (e) {
      failed++;
      console.error(`${file}: ${e instanceof Error ? e.message : e}`);
    }
  }
  if (failed) process.exit(1);
}

if (process.argv[1] && process.argv[1].endsWith("bundles.ts")) main();
