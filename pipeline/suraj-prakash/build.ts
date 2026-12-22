/**
 * Build the Suraj Prakash corpus lines (see lines.ts and README.md).
 *
 *   npm run build:suraj-prakash -- <master.jsonl> <out.json>
 *
 * <master.jsonl> is extract.py's output (not committed: README.md, Rights). Writes
 * { "suraj_prakash_rara": Line[] } and prints the counts. Fails if an aṇshū is missing, empty or out of order.
 */

import { readFileSync, writeFileSync } from "node:fs";
import { tokenize } from "../../lib/tokenizer";
import { ANSHU_TOTAL, SURAJ_SHABAD_BASE, shabadId, toLines, wordText, type Anshu } from "./lines";

const [input, out] = process.argv.slice(2);
if (!input || !out) {
  console.error("usage: build.ts <master.jsonl> <out.json>");
  process.exit(1);
}

const work: Anshu[] = readFileSync(input, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
work.forEach((a, i) => {
  if (shabadId(a.sec, a.n) !== SURAJ_SHABAD_BASE + i + 1) throw new Error(`${a.sec} aṇshū ${a.n} is out of order`);
  if (!a.items.some((x) => x.k === "tuk")) throw new Error(`${a.sec} aṇshū ${a.n} has no verse`);
});
if (work.length !== ANSHU_TOTAL) throw new Error(`${work.length} aṇshū, expected ${ANSHU_TOTAL}`);

const lines = toLines(work);
writeFileSync(out, JSON.stringify({ suraj_prakash_rara: lines }));

const tokens = lines.flatMap((l) => tokenize(wordText(l.gurmukhi)));
console.log(
  JSON.stringify({
    lines: lines.length,
    anshu: new Set(lines.map((l) => l.shabad_id)).size,
    verses: work.flatMap((a) => a.items).filter((x) => x.k === "tuk" && x.num != null).length,
    pages: `${lines[0].ang}-${lines.at(-1)!.ang}`,
    tokens: tokens.length,
    distinct: new Set(tokens).size,
  }),
);
