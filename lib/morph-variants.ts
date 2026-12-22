// Related forms of a word, from word_forms memberships a source asserts.
//
// Pure (no Supabase client) so it unit-tests without a database. The label is
// the source's own wording (word_forms.label_raw, e.g. Shackle's "pres. 3s.");
// nothing is derived from a form's ending (#56), and a membership with no
// source_code is ignored (the retired stem grouping, archived by migration 037).

export type SiblingFormRow = {
  lexeme_id?: number;
  source_code: string | null;
  label_raw: string | null;
  /** word_forms.features; `headword: true` marks the source's own stem row. */
  features?: Record<string, unknown> | null;
  words: { gurmukhi: string; frequency?: number | null } | null;
};

export type MorphVariant = {
  gurmukhi: string;
  label: string | null;
  sourceCode: string;
  /** The source lists this form as the headword (stem), which carries no inflection label. */
  isHeadword: boolean;
};

export function toMorphVariants(rows: SiblingFormRow[], word: string): MorphVariant[] {
  const byForm = new Map<string, MorphVariant>();
  for (const r of rows) {
    const g = r.words?.gurmukhi;
    if (!g || g === word || !r.source_code) continue;
    const isHeadword = r.features?.headword === true;
    const seen = byForm.get(g);
    if (seen) {
      if (isHeadword) seen.isHeadword = true;
      continue;
    }
    byForm.set(g, { gurmukhi: g, label: r.label_raw, sourceCode: r.source_code, isHeadword });
  }
  return [...byForm.values()];
}
