// Two-way check of a typed text against an OCR of the print it was typed from, for stretches
// where no other edition can cast the deciding vote (see triangulate.ts for the three-way case).
//
// With two witnesses a difference alone does not say which side is wrong, so a word is fixed only
// when the typed form shows the damage itself:
//   malformed    the typed word is an impossible spelling and the print's is not;
//   lost-letter  the print has every consonant of the typed word plus more (ਸੀ → ਸ੍ਰੀ).
// Both also need the print's word to be known from elsewhere in the corpus, which stands in for
// the third witness. Everything else is a suggestion for a person to decide.

import { editionFold } from "./collate";
import { alignWords, clean, consonants, fixRa, letterDiff, ocrLoss, split, wellFormed } from "./triangulate";

export type Reason = "malformed" | "lost-letter" | "unknown-word" | "different-letter" | "missing-word";

export interface PrintDiff {
  typed: string;
  print: string;
  kind: "fix" | "suggest";
  reason: Reason;
}

export interface PrintCheck {
  verdict: "agreed" | "differs" | "no-print";
  /** Typed text with the fixes made; suggestions stay as typed. */
  text: string;
  words: PrintDiff[];
}

/**
 * The letters two spellings of one word share: edition conventions folded, vowels dropped, ਵ/ਬ merged.
 * Subscript ra stays a letter. editionFold reads it as a vowel, which would hide ਸੀ for ਸ੍ਰੀ.
 */
const letters = (w: string) =>
  editionFold(fixRa(w).replace(/੍ਰ/g, "ਰ"))
    .replace(/ਵ/g, "ਬ")
    .replace(/[^ਕ-ਹ]/g, "");

/** Are the letters of `a` all in `b`, in order? */
function subsequence(a: string, b: string): boolean {
  let k = 0;
  for (const ch of b) if (ch === a[k]) k++;
  return k === a.length;
}

function judge(typed: string, print: string, known: ReadonlySet<string>): Pick<PrintDiff, "kind" | "reason"> {
  const [t, p] = [letters(typed), letters(print)];
  const damaged: Reason | null = !wellFormed(typed) ? "malformed" : p.length > t.length && subsequence(t, p) ? "lost-letter" : null;
  if (!damaged || p.length <= t.length - 2) return { kind: "suggest", reason: "different-letter" };
  if (!wellFormed(print) || !known.has(print)) return { kind: "suggest", reason: "unknown-word" };
  return { kind: "fix", reason: damaged };
}

export function checkAgainstPrint(typed: string, print: string | null, known: ReadonlySet<string>): PrintCheck {
  if (print === null) return { verdict: "no-print", text: typed, words: [] };
  const t = split(typed);
  const p = split(print);
  const { at, inserted } = alignWords(t, p);
  // Compared as whole half-lines, so that dividing the words differently is not a difference.
  const { touched, inserts } = letterDiff(t, p, letters);
  const words: PrintDiff[] = [];
  const out: string[] = [];

  const missing = (slot: number) => {
    for (const w of inserted[slot]) {
      const c = consonants(w);
      if (!inserts || !c) continue;
      const beside = [t[slot - 1], t[slot]].filter(Boolean);
      // Part of a compound the typed text has whole.
      if (beside.some((b) => consonants(b).length > c.length && consonants(b).includes(c))) continue;
      if (!beside.some((b) => touched.has(b))) continue;
      words.push({ typed: "", print: clean(w), kind: "suggest", reason: "missing-word" });
    }
  };

  t.forEach((w, i) => {
    missing(i);
    out.push(w);
    const pw = at[i] === null ? "" : clean(at[i]!);
    if (!pw || !letters(pw) || ocrLoss(w, pw)) return;
    // Same letters: only the spelling differs, unless the typed word cannot be read at all.
    if (wellFormed(w) && (letters(w) === letters(pw) || !touched.has(w))) return;
    const d = { typed: w, print: pw, ...judge(w, pw, known) };
    words.push(d);
    if (d.kind === "fix") out[out.length - 1] = pw;
  });
  missing(t.length);

  return { verdict: words.length ? "differs" : "agreed", text: words.some((d) => d.kind === "fix") ? out.join(" ") : typed, words };
}
