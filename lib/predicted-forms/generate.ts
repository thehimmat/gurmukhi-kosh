// Generate every paradigm form SLS's rules give a lexeme (#460). Pure: no database. Each
// predicted form carries the rules that produced it, one entry per paradigm cell, so a
// spelling that fills two cells (ਹੋਇ: 3s present and 2s imperative) is listed in both.

import { classifyLexeme, endsInVowel, type LexemeInput } from "./classify";
import { IRREGULAR_PP, RULES, VIAKARAN_PP, type Cell, type Rule, type RuleRef } from "./rules";
import { takesPronounTable } from "./pronouns";
import { matchKey } from "./spelling";

export type PredictedForm = { form: string; variants: string[]; cell: Cell; rules: RuleRef[] };

const INDEPENDENT_OF: Record<string, string> = { "ਾ": "ਆ", "ਿ": "ਇ", "ੀ": "ਈ", "ੁ": "ਉ", "ੂ": "ਊ", "ੇ": "ਏ", "ੈ": "ਐ", "ੋ": "ਓ", "ੌ": "ਔ" };

/** Append an ending to a base. "~X": a matra after a consonant, the independent letter after a vowel. */
function join(base: string, ending: string): string {
  if (!ending.startsWith("~")) return base + ending;
  const v = ending[1];
  return base + (endsInVowel(base) ? INDEPENDENT_OF[v] ?? v : v) + ending.slice(2);
}

function bases(cls: string, stem: string): Record<Rule["base"], string> {
  const vowel = cls === "verb-vowel";
  return { stem, short: stem, long: vowel ? stem + "ਵ" : stem, any: stem, word: "" };
}

const refOf = (r: Rule): RuleRef => ({ id: r.id, title: r.title, cite: r.cite, kind: r.kind, source: r.source, ...(r.note ? { note: r.note } : {}) });

/** The AII inflection of an irregular participle's msd: -ā to -e, -ī, -īā (SLS 190 p.121), by analogy. */
function inflectAII(msd: string): [string, string, string] {
  if (msd.endsWith("ਇਆ") || msd.endsWith("ਿਆ")) {
    const cut = msd.endsWith("ਇਆ") ? msd.slice(0, -2) : msd.slice(0, -2);
    const indep = msd.endsWith("ਇਆ");
    return indep ? [cut + "ਏ", cut + "ਈ", cut + "ਈਆ"] : [cut + "ੇ", cut + "ੀ", cut + "ੀਆ"];
  }
  if (msd.endsWith("ਆ")) { const c = msd.slice(0, -1); return [c + "ਏ", c + "ਈ", c + "ਈਆ"]; }
  const c = msd.slice(0, -1); // final ਾ after a consonant
  return [c + "ੇ", c + "ੀ", c + "ੀਆ"];
}

export function generatePredictions(l: LexemeInput): PredictedForm[] {
  const c = classifyLexeme(l);
  if (!c.cls) return [];
  const h = l.headword.normalize("NFC");
  const b = bases(c.cls, c.stem);
  const out = new Map<string, PredictedForm>();
  const put = (form: string, variants: string[], cell: Cell, rule: RuleRef) => {
    // Pronoun tables print whole words, so two that differ only in a nasal mark both show.
    const key = JSON.stringify(cell) + "|" + (c.cls === "pron" || rule.id.startsWith("PRN-") ? form : matchKey(form));
    const seen = out.get(key);
    if (!seen) { out.set(key, { form, variants: variants.filter((v) => v !== form), cell, rules: [rule] }); return; }
    if (!seen.rules.some((r) => r.id === rule.id)) seen.rules.push(rule);
    for (const v of variants) if (v !== seen.form && !seen.variants.includes(v)) seen.variants.push(v);
  };

  const irregular = c.cls === "verb-consonant" || c.cls === "verb-vowel" ? IRREGULAR_PP[h] : undefined;
  for (const r of RULES) {
    // Pronoun tables go by headword, whatever declension the word otherwise follows.
    if (r.classes.includes("pron") ? l.kind === "verb" || !takesPronounTable(h, l.pronoun) : !r.classes.includes(c.cls)) continue;
    if (r.onlyFor && !r.onlyFor.includes(h)) continue;
    if (r.stemEnds && !c.stem.endsWith(r.stemEnds)) continue;
    if (irregular && r.id.startsWith("V-PP-REG")) continue;
    const base = b[r.base];
    for (const e of r.endings) {
      const [primary, ...alts] = e.split("|");
      const form = join(base, primary);
      const variants = alts.map((a) => join(base, a));
      if (r.nVariant) variants.push(form.replace(/ਣ(?=[ੁਾ]$)/, "ਨ"));
      put(form, variants, r.cell, refOf(r));
    }
  }

  if (irregular) {
    const cite = irregular.cite;
    const ref = (id: string, kind: "standard" | "analogy", title: string, note?: string): RuleRef => ({ id, title, cite, kind, source: "sls", ...(note ? { note } : {}) });
    for (const msd of irregular.forms) {
      put(msd, [], { t: "participle", row: "Past", gender: "m", num: "s" }, ref("V-PP-IRR-MSD", "standard", "Past participle msd, irregular (listed by SLS)"));
      const [mp, fs, fp] = inflectAII(msd);
      const note = "SLS lists the msd only; the other genders follow the AII pattern (190)";
      put(mp, [], { t: "participle", row: "Past", gender: "m", num: "p" }, ref("V-PP-IRR-MPD", "analogy", "Past participle mpd, irregular verb", note));
      put(fs, [], { t: "participle", row: "Past", gender: "f", num: "s" }, ref("V-PP-IRR-FSD", "analogy", "Past participle fsd, irregular verb", note));
      put(fp, [], { t: "participle", row: "Past", gender: "f", num: "p" }, ref("V-PP-IRR-FPD", "analogy", "Past participle fpd, irregular verb", note));
    }
  }
  for (const v of VIAKARAN_PP) {
    if (v.word !== h) continue;
    for (const f of v.forms)
      put(f, [], { t: "participle", row: "Past", gender: v.gender, num: v.num }, {
        id: `V-PP-VK-IRR-${v.gender.toUpperCase()}${v.num.toUpperCase()}D`, title: `Past participle ${v.gender}${v.num}d, ${f} (Viakaran)`,
        cite: { section: "", page: v.page }, kind: "standard", source: "viakaran",
      });
  }
  return [...out.values()];
}
