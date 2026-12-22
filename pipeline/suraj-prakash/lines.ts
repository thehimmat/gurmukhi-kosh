// Suraj Prakash (Kavi Santokh Singh) → corpus lines.
//
// Source: the Rara Sahib typed PDF of Bhai Vir Singh's edition, extracted by extract.py, which types the
// poet's text apart from the commentary. This takes the text only. See README.md for the decisions.
//
// Lines follow the Dasam Bani, Sarbloh and Gur Sobha convention: one tuk per row, ending in " ॥" or in its
// verse number ("… ॥੧੨॥"); a chhand label or speaker is a row of its own ("ਦੋਹਰਾ ॥").

import { composeNukta } from "../nand-lal/ghazals";
import { wordText } from "../gur-sobha/lines";
import STRUCTURE from "./structure.json";

export { wordText };

export type ItemKind =
  | "heading" | "invocation" | "label" | "speaker" | "tuk" | "quote" | "colophon" // on the page as the work
  | "note" // Bhai Vir Singh's commentary
  | "interpolated"; // verses he judges a later hand's

/** One item of an aṇshū, as extract.py writes it (master.jsonl). */
export interface Item {
  k: ItemKind;
  t: string;
  /** PDF page. */
  pg: number;
  /** The verse number, on the tuk that closes a verse. */
  num?: number | null;
}
export interface Anshu {
  sec: string;
  n: number;
  pg: number;
  items: Item[];
}

export interface CorpusLine {
  verse_id: number;
  ang: number;
  line_no: number;
  shabad_id: number;
  gurmukhi: string;
}

/**
 * Shabad ids are SURAJ_SHABAD_BASE + the aṇshū's place in the whole work (1-1281, Nanak Prakash first):
 * ours. Ids in use: SGGS 1-5540, Dasam 7402+, Bhai Gurdas 40001+, Sarbloh 900001-901559, Nand Lal ghazal 61
 * at 910061, Gur Sobha 920001-920483, Bhai Gurdas Singh 930001-930028.
 */
export const SURAJ_SHABAD_BASE = 940000;
export const ANSHU_TOTAL = STRUCTURE.reduce((n, s) => n + s.chapters.length, 0);

const DIGITS = "੦੧੨੩੪੫੬੭੮੯";
const toGurmukhi = (n: number) => String(n).replace(/[0-9]/g, (d) => DIGITS[+d]);

/** The work's own items. Editor's titles, commentary and interpolated verses are left out. */
const TEXT: ReadonlySet<ItemKind> = new Set<ItemKind>(["invocation", "label", "speaker", "tuk", "quote", "colophon"]);

/** "R5", 11 → the shabad id of Rās 5, aṇshū 11. */
export function shabadId(sec: string, n: number): number {
  let before = 0;
  for (const s of STRUCTURE) {
    if (s.key === sec) {
      if (n < 1 || n > s.chapters.length) throw new Error(`${sec} has no aṇshū ${n}`);
      return SURAJ_SHABAD_BASE + before + n;
    }
    before += s.chapters.length;
  }
  throw new Error(`no section ${sec}`);
}

/** One item → its row: dandas and verse number as the other corpora write them. */
export function rowText(item: Item): string {
  const body = composeNukta(item.t).replace(/\s+/g, " ").trim();
  if (item.k === "tuk" && item.num != null) return `${body} ॥${toGurmukhi(item.num)}॥`;
  if (/॥$/.test(body)) return body.replace(/\s*(॥(?:[੦-੯]+॥)*)$/, " $1");
  return `${body.replace(/\s*[।:]$/, "")} ॥`;
}

export function toLines(work: Anshu[]): CorpusLine[] {
  const out: CorpusLine[] = [];
  for (const a of work) {
    const shabad_id = shabadId(a.sec, a.n);
    let last = "";
    for (const item of a.items) {
      if (!TEXT.has(item.k)) continue;
      const gurmukhi = rowText(item);
      // a label the print sets twice (over the verse and again after a note) is one row
      if (item.k === "label" && gurmukhi === last) continue;
      last = gurmukhi;
      const n = out.length + 1;
      out.push({ verse_id: n, ang: item.pg, line_no: n, shabad_id, gurmukhi });
    }
  }
  return out;
}
