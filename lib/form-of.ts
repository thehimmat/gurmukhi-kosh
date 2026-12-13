// "Form of <headword>" for an inflected form (#172), from the word_forms rows
// Shackle's inflection notes produced (#18).
//
// Pure (no Supabase client) so it unit-tests without a database. Wording is the
// source's own (label_raw) plus the flags the form-link ingest recorded; nothing
// is derived from a form's ending. Both readings of an ambiguous form render
// (show, don't adjudicate): a reading is only dropped when it repeats exactly.

export type FormOfRow = {
  lexeme_id: number;
  label_raw: string | null;
  features: Record<string, unknown> | null;
  lexemes: { lemma_gurmukhi: string | null; root_word_id: number | null } | null;
};

export type FormOfReading = { label: string | null };

export type FormOfGroup = {
  headword: string;
  rootWordId: number | null;
  definitionId: number | null;
  /** Shackle's English gloss of the headword sense, when known. */
  gloss: string | null;
  readings: FormOfReading[];
};

// Shackle, Signs and abbreviations, pp. xxvii-xxx.
export const CONTEXT_PHRASE: Record<string, string> = {
  a: "only as alliterative form",
  d: "only in the Dakhana style",
  r: "only in rhyme",
  s: "only in the Sahaskriti style",
  t: "only in the Torki style",
};

export function readingLabel(row: Pick<FormOfRow, "label_raw" | "features">): string | null {
  const f = row.features ?? {};
  const parts: string[] = [];
  if (row.label_raw) parts.push(row.label_raw);
  if (f.extended === true) parts.push("extended");
  if (Array.isArray(f.context)) {
    for (const c of f.context) if (typeof c === "string" && CONTEXT_PHRASE[c]) parts.push(CONTEXT_PHRASE[c]);
  }
  if (f.unmarked_in_script === true) parts.push("spelling without the nasal mark");
  return parts.length ? parts.join(", ") : null;
}

/** Group a word's own form rows by headword sense; `glosses` maps definition_id to English. */
export function buildFormOf(rows: FormOfRow[], glosses: Map<number, string>): FormOfGroup[] {
  const groups = new Map<string, FormOfGroup>();
  for (const r of rows) {
    const f = r.features ?? {};
    const lemma = r.lexemes?.lemma_gurmukhi;
    if (f.headword === true || !lemma) continue;
    const defId = typeof f.definition_id === "number" ? f.definition_id : null;
    const key = `${r.lexeme_id}|${defId ?? ""}`;
    let g = groups.get(key);
    if (!g) {
      g = {
        headword: lemma,
        rootWordId: r.lexemes?.root_word_id ?? null,
        definitionId: defId,
        gloss: defId !== null ? (glosses.get(defId) ?? null) : null,
        readings: [],
      };
      groups.set(key, g);
    }
    const label = readingLabel(r);
    if (!g.readings.some((x) => x.label === label)) g.readings.push({ label });
  }
  return [...groups.values()];
}
