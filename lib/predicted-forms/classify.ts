// Which paradigm a lexeme follows, from what Shackle already records about it:
// the headword (verbs in the absolutive, nouns in the direct singular, adjectives in
// the masculine direct singular: SLS/Glossary preface p. vi), its part of speech and
// its gender. Nothing is guessed: a word whose class cannot be fixed gets no predictions.

import { isPronounClass, takesPronounTable } from "./pronouns";
import type { Cls } from "./rules";

export type LexemeInput = { headword: string; kind: "verb" | "noun" | "adjective" | "other"; genders: ("m" | "f")[]; pronoun?: boolean };
export type Classified = { cls: Cls; stem: string; reason?: undefined } | { cls: null; stem?: undefined; reason: string };

const MATRAS = "ਾਿੀੁੂੇੈੋੌ";
const INDEPENDENT = "ਆਇਈਉਊਏਐਓਔ";
export const endsInVowel = (s: string) => s.length > 0 && (MATRAS.includes(s[s.length - 1]) || INDEPENDENT.includes(s[s.length - 1]));

/** Pronominal adjectives with a paradigm of their own (SLS 163). */
const PRONOMINAL = new Set(["ਸਭੁ"]);

const none = (reason: string): Classified => ({ cls: null, reason });

/** Feminine declensions IV-VIII (SLS 142 pp.90-91) go by the headword's ending. */
function classifyFeminine(h: string): Classified {
  const last = h[h.length - 1];
  if (last === "ਿ") return { cls: "noun-f5", stem: h.slice(0, -1) };
  if (last === "ੁ") return { cls: "noun-f6", stem: h.slice(0, -1) };
  if (last === "ੀ") return { cls: "noun-f7", stem: h.slice(0, -1) };
  if (last === "ਾ") return none("declension VIII (abstract nouns in -ā) is indeclinable (SLS 142 p.91)");
  if (endsInVowel(h) || "ਂੰਁੱ".includes(last)) return none("feminine noun whose ending matches no printed declension");
  return { cls: "noun-f4", stem: h };
}

export function classifyLexeme(l: LexemeInput): Classified {
  const h = l.headword.normalize("NFC");
  const last = h[h.length - 1];
  if (PRONOMINAL.has(h) && l.kind !== "verb") return { cls: "pron-sabh", stem: h.slice(0, -1) };

  if (l.kind !== "verb" && isPronounClass(h) && takesPronounTable(h, l.pronoun)) return { cls: "pron", stem: h };

  if (l.kind === "verb") {
    if (last === "ਿ") return { cls: "verb-consonant", stem: h.slice(0, -1) };
    if (last === "ਇ" && endsInVowel(h.slice(0, -1))) return { cls: "verb-vowel", stem: h.slice(0, -1) };
    if (h === "ਲੈ" || h === "ਪੈ") return { cls: "verb-ai", stem: h.slice(0, -1) };
    if (last === "ੈ") return none("stem in -ai: SLS 151 describes only ਲੈ and ਪੈ");
    if ("ਾੀੇੋ".includes(last)) return { cls: "verb-vowel", stem: h };
    return none("headword is not an absolutive in -i or a bare long vowel");
  }
  if (l.kind === "noun") {
    if (l.genders.length !== 1) return none("gender not stated by the source");
    if (l.genders[0] === "f") return classifyFeminine(h);
    if (h.endsWith("ਾਉ") && h.length > 2) return { cls: "noun-m1-au", stem: h.slice(0, -1) };
    if (last === "ੁ") return { cls: "noun-m1", stem: h.slice(0, -1) };
    if (last === "ਾ") return { cls: "noun-m2", stem: h.slice(0, -1) };
    if (last === "ੀ") return { cls: "noun-m3", stem: h.slice(0, -1) };
    return none("masculine noun not in -u, -ā, -ī or -āu (ਜੀਉ type: SLS prints no paradigm)");
  }
  if (l.kind === "adjective") {
    if (last === "ੁ") return { cls: "adj-ai", stem: h.slice(0, -1) };
    if (last === "ਾ") return { cls: "adj-aii", stem: h.slice(0, -1) };
    if (last === "ੀ") return { cls: "adj-aiii", stem: h.slice(0, -1) };
    return none("adjective not in -u, -ā or -ī (SLS 150 describes AIII as 'mostly' in -ī)");
  }
  return none("part of speech not covered");
}
