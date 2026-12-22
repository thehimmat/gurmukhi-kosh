// Shared data-fetching for the word page (app/word/[gurmukhi]/page.tsx) and
// the JSON API (app/api/word/[gurmukhi]/route.ts). Both surfaces present the
// same word entry, so the derivations that must stay identical between them —
// morphological variants and usage partner resolution — live here once.

import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase, type PosMapping } from "./supabase";
import { posMappingsFrom, type PosMap } from "./grammar-view";
import { buildFormOf, type FormOfGroup, type FormOfRow } from "./form-of";
import { toMorphVariants, type MorphVariant, type SiblingFormRow } from "./morph-variants";
import type { HeadGrammar } from "./forms-table";

export type { MorphVariant };

// definitions columns both surfaces render, kept in one place so the page
// and the API cannot drift (#122). The page appends `parsed` (the structured
// Mahan Kosh layer, not yet in the API: #59).
export const DEFINITION_COLUMNS =
  "id, sense_number, definition_text, definition_en, cross_refs, source_url, entry_gurmukhi, notes, provenance, review_status, dict_sources(code, name, language, url)";

// pos_mappings (#29): every surface that builds a grammar view must compare POS
// through the same map, or the word page, /health and the autoflag pass drift.
// The table is tiny (one row per distinct raw label), so no paging is needed.
// It changes only with a migration, so the shared client's read is kept per
// server instance for an hour instead of re-read on every word page (#200).
// A caller passing its own client (the autoflag pass) always reads fresh.
const POS_MAP_TTL_MS = 60 * 60 * 1000;
let posMapCache: { at: number; map: Promise<PosMap> } | null = null;

export async function fetchPosMap(db: SupabaseClient = supabase): Promise<PosMap> {
  if (db !== supabase) return readPosMap(db);
  if (!posMapCache || Date.now() - posMapCache.at > POS_MAP_TTL_MS) {
    const map = readPosMap(db);
    posMapCache = { at: Date.now(), map };
    // A failed read must not be served for the next hour.
    map.catch(() => { if (posMapCache?.map === map) posMapCache = null; });
  }
  return posMapCache.map;
}

async function readPosMap(db: SupabaseClient): Promise<PosMap> {
  const { data, error } = await db.from("pos_mappings").select("source_code, pos_raw, pos_norm");
  if (error) throw new Error(`fetchPosMap: ${error.message}`);
  return posMappingsFrom((data ?? []) as PosMapping[]);
}

/**
 * Sibling inflected forms of a word, across every lexeme it belongs to, from
 * source-asserted word_forms memberships only (see lib/morph-variants.ts).
 *
 * A word may hold several word_forms rows (per-source memberships and multiple
 * readings, migration 023 / #30), so this unions the sibling forms of every
 * lexeme the word is a member of, deduped.
 */
export async function fetchMorphVariants(
  wordId: number,
  word: string,
  db: SupabaseClient = supabase,
): Promise<MorphVariant[]> {
  return toMorphVariants(await fetchFormRows(wordId, db), word);
}

/**
 * Every source-asserted form row of every lexeme the word belongs to (the word
 * itself included), with each spelling's corpus frequency. The flat related-forms
 * list and the forms table (#455) are both built from these.
 */
export async function fetchFormRows(wordId: number, db: SupabaseClient = supabase): Promise<SiblingFormRow[]> {
  const { data: memberships } = await db
    .from("word_forms")
    .select("lexeme_id")
    .eq("word_id", wordId)
    .not("source_code", "is", null);
  const lexemeIds = [
    ...new Set(((memberships ?? []) as Array<{ lexeme_id: number }>).map((m) => m.lexeme_id)),
  ];
  if (lexemeIds.length === 0) return [];

  const { data: formRows } = await db
    .from("word_forms")
    .select("lexeme_id, source_code, label_raw, features, words(gurmukhi, frequency)")
    .in("lexeme_id", lexemeIds)
    .not("source_code", "is", null)
    .order("id", { ascending: true });
  return (formRows ?? []) as unknown as SiblingFormRow[];
}

/** Part of speech and gender of the headword senses the form rows point at (#455). */
export async function fetchHeadGrammar(rows: SiblingFormRow[], db: SupabaseClient = supabase): Promise<HeadGrammar> {
  const ids = [
    ...new Set(rows.flatMap((r) => (typeof r.features?.definition_id === "number" ? [r.features.definition_id] : []))),
  ];
  if (ids.length === 0) return new Map();
  const { data } = await db.from("word_grammar").select("definition_id, pos, gender").in("definition_id", ids);
  const rowsOut = (data ?? []) as Array<{ definition_id: number; pos: string | null; gender: string | null }>;
  return new Map(rowsOut.map((g) => [g.definition_id, { pos: g.pos, gender: g.gender }]));
}

/**
 * What an inflected form is: Shackle's "form of <headword>" rows for this word
 * (its own headword membership excluded), with the headword sense's English
 * gloss from the Shackle definition the form link names (#172).
 */
export async function fetchFormOf(wordId: number, db: SupabaseClient = supabase): Promise<FormOfGroup[]> {
  const { data } = await db
    .from("word_forms")
    .select("lexeme_id, label_raw, features, lexemes(lemma_gurmukhi, root_word_id)")
    .eq("word_id", wordId)
    .eq("source_code", "shackle")
    .order("id", { ascending: true });
  const rows = (data ?? []) as unknown as FormOfRow[];
  const defIds = [
    ...new Set(
      rows.flatMap((r) => (typeof r.features?.definition_id === "number" ? [r.features.definition_id] : [])),
    ),
  ];
  const glosses = new Map<number, string>();
  if (defIds.length) {
    const { data: defs } = await db.from("definitions").select("id, definition_en").in("id", defIds);
    for (const d of (defs ?? []) as Array<{ id: number; definition_en: string | null }>) {
      if (d.definition_en) glosses.set(d.id, d.definition_en);
    }
  }
  return buildFormOf(rows, glosses);
}

export type UsagePhrase = { w1: string | null; w2: string | null; count: number };
export type UsageCollocate = { partner: string | null; count: number; pmi: number | null };

/**
 * Bigram phrases + PMI collocations for a word, with partner word_ids resolved
 * to Gurmukhi in one follow-up query.
 */
export async function fetchUsage(
  wordId: number,
  limit = 15,
  db: SupabaseClient = supabase,
): Promise<{ phrases: UsagePhrase[]; collocates: UsageCollocate[] }> {
  const [bgRes, colRes] = await Promise.all([
    db
      .from("bigrams")
      .select("w1_id, w2_id, pair_count")
      .or(`w1_id.eq.${wordId},w2_id.eq.${wordId}`)
      .order("pair_count", { ascending: false })
      .limit(limit),
    db
      .from("collocations")
      .select("word_a_id, word_b_id, pair_count, pmi")
      .or(`word_a_id.eq.${wordId},word_b_id.eq.${wordId}`)
      .order("pmi", { ascending: false })
      .limit(limit),
  ]);
  const bgRows = (bgRes.data ?? []) as Array<{ w1_id: number; w2_id: number; pair_count: number }>;
  const colRows = (colRes.data ?? []) as Array<{ word_a_id: number; word_b_id: number; pair_count: number; pmi: number | null }>;

  const partnerIds = new Set<number>();
  for (const r of bgRows) { partnerIds.add(r.w1_id); partnerIds.add(r.w2_id); }
  for (const r of colRows) { partnerIds.add(r.word_a_id); partnerIds.add(r.word_b_id); }
  const { data: partnerWords } = partnerIds.size
    ? await db.from("words").select("id, gurmukhi").in("id", [...partnerIds])
    : { data: [] };
  const idToGur = new Map(
    ((partnerWords ?? []) as Array<{ id: number; gurmukhi: string }>).map((w) => [w.id, w.gurmukhi])
  );

  return {
    phrases: bgRows.map((r) => ({
      w1: idToGur.get(r.w1_id) ?? null,
      w2: idToGur.get(r.w2_id) ?? null,
      count: r.pair_count,
    })),
    collocates: colRows.map((r) => {
      const partnerId = r.word_a_id === wordId ? r.word_b_id : r.word_a_id;
      return { partner: idToGur.get(partnerId) ?? null, count: r.pair_count, pmi: r.pmi };
    }),
  };
}

// writer_english requires migration 008; until applied this errors and
// degrades to an empty list (only .data is read).
export async function fetchWriterStats(
  wordId: number,
  limit: number,
  db: SupabaseClient = supabase,
): Promise<Array<{ writer_english: string | null; occurrence_count: number }>> {
  const { data } = await db
    .from("word_writer_stats")
    .select("writer_english, occurrence_count")
    .eq("word_id", wordId)
    .order("occurrence_count", { ascending: false })
    .limit(limit);
  return (data ?? []) as Array<{ writer_english: string | null; occurrence_count: number }>;
}
