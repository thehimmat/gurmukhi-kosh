// Corpus attestation of predicted spellings, from `words` and `word_corpus_stats` (counts per
// lines.source_fk). Read-only; no schema of its own. One lookup per page, in chunks, because
// PostgREST puts the spellings in the URL.

import type { SupabaseClient } from "@supabase/supabase-js";
import { attestForms, type Attestation } from "./attest";
import type { PredictedForm } from "./generate";
import { surfaceVariants } from "./spelling";

const CHUNK = 60;
const chunks = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

/**
 * Attestation by predicted spelling, or null when the lookup failed: the caller then shows the
 * predictions as "not checked" rather than as unattested, so a failed read is never presented
 * as a finding (and an empty result is not cached as one).
 */
export async function fetchAttestation(db: SupabaseClient, predictions: PredictedForm[]): Promise<Map<string, Attestation> | null> {
  if (predictions.length === 0) return new Map();
  const forms = [...new Map(predictions.map((p) => [p.form, { form: p.form, variants: p.variants }])).values()];
  const surfaces = [...new Set(forms.flatMap((f) => surfaceVariants(f.form, f.variants)))];
  try {
    const wordResults = await Promise.all(
      chunks(surfaces, CHUNK).map((c) => db.from("words").select("id, gurmukhi").in("gurmukhi", c)),
    );
    const words: { id: number; gurmukhi: string }[] = [];
    for (const r of wordResults) {
      if (r.error) throw new Error(r.error.message);
      words.push(...((r.data ?? []) as { id: number; gurmukhi: string }[]));
    }
    const statResults = await Promise.all(
      chunks(words.map((w) => w.id), 150).map((c) => db.from("word_corpus_stats").select("word_id, source_fk, frequency").in("word_id", c)),
    );
    const stats: { word_id: number; source_fk: number; frequency: number }[] = [];
    for (const r of statResults) {
      if (r.error) throw new Error(r.error.message);
      stats.push(...((r.data ?? []) as { word_id: number; source_fk: number; frequency: number }[]));
    }
    return attestForms(forms, words, stats);
  } catch (e) {
    console.error("predicted-forms attestation failed:", e instanceof Error ? e.message : e);
    return null;
  }
}
