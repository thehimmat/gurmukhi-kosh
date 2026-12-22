// Aggregation for the predicted-forms trial (#462): per-rule hit rate, systematic gaps and the
// trial set. Pure; pipeline/predicted-forms/trial.ts does the database reads.

import type { Cls } from "./rules";
import { matchKey } from "./spelling";

export type TrialForm = { lexemeId: number; headword: string; cls: Cls; form: string; ruleIds: string[]; attested: boolean };

export function hitRates(forms: TrialForm[]): { ruleId: string; predicted: number; attested: number }[] {
  const by = new Map<string, { predicted: number; attested: number }>();
  for (const f of forms)
    for (const id of f.ruleIds) {
      const r = by.get(id) ?? { predicted: 0, attested: 0 };
      by.set(id, r);
      r.predicted++;
      if (f.attested) r.attested++;
    }
  return [...by].map(([ruleId, v]) => ({ ruleId, ...v })).sort((a, b) => (a.ruleId < b.ruleId ? -1 : 1));
}

/** Corpus words that begin with the stem, occur at least `minFreq` times, and that no rule predicted and
 *  Shackle did not record: candidates for a missing rule or a spelling variant. Most frequent first. */
export function suffixGaps(
  stem: string,
  words: { gurmukhi: string; frequency: number }[],
  predicted: Set<string>,
  recorded: Set<string>,
  minFreq: number,
): { suffix: string; form: string; frequency: number }[] {
  const pk = new Set([...predicted].map(matchKey));
  const rk = new Set([...recorded].map(matchKey));
  return words
    .filter((w) => w.gurmukhi.startsWith(stem) && w.gurmukhi !== stem && w.frequency >= minFreq)
    .filter((w) => !pk.has(matchKey(w.gurmukhi)) && !rk.has(matchKey(w.gurmukhi)))
    .sort((a, b) => b.frequency - a.frequency)
    .map((w) => ({ suffix: w.gurmukhi.slice(stem.length), form: w.gurmukhi, frequency: w.frequency }));
}

/** Per class: the `rare` lowest-frequency lexemes, then `spread` evenly spaced from the rest. */
export function pickTrialSet<T extends { lexemeId: number; cls: Cls; frequency: number }>(items: T[], rare: number, spread: number): T[] {
  const out: T[] = [];
  for (const cls of [...new Set(items.map((i) => i.cls))]) {
    const sorted = items.filter((i) => i.cls === cls).sort((a, b) => a.frequency - b.frequency || a.lexemeId - b.lexemeId);
    const low = sorted.slice(0, rare);
    const rest = sorted.slice(rare);
    const step = rest.length / Math.max(spread, 1);
    const mid = rest.length ? Array.from({ length: Math.min(spread, rest.length) }, (_, i) => rest[Math.floor(i * step)]) : [];
    out.push(...low, ...mid);
  }
  return out;
}
