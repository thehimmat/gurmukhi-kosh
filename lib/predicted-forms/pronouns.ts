// Pronoun paradigms (#468). Pronouns are irregular, so each cell lists whole words, read from the
// page images at high zoom. A cell whose letter, vowel sign or nasal mark was not certain is left out
// (listed in docs/predicted-forms-unencoded.md). SLS and Viakaran tables are kept apart.

import type { CaseRow, Gender, Num, RuleKind, Source } from "./rules";

export type PronounCell = { row: CaseRow; num: Num; gender: Gender | null; forms: string; kind?: RuleKind };
export type PronounTable = {
  /** Rule id family: PRN-<family>-… */
  family: string;
  /** Headwords (as the Glossary spells them) that take the table. */
  heads: string[];
  source: Source;
  page: number;
  section: string;
  title: string;
  cells: PronounCell[];
  note?: string;
};

const ROWS = { d: "Direct", o: "Oblique", l: "Locative", a: "Ablative" } as const;
/** "sd.m" style keys: number, row, and gender only where the table states one. */
const cells = (t: Record<string, string>, kind?: RuleKind): PronounCell[] =>
  Object.entries(t).map(([k, forms]) => ({
    num: k[0] as Num,
    row: ROWS[k[1] as keyof typeof ROWS],
    gender: (k[2] as Gender | undefined) ?? null,
    forms,
    ...(kind ? { kind } : {}),
  }));
const emph = (t: Record<string, string>) => cells(t, "emphatic");

const sls = (family: string, heads: string[], section: string, page: number, title: string, c: PronounCell[], note?: string): PronounTable => ({
  family, heads, source: "sls", section, page, title, cells: c, ...(note ? { note } : {}),
});
const vk = (family: string, heads: string[], page: number, title: string, c: PronounCell[], note?: string): PronounTable => ({
  family, heads, source: "viakaran", section: "", page, title, cells: c, ...(note ? { note } : {}),
});

const AG = "SLS tables the -n- form as the agent form of the singular locative";
const KARAKA = "Viakaran tables are by karaka; the cell is the matching direct, oblique, locative or ablative";

export const PRONOUN_TABLES: readonly PronounTable[] = [
  // ---- SLS 160 pp.101-102: personal pronouns (no locative) and ਆਪੁ
  sls("HAU", ["ਹਉ"], "160", 101, "First person pronoun", cells({ sd: "ਹਉ", so: "ਮੈ ਮੁਝੁ ਮੁਝੈ", pd: "ਹਮ", po: "ਹਮ" })),
  sls("HAM", ["ਹਮ"], "160", 101, "First person plural pronoun", cells({ pd: "ਹਮ", po: "ਹਮ" })),
  sls("TUN", ["ਤੂੰ"], "160", 101, "Second person pronoun", cells({ sd: "ਤੂਹੈ ਤੁਹੀ", so: "ਤੁਧੁ ਤੁਝੁ ਤੁਧੈ ਤੁਝੈ", pd: "ਤੁਮ", po: "ਤੁਮ" })),
  sls("TUM", ["ਤੁਮ"], "160", 101, "Second person plural pronoun", cells({ pd: "ਤੁਮ", po: "ਤੁਮ" })),
  sls("AAP", ["ਆਪੁ"], "160", 102, "Reflexive ਆਪੁ", cells({ sd: "ਆਪੁ", so: "ਆਪ", sl: "ਆਪਿ ਆਪੇ", sa: "ਆਪਹੁ" })),

  // ---- SLS 161 pp.102-103: demonstratives and relative
  sls("IHU", ["ਇਹੁ"], "161", 102, "Demonstrative ਇਹੁ", cells({ sdm: "ਇਹੁ", sdf: "ਇਹ", so: "ਇਸੁ ਇਸ", sl: "ਇਤੁ ਇਨਿ", pd: "ਇਹਿ", po: "ਇਨ ਇਨਾ", pl: "ਇਨੀ" }), AG),
  sls("EHU", ["ਏਹੁ"], "161", 102, "Demonstrative ਏਹੁ", [
    ...cells({ sdm: "ਏਹੁ", sdf: "ਏਹ", so: "ਏਸੁ ਏਸ", sl: "ਏਤੁ ਐਤੁ ਏਨਿ", sa: "ਏਦੂ", pd: "ਏਹਿ ਏ", po: "ਏਨਾ", pl: "ਏਨੀ" }),
    ...emph({ sdm: "ਏਹੋ", sdf: "ਏਹਾ" }),
  ], AG),
  sls("UHU", ["ਉਹੁ"], "161", 102, "Demonstrative ਉਹੁ", cells({ sdm: "ਉਹੁ", sdf: "ਉਹ", so: "ਉਸੁ ਉਸ", sl: "ਉਤੁ ਉਨਿ", pd: "ਉਹਿ", po: "ਉਨ ਉਨਾ", pl: "ਉਨੀ" }), AG),
  sls("OHU", ["ਓਹੁ"], "161", 102, "Demonstrative ਓਹੁ", [
    ...cells({ sdm: "ਓਹੁ", sdf: "ਓਹ", so: "ਓਸੁ ਓਸ", sl: "ਓਤੁ ਓਨਿ", sa: "ਓਦੂ", pd: "ਓਹਿ ਓਇ", po: "ਓਨਾ", pl: "ਓਨੀ" }),
    ...emph({ sdm: "ਓਹੋ", sdf: "ਓਹਾ" }),
  ], AG),
  sls("SO", ["ਸੋ"], "161", 103, "Demonstrative ਸੋ", [
    ...cells({ sdm: "ਸੋ ਸੁ ਸਿ", sdf: "ਸਾ", so: "ਤਿਸੁ ਤਿਸ ਤਾ ਤੈ", sl: "ਤਿਤੁ ਤਿਨਿ", sa: "ਤਿਦੂ", pd: "ਸੇ ਸਿ ਤੇ", po: "ਤਿਨ ਤਿਨਾ", pl: "ਤਿਨੀ" }),
    ...emph({ sdm: "ਸੋਈ ਸੋਇ", sdf: "ਸਾਈ ਸਾਇ", so: "ਤਿਸੈ ਤਿਸਹੀ", pd: "ਸੇਈ ਸੇਇ" }),
  ], AG),
  sls("JO", ["ਜੋ"], "161", 103, "Relative ਜੋ", cells({ sd: "ਜੋ ਜੁ ਜਿ", so: "ਜਿਸੁ ਜਿਸ ਜਾ ਜੈ", sl: "ਜਿਤੁ ਜਿਨਿ", pd: "ਜੋ ਜੁ ਜਿ", po: "ਜਿਨ ਜਿਨਾ", pl: "ਜਿਨੀ" }), AG),

  // ---- SLS 162-163 pp.103-105: interrogative, indefinite, ਇਕੁ, ਹੋਰੁ
  sls("KAUN", ["ਕਉਣੁ", "ਕਵਣੁ"], "162", 104, "Interrogative ਕਉਣੁ", cells({ sdm: "ਕਉਣੁ ਕਵਣੁ ਕਵਨੁ", sdf: "ਕਉਣ ਕਵਣ ਕਵਨ", so: "ਕਿਸੁ ਕਿਸ ਕਾ ਕੈ", sl: "ਕਿਤੁ ਕਿਨਿ", pd: "ਕਉਣਿ ਕਉਣ", po: "ਕਿਨ ਕਿਨਾ", pl: "ਕਿਨੀ" }), AG),
  sls("KO", ["ਕੋ"], "162", 104, "Indefinite ਕੋ", cells({ sdm: "ਕੋ ਕੋਈ ਕੋਇ", sdf: "ਕਾ ਕਾਈ ਕਾਇ", so: "ਕਿਸੈ ਕਿਸੀ ਕਿਸਹੀ", sl: "ਕਿਤੈ ਕਿਨੈ ਕਿਨਹੀ", pd: "ਕੇ ਕੇਈ ਕੇਇ" }), "SLS: other plural forms are not used"),
  sls("IKU", ["ਇਕੁ"], "163", 104, "ਇਕੁ", [
    ...cells({ sdm: "ਇਕੁ", sdf: "ਇਕ", so: "ਇਕ ਇਕਸੁ", sl: "ਇਕਿ ਇਕਤੁ", sa: "ਇਕਦੂ", pd: "ਇਕਿ ਇਕ", po: "ਇਕਨਾ", pl: "ਇਕਨੀ" }),
    ...emph({ sdm: "ਇਕੋ", sdf: "ਇਕਾ" }),
  ]),
  sls("EKU", ["ਏਕੁ"], "163", 104, "ਏਕੁ", [
    ...cells({ sdm: "ਏਕੁ", sdf: "ਏਕ", so: "ਏਕ ਏਕਸੁ", sl: "ਏਕਿ ਏਕਤੁ", pd: "ਏਕਿ ਏਕ" }),
    ...emph({ sdm: "ਏਕੋ", sdf: "ਏਕਾ" }),
  ]),
  sls("HOR", ["ਹੋਰੁ"], "163", 105, "ਹੋਰੁ: plural direct in -i", cells({ pd: "ਹੋਰਿ" })),
  sls("AVAR", ["ਅਵਰੁ"], "163", 105, "ਅਵਰੁ: plural direct in -i", cells({ pd: "ਅਵਰਿ" })),

  // ---- Viakaran. Possessive adjectives in the sambandh rows (ਮੇਰਾ, ਤੇਰੋ, ਅਪੁਨਾ …) are not case forms of the pronoun.
  vk("HAU", ["ਹਉ"], 181, "First person pronoun", cells({ sd: "ਹਉ ਮੈ ਮੋਹਿ ਮੂ ਮੂੰ", so: "ਮੈ ਮੋਹਿ ਮੂ ਮੁਹਿ ਮੁਝੈ ਮੁਝਹਿ ਮਾਝੈ ਮੰਞੁ ਮਾ", sa: "ਮੰਝਹੁ", sl: "ਮੰਝੁ ਮੁਝੁ ਮੁਝੈ", pd: "ਹਮ ਹਮਹੁ ਅਸੀ ਹਮਹਿ", po: "ਹਮ ਹਮਹੁ ਅਸਾ" }), KARAKA),
  vk("HAM", ["ਹਮ"], 181, "First person plural pronoun", cells({ pd: "ਹਮ ਹਮਹੁ ਅਸੀ ਹਮਹਿ", po: "ਹਮ ਹਮਹੁ ਅਸਾ" }), KARAKA),
  vk("TUN", ["ਤੂੰ"], 187, "Second person pronoun", cells({ sd: "ਤੂੰ ਤਉ ਤੈ ਤੁਧੁ ਤੋਹਿ ਤੋਹੀ ਤੁਹਿ ਤੁਧ ਤੁਝ ਤੁਝਹਿ", so: "ਤੁਧੁ ਤੁਝੁ ਤੁਝਹਿ ਥੈਂ ਥੇ ਤੈ ਤਉ ਤੁਅ ਤੋਹਿ ਤੂ", sa: "ਤੁਧਹੁ", sl: "ਤੁਝਹਿ", pd: "ਤੁਮ", po: "ਤੁਸਾ" }), KARAKA),
  vk("TUM", ["ਤੁਮ"], 187, "Second person plural pronoun", cells({ pd: "ਤੁਮ", po: "ਤੁਸਾ" }), KARAKA),
  vk("JO", ["ਜੋ"], 191, "Relative pronoun", cells({ sd: "ਜਿਨਿ ਜਿਨਹਿ ਜੋ ਜਿਹ ਜਿਸੁ ਜਿਸਹਿ ਜਾਸੁ", so: "ਜੈ ਜਿਸੁ ਜਿਸਹਿ ਜਾਸੁ ਜਾ", sl: "ਜਿਹ ਜਿਤੁ", pd: "ਜਿਨ ਜਿਨੀ ਜੋ ਜਾਹਿ", po: "ਜਿਨ ਜਿਨਾ" }), KARAKA),
  vk("OHU", ["ਓਹੁ"], 200, "Demonstrative pronoun, far", cells({ sd: "ਓਹੁ ਉਨਿ", sl: "ਵਾਹੂ", pd: "ਓਇ ਓਹਿ ਉਨ ਉਇ", po: "ਉਨ" }), KARAKA),
  vk("UHU", ["ਉਹੁ"], 200, "Demonstrative pronoun, far", cells({ sd: "ਓਹੁ ਉਨਿ", sl: "ਵਾਹੂ", pd: "ਓਇ ਓਹਿ ਉਨ ਉਇ", po: "ਉਨ" }), KARAKA),
  vk("IHU", ["ਇਹੁ"], 200, "Demonstrative pronoun, near", cells({ sd: "ਇਹੁ ਇਨਿ", pd: "ਏਹਿ ਇਨ" }), KARAKA),
  vk("EHU", ["ਏਹੁ"], 200, "Demonstrative pronoun, near", cells({ sd: "ਇਹੁ ਇਨਿ", pd: "ਏਹਿ ਇਨ" }), KARAKA),
  vk("KO", ["ਕੋ"], 203, "Indefinite pronoun", cells({ sd: "ਕੋਈ ਕੋ ਕੋਊ ਕਿਨੈ ਕਿਨਹਿ ਕਿਨਹੂ ਕਛੁ ਕਿਹੁ ਕਿਸਹਿ", sl: "ਕਾਹੂ ਕਿਨੈ", so: "ਕਿਸੈ ਕਹੀ", pd: "ਕੋਈ ਕੇ ਕਿਤੀ ਕਿਨਹੀ" }), KARAKA),
  vk("AVAR", ["ਅਵਰੁ"], 203, "ਅਵਰ", cells({ sd: "ਅਵਰ ਅਵਰਹਿ", so: "ਅਵਰ", pd: "ਅਵਰਾ" }), KARAKA),
  vk("HOR", ["ਹੋਰੁ"], 203, "ਹੋਰ", cells({ sd: "ਹੋਰੁ", sa: "ਹੋਰਨਿ", pd: "ਹੋਰਿ" }), KARAKA),
  vk("AAP", ["ਆਪੁ"], 209, "Reflexive pronoun", cells({ sd: "ਆਪਿ ਆਪੇ ਆਪਹਿ ਆਪੁ ਆਪਾ", so: "ਆਪੈ ਆਪਸ", sa: "ਆਪਹੁ ਆਪਸ ਆਪੌ", sl: "ਆਪੈ ਆਪਹਿ" }), KARAKA),
];

/** Headwords that take the pronoun class outright. ਆਪੁ, ਹੋਰੁ and ਅਵਰੁ keep their declension and add a table. */
const KEEP_DECLENSION = new Set(["ਆਪੁ", "ਹੋਰੁ", "ਅਵਰੁ"]);
/** Listed by SLS 163 among the pronouns but recorded by the Glossary as numerals. */
const NOT_TAGGED_PRONOUN = new Set(["ਇਕੁ", "ਏਕੁ", "ਆਪੁ", "ਹੋਰੁ", "ਅਵਰੁ"]);
export const PRONOUN_HEADS = new Set(PRONOUN_TABLES.flatMap((t) => t.heads));
export const isPronounClass = (h: string) => PRONOUN_HEADS.has(h) && !KEEP_DECLENSION.has(h);
/** pronoun: whether the source records the word as a pronoun (unknown counts as yes). */
export const takesPronounTable = (h: string, pronoun: boolean | undefined) =>
  PRONOUN_HEADS.has(h) && (pronoun !== false || NOT_TAGGED_PRONOUN.has(h));
