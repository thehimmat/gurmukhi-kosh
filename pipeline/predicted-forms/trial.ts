/**
 * Trial of the predicted-forms rules (#462). Read-only: no writes anywhere.
 *
 *   npx tsx pipeline/predicted-forms/trial.ts [--rare=12] [--spread=14] [--out=trial.json]
 *
 * Takes every Shackle lexeme whose class the generator knows, picks per class the rarest lexemes and an
 * even spread of the rest, generates predictions, checks each against the corpus, and prints a markdown
 * report: hit rate per rule, recorded forms no rule predicted, and corpus words that start with a stem
 * but that no rule predicted and Shackle did not record (candidate missing rules). Findings are flags
 * for a person to read, never automatic changes to a rule.
 */
import { config } from "dotenv";
config({ path: process.env.ENV_FILE ?? ".env.local" });
import fs from "fs";
import { supabaseAdmin } from "../shared/db";
import { fetchAllRows } from "../../lib/fetch-all-rows";
import { predictionInputs, type FormsTableRow, type HeadGrammar } from "../../lib/forms-table";
import { classifyLexeme } from "../../lib/predicted-forms/classify";
import { generatePredictions } from "../../lib/predicted-forms/generate";
import { fetchAttestation } from "../../lib/predicted-forms/fetch";
import { hitRates, pickTrialSet, suffixGaps, type TrialForm } from "../../lib/predicted-forms/trial";
import { matchKey } from "../../lib/predicted-forms/spelling";
import type { Cls } from "../../lib/predicted-forms/rules";

const arg = (k: string, d: string) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split("=")[1] ?? d;
const RARE = Number(arg("rare", "12"));
const SPREAD = Number(arg("spread", "14"));
const OUT = arg("out", "");
const db = supabaseAdmin();
const chunks = <T,>(xs: T[], n: number) => Array.from({ length: Math.ceil(xs.length / n) }, (_, i) => xs.slice(i * n, i * n + n));

type Row = { lexeme_id: number; label_raw: string | null; features: Record<string, unknown> | null; words: { gurmukhi: string; frequency: number | null } | null };

async function main() {
  // Headword rows carry no definition_id; the lexeme's other rows do, so grammar needs every Shackle row.
  const heads = await fetchAllRows<Row>("shackle rows", () =>
    db.from("word_forms").select("lexeme_id, label_raw, features, words(gurmukhi, frequency)").eq("source_code", "shackle").order("id"),
  );
  const defIds = [...new Set(heads.flatMap((r) => (typeof r.features?.definition_id === "number" ? [r.features.definition_id as number] : [])))];
  const grammar: HeadGrammar = new Map();
  for (const c of chunks(defIds, 200)) {
    const { data, error } = await db.from("word_grammar").select("definition_id, pos, gender").in("definition_id", c);
    if (error) throw new Error(error.message);
    for (const g of data ?? []) grammar.set(g.definition_id, { pos: g.pos, gender: g.gender });
  }
  const headRows: FormsTableRow[] = heads.flatMap((r) =>
    r.words ? [{ gurmukhi: r.words.gurmukhi, lexemeId: r.lexeme_id, labelRaw: r.label_raw, features: r.features, frequency: r.words.frequency }] : [],
  );
  const inputs = predictionInputs(headRows, grammar);
  const classified = inputs.flatMap((i) => {
    const c = classifyLexeme(i);
    const f = headRows.find((r) => r.lexemeId === i.lexemeId && r.features?.headword === true)?.frequency ?? 0;
    return c.cls ? [{ ...i, cls: c.cls as Cls, stem: c.stem, frequency: f ?? 0 }] : [];
  });
  const notClassified = inputs.length - classified.length;
  const sample = pickTrialSet(classified, RARE, SPREAD);

  const forms: TrialForm[] = [];
  const recordedUnpredicted: { headword: string; cls: Cls; form: string; label: string }[] = [];
  const gaps: { cls: Cls; headword: string; suffix: string; form: string; frequency: number }[] = [];
  for (const group of chunks(sample, 40)) {
    const ids = group.map((g) => g.lexemeId);
    const recorded = await fetchAllRows<Row>("recorded", () =>
      db.from("word_forms").select("lexeme_id, label_raw, features, words(gurmukhi, frequency)").in("lexeme_id", ids).order("id"),
    );
    for (const l of group) {
      const preds = generatePredictions(l);
      const att = await fetchAttestation(db, preds);
      if (!att) throw new Error("attestation lookup failed for " + l.headword);
      const byForm = new Map<string, TrialForm>();
      for (const p of preds) {
        const t = byForm.get(p.form + JSON.stringify(p.cell)) ?? { lexemeId: l.lexemeId, headword: l.headword, cls: l.cls, form: p.form, ruleIds: [], attested: (att.get(p.form)?.total ?? 0) > 0 };
        byForm.set(p.form + JSON.stringify(p.cell), t);
        t.ruleIds.push(...p.rules.map((r) => r.id));
      }
      forms.push(...byForm.values());
      const predictedKeys = new Set(preds.flatMap((p) => [p.form, ...p.variants]).map(matchKey));
      const mine = recorded.filter((r) => r.lexeme_id === l.lexemeId && r.words);
      const recSet = new Set(mine.map((r) => r.words!.gurmukhi));
      for (const r of mine) {
        if (r.features?.headword === true || predictedKeys.has(matchKey(r.words!.gurmukhi))) continue;
        recordedUnpredicted.push({ headword: l.headword, cls: l.cls, form: r.words!.gurmukhi, label: r.label_raw ?? "(no label)" });
      }
      if (l.stem.length >= 2) {
        const { data } = await db.from("words").select("gurmukhi, frequency").like("gurmukhi", l.stem + "%").order("frequency", { ascending: false }).range(0, 999);
        for (const g of suffixGaps(l.stem, (data ?? []) as { gurmukhi: string; frequency: number }[], new Set(preds.flatMap((p) => [p.form, ...p.variants])), recSet, 3).slice(0, 15))
          gaps.push({ cls: l.cls, headword: l.headword, ...g });
      }
    }
    console.error(`trial: ${forms.length} predicted forms so far`);
  }
  const result = { classified: classified.length, notClassified, sample: sample.map((s) => ({ headword: s.headword, cls: s.cls, frequency: s.frequency })), forms, recordedUnpredicted, gaps };
  if (OUT) fs.writeFileSync(OUT, JSON.stringify(result));

  // ---- markdown report
  const out: string[] = [];
  out.push(`Shackle lexemes with a known class: ${classified.length} (${notClassified} others get no predictions). Trial set: ${sample.length} lexemes, ${forms.length} predicted (form, cell) pairs.\n`);
  out.push("| Class | Lexemes | Predicted | Attested | Rate |\n|---|---|---|---|---|");
  for (const cls of [...new Set(sample.map((s) => s.cls))]) {
    const f = forms.filter((x) => x.cls === cls);
    out.push(`| ${cls} | ${sample.filter((s) => s.cls === cls).length} | ${f.length} | ${f.filter((x) => x.attested).length} | ${f.length ? Math.round((100 * f.filter((x) => x.attested).length) / f.length) : 0}% |`);
  }
  out.push("\n| Rule | Predicted | Attested | Rate |\n|---|---|---|---|");
  for (const r of hitRates(forms)) out.push(`| ${r.ruleId} | ${r.predicted} | ${r.attested} | ${Math.round((100 * r.attested) / r.predicted)}% |`);
  const lab = new Map<string, { n: number; ex: string[] }>();
  for (const r of recordedUnpredicted) {
    const k = `${r.cls} ${r.label}`;
    const v = lab.get(k) ?? { n: 0, ex: [] };
    lab.set(k, v);
    v.n++;
    if (v.ex.length < 4) v.ex.push(`${r.form} (of ${r.headword})`);
  }
  out.push("\nRecorded by Shackle, no rule predicts them:\n\n| Class and Shackle label | Count | Examples |\n|---|---|---|");
  for (const [k, v] of [...lab].sort((a, b) => b[1].n - a[1].n).slice(0, 40)) out.push(`| ${k} | ${v.n} | ${v.ex.join(", ")} |`);
  const suf = new Map<string, { lex: Set<string>; freq: number; ex: string }>();
  for (const g of gaps) {
    const k = `${g.cls} ${g.suffix}`;
    const v = suf.get(k) ?? { lex: new Set(), freq: 0, ex: g.form };
    suf.set(k, v);
    v.lex.add(g.headword);
    v.freq += g.frequency;
  }
  out.push("\nCorpus words starting with a sampled stem that no rule predicted and Shackle did not record, grouped by suffix (3 or more tokens; includes unrelated words that share the letters):\n\n| Class and suffix | Lexemes | Tokens | Example |\n|---|---|---|---|");
  for (const [k, v] of [...suf].filter(([, v]) => v.lex.size >= 2).sort((a, b) => b[1].lex.size - a[1].lex.size || b[1].freq - a[1].freq).slice(0, 40)) out.push(`| ${k} | ${v.lex.size} | ${v.freq} | ${v.ex} |`);
  console.log(out.join("\n"));
}
main().catch((e) => { console.error(e); process.exit(1); });
