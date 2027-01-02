// Two-way check of a typed text against an OCR of the print it was typed from, for stretches
// where no other edition can cast the deciding vote (see triangulate.ts for the three-way case).
//
// With two witnesses a difference alone does not say which side is wrong, so a word is fixed only
// when the typed form shows the damage itself:
//   malformed    the typed word is an impossible spelling and the print's is not;
//   lost-letter  the print has every consonant of the typed word plus more (ਸੀ → ਸ੍ਰੀ).
// Both also need the print's word to be known from elsewhere in the corpus, which stands in for
// the third witness. Everything else is a suggestion for a person to decide.
//
// Where another edition does have the line, it votes: the print's word in it confirms a change,
// the typed word in it holds one back.
//
// OCR faults both scans share, so no vote can settle them:
//   subscript va comes out as subscript ra or ha (ਦ੍ਵਾਰ → ਦ੍ਰਾਰ), so such a word is only suggested;
//   a final sihari is dropped, so the typed one is kept where that makes a known word.
// Not reported at all, as noise: a known typed word against a print word known nowhere, and extra
// print words that are unknown or a single letter (mostly the page's ornamental border).

import { editionFold } from "./collate";
import { alignWords, clean, consonants, fixRa, letterDiff, ocrLoss, split, wellFormed } from "./triangulate";

export type Reason = "malformed" | "lost-letter" | "unknown-word" | "different-letter" | "missing-word" | "confirmed" | "contested" | "unclear-subscript" | "joined-words";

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
    .replace(/[^ਕ-ਹੜ]/g, "");

/** As `letters`, but keeping what those drop and a lost letter would not change: carriers, ya, long vowels. */
const strictLetters = (w: string) =>
  fixRa(w)
    .normalize("NFD")
    .replace(/ਵ/g, "ਬ")
    .replace(/[ਇਈਏ]/g, "ਯ")
    .replace(/[ਊਓ]/g, "ਉ")
    .replace(/[ਆਐਔ]/g, "ਅ")
    .replace(/ੈ/g, "ੇ")
    .replace(/ੌ/g, "ੋ")
    .replace(/[^ਅਉਕ-ਹੜਾੇੋ]/g, "");

/** Could the print's word have a subscript the OCR misread (va as ra) or dropped (ਪਾਤ੍ਰ → ਪਾਤ, ਹ੍ਵੈ → ਹੈ)? */
function unclearSubscript(typed: string, print: string, known: ReadonlySet<string>): boolean {
  const ras = (w: string) => (w.match(/ਰ/g) ?? []).length;
  if (ras(print) > ras(fixRa(typed)))
    for (const m of print.matchAll(/(?<=[ਕ-ਹ])ਰ/g)) {
      const [head, tail] = [print.slice(0, m.index), print.slice(m.index + 1)];
      if (known.has(`${head}੍ਰ${tail}`) || known.has(`${head}੍ਵ${tail}`)) return true;
    }
  if (!print.includes("੍")) {
    for (const m of print.matchAll(/[ਕ-ਹ]/g)) {
      const [head, tail] = [print.slice(0, m.index + 1), print.slice(m.index + 1)];
      if (known.has(`${head}੍ਰ${tail}`) || known.has(`${head}੍ਵ${tail}`)) return true;
    }
    return false;
  }
  const subs = (w: string) => (w.match(/੍[ਰਹ]/g) ?? []).length;
  return subs(print) > subs(fixRa(typed)) && [...print.matchAll(/੍[ਰਹ]/g)].some((m) => known.has(`${print.slice(0, m.index)}੍ਵ${print.slice(m.index + 2)}`));
}

/** Are the letters of `a` all in `b`, in order? */
function subsequence(a: string, b: string): boolean {
  let k = 0;
  for (const ch of b) if (ch === a[k]) k++;
  return k === a.length;
}

function judge(typed: string, print: string, known: ReadonlySet<string>): Judgement {
  const [t, p] = [letters(typed), letters(print)];
  const damaged: Reason | null = !wellFormed(typed) ? "malformed" : p.length > t.length && subsequence(t, p) && subsequence(strictLetters(typed), strictLetters(print)) ? "lost-letter" : null;
  if (!damaged || p.length <= t.length - 2) return { kind: "suggest", reason: "different-letter" };
  if (!wellFormed(print) || !known.has(print)) return { kind: "suggest", reason: "unknown-word" };
  if (unclearSubscript(typed, print, known)) return { kind: "suggest", reason: "unclear-subscript" };
  return { kind: "fix", reason: damaged };
}

type Judgement = Pick<PrintDiff, "kind" | "reason">;

/** Are the two words one letter apart at most: one swapped, added or lost? */
function near(a: string, b: string): boolean {
  if (a.length === b.length) return a.length > 1 && [...a].filter((ch, i) => ch !== b[i]).length <= 1;
  return Math.abs(a.length - b.length) === 1 && (a.length < b.length ? subsequence(a, b) : subsequence(b, a));
}

/** Let another edition's words decide between the typed word and the print's. */
function vote(typed: string, print: string, own: Judgement, known: ReadonlySet<string>, edition: ReadonlySet<string>): Judgement {
  const [hasTyped, hasPrint] = [edition.has(clean(typed)), edition.has(print)];
  if (hasTyped === hasPrint) return own;
  if (hasTyped) return own.kind === "fix" ? { kind: "suggest", reason: "contested" } : own;
  if (own.kind === "fix" || !wellFormed(print) || letters(print).length < letters(typed).length) return own;
  // Two scans can misread a letter alike (ਸਾਛੀ as ਸਾਡੀ), so they do not outvote a typed word that is known.
  if (known.has(clean(typed)) || !near(letters(typed), letters(print))) return own;
  if (unclearSubscript(typed, print, known)) return { kind: "suggest", reason: "unclear-subscript" };
  // Both scans misread a subscript va alike, so there the word must be known as well.
  const subscript = /੍[ਰਹ]/.test(print) && !/੍[ਰਹ]/.test(fixRa(typed));
  if (subscript && !known.has(print)) return own;
  return { kind: "fix", reason: "confirmed" };
}

export function checkAgainstPrint(typed: string, print: string | null, known: ReadonlySet<string>, other: string | null = null): PrintCheck {
  if (print === null) return { verdict: "no-print", text: typed, words: [] };
  const t = split(typed);
  const p = split(print);
  const { at, inserted } = alignWords(t, p);
  // Compared as whole half-lines, so that dividing the words differently is not a difference.
  const { touched, inserts } = letterDiff(t, p, letters);
  const edition = new Set(split(other ?? "").map(clean));
  const words: PrintDiff[] = [];
  const out: string[] = [];

  const missing = (slot: number) => {
    for (const w of inserted[slot]) {
      const c = consonants(w);
      if (!inserts || c.length < 2 || !known.has(clean(w))) continue;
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
    let pw = at[i] === null ? "" : clean(at[i]!);
    if (w.endsWith("ਿ") && pw.at(-1) === clean(w).at(-2) && known.has(`${pw}ਿ`)) pw += "ਿ";
    if (!pw || !letters(pw) || ocrLoss(w, pw)) return;
    // Same letters: only the spelling differs, unless the typed word cannot be read at all.
    if (wellFormed(w) && (letters(w) === letters(pw) || !touched.has(w))) return;
    const judged = judge(w, pw, known);
    if (judged.reason === "different-letter" && known.has(clean(w)) && !known.has(pw) && !edition.has(pw)) return;
    const d: PrintDiff = { typed: w, print: pw, ...vote(w, pw, judged, known, edition) };
    // The print writes this word and an unmatched neighbour as one; swapping it in would repeat the neighbour.
    const unmatched = (j: number) => (t[j] && letters(at[j] ?? "") !== letters(t[j]) ? letters(t[j]) : "");
    const [before, after] = [unmatched(i - 1), unmatched(i + 1)];
    if ((before && letters(pw) === before + letters(w)) || (after && letters(pw) === letters(w) + after)) return;
    if ((before && letters(pw).startsWith(before)) || (after && letters(pw).endsWith(after))) Object.assign(d, { kind: "suggest", reason: "joined-words" });
    words.push(d);
    if (d.kind === "fix") out[out.length - 1] = pw;
  });
  missing(t.length);

  return { verdict: words.length ? "differs" : "agreed", text: words.some((d) => d.kind === "fix") ? out.join(" ") : typed, words };
}
