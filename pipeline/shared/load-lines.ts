/**
 * Load a built corpus (lines with their own verse ids, e.g. pipeline/gur-sobha/build.ts) into
 * `lines`, `words` and `word_occurrences` through the REST API with the service key: the twin of
 * load-sql.ts linesLoadSql, for when the database is reachable over HTTP but not by raw SQL. Same
 * tokens (lib/tokenizer through `wordText`), same rows, and re-running is a no-op: every write is
 * an upsert that ignores rows already there. The source row and its `shabads` rows must exist
 * first (a migration adds them).
 *
 * A stopped load can be run again: lines already stored are not sent. A write the database cancels
 * for running past statement_timeout is retried after a pause, in smaller batches.
 *
 * Afterwards run refresh_word_frequencies, refresh_word_corpus_stats,
 * refresh_word_corpus_writer_stats and refresh_line_first_letters, as pipeline/sggs/ingest.ts does.
 */

import { tokenize } from "../../lib/tokenizer";
import { fetchAllRows } from "../../lib/fetch-all-rows";
import { chunk } from "../word-sets/aggregate";
import type { LoadLine } from "./load-sql";

type Result<T> = PromiseLike<{ data: T | null; error: { message: string } | null }>;
type Query = {
  select(cols: string): Query;
  eq(col: string, v: unknown): Query;
  in(col: string, vs: unknown[]): Query;
  order(col: string, opts?: { ascending: boolean }): Query;
  range(from: number, to: number): Result<unknown[]>;
  single(): Result<Record<string, unknown>>;
  upsert(rows: object[], opts?: { onConflict?: string; ignoreDuplicates?: boolean }): PromiseLike<{ error: { message: string } | null }>;
};
/** The slice of a Supabase client the loader uses. */
export type LoadDb = { from(table: string): Query };

// Writes of 500 rows keep each request well under PostgREST's body limit; reads by `.in()` go 100
// headwords at a time, since a long list of Unicode words overflows the GET URL (verify/occurrences.ts).
const WRITE = 500;
const IN_LIST = 100;

// After a timeout the batch halves, down to MIN_WRITE; MAX_TIMEOUTS in a row without a write getting
// through means waiting isn't helping. GROW_AFTER clean writes double it again.
const MIN_WRITE = 25;
const MAX_TIMEOUTS = 10;
const GROW_AFTER = 20;
const MAX_WAIT_MS = 30_000;
const isTimeout = (message: string) => /statement timeout/i.test(message);

export type LoadOptions = { log?: (message: string) => void; wait?: (ms: number) => Promise<void> };

async function writeAll(
  db: LoadDb,
  table: string,
  label: string,
  rows: object[],
  onConflict: string,
  { log = console.log, wait = (ms) => new Promise<void>((done) => setTimeout(done, ms)) }: LoadOptions,
): Promise<void> {
  let size = WRITE;
  let timeouts = 0;
  let clean = 0;
  let reported = 0;
  for (let at = 0; at < rows.length; ) {
    const batch = rows.slice(at, at + size);
    const { error } = await db.from(table).upsert(batch, { onConflict, ignoreDuplicates: true });
    if (!error) {
      at += batch.length;
      timeouts = 0;
      clean += 1;
      if (clean % GROW_AFTER === 0) size = Math.min(WRITE, size * 2);
      if (at - reported >= 20_000 || (at === rows.length && at > WRITE)) {
        log(`${table}: ${at}/${rows.length}`);
        reported = at;
      }
      continue;
    }
    timeouts += 1;
    clean = 0;
    if (!isTimeout(error.message) || timeouts >= MAX_TIMEOUTS) {
      throw new Error(`${label} upsert: ${error.message} (${at} of ${rows.length} written)`);
    }
    size = Math.max(MIN_WRITE, Math.floor(size / 2));
    const ms = Math.min(MAX_WAIT_MS, 1000 * 2 ** timeouts);
    log(`${table}: timed out at ${at}/${rows.length}; retrying in ${ms / 1000}s, ${size} rows at a time`);
    await wait(ms);
  }
}

export async function loadLines(
  db: LoadDb,
  sourceCode: string,
  lines: LoadLine[],
  wordText: (line: string) => string = (line) => line,
  options: LoadOptions = {},
): Promise<{ lines: number; words: number; occurrences: number }> {
  const { data: source, error: sourceErr } = await db.from("sources").select("id").eq("code", sourceCode).single();
  if (sourceErr || !source) throw new Error(`source ${sourceCode} is not registered: ${sourceErr?.message ?? "no row"}`);
  const sourceFk = source.id as number;

  const storedLines = () =>
    fetchAllRows<{ id: number; verse_id: number }>("lines", () =>
      db.from("lines").select("id, verse_id").eq("source_fk", sourceFk).order("id", { ascending: true }),
    );
  const stored = new Set((await storedLines()).map((l) => l.verse_id));
  const missing = lines
    .filter((l) => !stored.has(l.verse_id))
    .map((l) => ({
      source_fk: sourceFk, verse_id: l.verse_id, shabad_id: l.shabad_id, ang: l.ang, line_no: l.line_no, gurmukhi: l.gurmukhi,
    }));
  await writeAll(db, "lines", "line", missing, "source_fk,verse_id", options);
  const lineRows = await storedLines();
  const lineId = new Map(lineRows.map((l) => [l.verse_id, l.id]));

  const tokensOf = new Map(lines.map((l) => [l.verse_id, tokenize(wordText(l.gurmukhi))]));
  const distinct = [...new Set([...tokensOf.values()].flat())];
  await writeAll(db, "words", "word", distinct.map((g) => ({ gurmukhi: g, frequency: 0 })), "gurmukhi", options);
  const wordId = new Map<string, number>();
  for (const batch of chunk(distinct, IN_LIST)) {
    const rows = await fetchAllRows<{ id: number; gurmukhi: string }>("words", () =>
      db.from("words").select("id, gurmukhi").in("gurmukhi", batch).order("id", { ascending: true }),
    );
    for (const w of rows) wordId.set(w.gurmukhi, w.id);
  }

  const occurrences = lines.flatMap((l) =>
    tokensOf.get(l.verse_id)!.map((t, position) => {
      const word = wordId.get(t);
      const line = lineId.get(l.verse_id);
      if (word === undefined || line === undefined) throw new Error(`verse ${l.verse_id}: '${t}' did not resolve`);
      return { word_id: word, line_id: line, position };
    }),
  );
  await writeAll(db, "word_occurrences", "occurrence", occurrences, "word_id,line_id,position", options);

  return { lines: lines.length, words: distinct.length, occurrences: occurrences.length };
}
