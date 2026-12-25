/**
 * Placing a ShabadOS line id on a Kosh line. The passage files name quoted lines by ShabadOS id
 * (shabados:<id>); the Kosh names lines by its own permanent ref (094). A ShabadOS line carries its
 * source and page (canon_lines.jsonl, scan-text-layer/scripts/build_canon.py); the Kosh line with
 * the same source, the same ang and the same text, ignoring spacing, vishraams and numerals, is it.
 * Nothing is guessed: no match, or more than one, places nothing.
 */

export type CanonLine = { id: string; gur: string; src: string; page: number | null };
export type KoshLine = { ref: string; gurmukhi: string };

// ShabadOS source codes → Kosh source codes, for the corpora both hold.
export const SOURCES: Record<string, string> = {
  SSA2: "sggs_banidb_v2",
  DGDG: "dasam_banidb_v2",
  VGRG: "bhai_gurdas_banidb_v2",
};

export function lineKey(text: string): string {
  return text
    .normalize("NFC")
    // The half-ha is typed as \u0a51 or as virama + ha, before or after a vowel sign; drop it so every
    // spelling compares equal.
    .replaceAll("\u0a4d\u0a39", "")
    .replaceAll("\u0a51", "")
    .replace(/[\s;,.।॥੦-੯0-9[\]?…\-‌‍]/g, "");
}

export function parseCanon(jsonl: string): Map<string, CanonLine> {
  const out = new Map<string, CanonLine>();
  for (const line of jsonl.split("\n")) {
    if (!line.trim()) continue;
    const r = JSON.parse(line) as CanonLine;
    out.set(r.id, r);
  }
  return out;
}

/** The Kosh source and ang to look on for a shabados:<id>, or null when there is nowhere to look. */
export function where(externalId: string, canon: Map<string, CanonLine>) {
  const m = /^shabados:(.+)$/.exec(externalId);
  const line = m ? canon.get(m[1]) : undefined;
  const source = line ? SOURCES[line.src] : undefined;
  // ShabadOS gives some corpora (Bhai Gurdas's Vaaran) no page: nothing to look on.
  if (!line || !source || !Number.isInteger(line.page)) return null;
  return { source, ang: line.page as number, key: lineKey(line.gur) };
}

const MIN_INSIDE = 12; // a shorter line is too likely to occur inside an unrelated one

/**
 * The ref of the one Kosh line on that ang with the same text, or null. Some Kosh lines hold two
 * ShabadOS lines (a whole tuk pair); failing an exact match, the one line that contains the text
 * is it.
 */
export function placeLine(key: string, onAng: KoshLine[]): string | null {
  const keyed = onAng.map((l) => ({ ref: l.ref, key: lineKey(l.gurmukhi) }));
  const exact = keyed.filter((l) => l.key === key);
  if (exact.length) return exact.length === 1 ? exact[0].ref : null;
  if (key.length < MIN_INSIDE) return null;
  const inside = keyed.filter((l) => l.key.includes(key));
  return inside.length === 1 ? inside[0].ref : null;
}
