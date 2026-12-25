/**
 * Load passage files into the knowledge graph (migration 097), then tag concept mentions (098).
 *
 *   npm run load:graph -- <dir> [<dir> ...] [--canon <canon_lines.jsonl>] [--dry-run]
 *
 * Each <dir> is one passage file (it holds source.json and passages.jsonl) or a folder of them,
 * such as katha-transcripts/passages or scan-text-layer/passages. Build those first:
 *
 *   python3 tools/passages/build.py --canon canon_lines.jsonl <id> ...   (katha-transcripts)
 *   python3 scripts/passages.py <slug> ...                                (scan-text-layer)
 *
 * Per source: the source row and its passages are upserted by id, so a reload changes only what
 * changed (a corrected passage keeps its id; the old wording goes to kg_passage_history). Passages
 * that have left the file are reported, never deleted: mentions and claims on them may have been
 * reviewed. Anchors are derived, so they are replaced. Then kg_tag_mentions(source) runs.
 *
 * NUL characters are dropped from the text (Postgres cannot store them) and counted as nulsDropped.
 * A source that fails is reported and the rest still load; the run then exits 1.
 *
 * --canon places quoted ShabadOS lines on Kosh lines; without it, anchors keep their ShabadOS id
 * and no line ref. --dry-run prints the counts and writes nothing.
 *
 * Requires NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (in .env.local or the
 * environment), and migrations 097 and 098.
 */

import { config } from "dotenv";
config({ path: ".env.local" });

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { buildRows, parsePassageFile } from "./rows";
import { parseCanon, placeLine, where, type CanonLine, type KoshLine } from "./line-refs";

const WRITE = 500;

/** Every passage-file directory under the given paths. */
export function findPassageFiles(paths: string[]): string[] {
  const out: string[] = [];
  for (const p of paths) {
    if (existsSync(join(p, "source.json"))) {
      out.push(p);
      continue;
    }
    for (const name of readdirSync(p).sort()) {
      const d = join(p, name);
      if (statSync(d).isDirectory() && existsSync(join(d, "source.json"))) out.push(d);
    }
  }
  return out;
}

/** Loads every file even when one fails, so a bad source cannot hold back the ones after it (#484). */
export async function loadEach(dirs: string[], load: (dir: string) => Promise<void>): Promise<string[]> {
  const failures: string[] = [];
  for (const dir of dirs) {
    try {
      await load(dir);
    } catch (e) {
      const failure = `${dir}: ${e instanceof Error ? e.message : e}`;
      console.error(failure);
      failures.push(failure);
    }
  }
  return failures;
}

function readPassageFile(dir: string) {
  return parsePassageFile(readFileSync(join(dir, "source.json"), "utf8"), readFileSync(join(dir, "passages.jsonl"), "utf8"));
}

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const canonAt = args.indexOf("--canon");
  const canonPath = canonAt >= 0 ? args[canonAt + 1] : undefined;
  const paths = args.filter((a, i) => a !== "--dry-run" && (canonAt < 0 || (i !== canonAt && i !== canonAt + 1)));
  if (!paths.length || (canonAt >= 0 && !canonPath)) {
    console.error("usage: load.ts <dir> [<dir> ...] [--canon <canon_lines.jsonl>] [--dry-run]");
    process.exit(1);
  }
  const canon: Map<string, CanonLine> = canonPath ? parseCanon(readFileSync(canonPath, "utf8")) : new Map();
  const dirs = findPassageFiles(paths);
  if (!dirs.length) throw new Error(`no passage files (source.json + passages.jsonl) under ${paths.join(", ")}`);

  const { supabaseAdmin } = dryRun ? { supabaseAdmin: null } : await import("../shared/db");
  const db = supabaseAdmin ? supabaseAdmin() : null;
  const fail = (what: string, e: { message: string } | null) => {
    if (e) throw new Error(`${what}: ${e.message}`);
  };

  // Kosh lines by (source, ang), fetched once per ang that a quote needs.
  const angCache = new Map<string, KoshLine[]>();
  async function linesOn(source: string, ang: number): Promise<KoshLine[]> {
    const k = `${source}:${ang}`;
    if (!angCache.has(k)) {
      if (!db) {
        angCache.set(k, []);
      } else {
        const { data: src, error: e1 } = await db.from("sources").select("id").eq("code", source).single();
        fail(`source ${source}`, e1);
        const { data, error } = await db.from("lines").select("ref, gurmukhi").eq("source_fk", src!.id).eq("ang", ang);
        fail(`lines ${k}`, error);
        angCache.set(k, (data ?? []) as KoshLine[]);
      }
    }
    return angCache.get(k)!;
  }

  const failures = await loadEach(dirs, async (dir) => {
    const { source, passages, nulsDropped } = readPassageFile(dir);
    // Place every quoted ShabadOS line before building rows.
    const placed = new Map<string, string | null>();
    for (const t of new Set(passages.flatMap((p) => (p.anchors ?? []).flatMap((a) => a.targets ?? [])))) {
      const w = where(t, canon);
      placed.set(t, w ? placeLine(w.key, await linesOn(w.source, w.ang)) : null);
    }
    const rows = buildRows(source, passages, (t) => placed.get(t) ?? null);
    const report = {
      source: source.source_id,
      passages: rows.passages.length,
      anchors: rows.anchors.length,
      onKoshLines: rows.anchors.filter((a) => a.line_ref).length,
      ...(nulsDropped ? { nulsDropped } : {}),
    };
    if (!db) {
      console.log(JSON.stringify(report));
      return;
    }

    fail("kg_sources", (await db.from("kg_sources").upsert(rows.source, { onConflict: "source_id" })).error);
    for (let i = 0; i < rows.passages.length; i += WRITE) {
      fail("kg_passages", (await db.from("kg_passages").upsert(rows.passages.slice(i, i + WRITE), { onConflict: "passage_id" })).error);
    }
    const { data: held, error } = await db.from("kg_passages").select("passage_id").eq("source_id", source.source_id);
    fail("kg_passages read", error);
    const current = new Set(rows.passages.map((p) => p.passage_id));
    const stale = (held ?? []).map((r) => r.passage_id as string).filter((id) => !current.has(id));

    const ids = rows.passages.map((p) => p.passage_id);
    for (let i = 0; i < ids.length; i += WRITE) {
      fail("kg_anchors delete", (await db.from("kg_anchors").delete().in("passage_id", ids.slice(i, i + WRITE))).error);
    }
    for (let i = 0; i < rows.anchors.length; i += WRITE) {
      fail("kg_anchors", (await db.from("kg_anchors").insert(rows.anchors.slice(i, i + WRITE))).error);
    }
    const { data: tagged, error: te } = await db.rpc("kg_tag_mentions", { p_source_id: source.source_id });
    fail("kg_tag_mentions", te);
    console.log(JSON.stringify({ ...report, newMentions: tagged, staleKept: stale.length }));
    if (stale.length) console.log(`  kept, no longer in the file: ${stale.slice(0, 10).join(", ")}${stale.length > 10 ? " …" : ""}`);
  });
  if (failures.length) throw new Error(`${failures.length} of ${dirs.length} passage files failed to load:\n${failures.join("\n")}`);
}

if (process.argv[1]?.endsWith("load.ts")) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
