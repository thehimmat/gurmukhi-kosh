// Corpus attestation of predicted spellings. By spelling, never by function: ਹੋਇ is the
// absolutive, the 3s present and a 2s imperative at once, so a count says only that the
// spelling occurs, never that a given line uses a given cell. Unattested does not mean wrong:
// the corpus is finite.

import { matchKey } from "./spelling";

export type Attestation = {
  total: number;
  /** Occurrences per corpus, keyed by lines.source_fk. */
  bySource: Record<number, number>;
  /** The corpus spellings that matched. */
  spellings: string[];
};

/** Corpus labels by lines.source_fk (the four corpora the forms are checked against). */
export const SOURCE_LABELS: Record<number, string> = { 1: "SGGS", 2: "Bhai Gurdas", 3: "Dasam", 4: "Sarbloh" };
export const ATTESTATION_SOURCES = Object.keys(SOURCE_LABELS).map(Number);

type WordRow = { id: number; gurmukhi: string };
type StatRow = { word_id: number; source_fk: number; frequency: number };

export function attestForms(forms: { form: string; variants: string[] }[], words: WordRow[], stats: StatRow[]): Map<string, Attestation> {
  const byKey = new Map<string, WordRow[]>();
  for (const w of words) {
    const k = matchKey(w.gurmukhi);
    const list = byKey.get(k) ?? [];
    byKey.set(k, list);
    list.push(w);
  }
  const statsOf = new Map<number, StatRow[]>();
  for (const s of stats) {
    if (!ATTESTATION_SOURCES.includes(s.source_fk)) continue;
    const list = statsOf.get(s.word_id) ?? [];
    statsOf.set(s.word_id, list);
    list.push(s);
  }
  const out = new Map<string, Attestation>();
  for (const f of forms) {
    const keys = new Set([f.form, ...f.variants].map(matchKey));
    const matched = new Map<number, WordRow>();
    for (const k of keys) for (const w of byKey.get(k) ?? []) matched.set(w.id, w);
    const a: Attestation = { total: 0, bySource: {}, spellings: [] };
    for (const w of matched.values()) {
      let any = false;
      for (const s of statsOf.get(w.id) ?? []) {
        a.bySource[s.source_fk] = (a.bySource[s.source_fk] ?? 0) + s.frequency;
        a.total += s.frequency;
        any = true;
      }
      if (any) a.spellings.push(w.gurmukhi);
    }
    out.set(f.form, a);
  }
  return out;
}
