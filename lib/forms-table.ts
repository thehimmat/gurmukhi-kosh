// Forms tables (#455): a lexeme's source-recorded forms laid out the way a
// grammar would, by gender, number, case, person and tense.
//
// Pure (no Supabase client) so it unit-tests without a database. Placement uses
// only the source's own tags (Shackle's shackle_tags / label_raw); nothing is
// derived from a form's ending. Two conventions fill what the tags leave out:
//  - the headword's slot (Shackle, 2nd ed. p. vi): nouns are listed in the
//    direct singular, adjectives in the masculine direct singular, verbs in the
//    absolutive;
//  - a form of an adjective or participle not marked feminine is shown as
//    masculine, which the table says in a footnote.
// A form with no slot is listed below the table, never dropped. Detail that is
// not a slot (emphatic, extended, rhyme) is kept for hover only.

import { CONTEXT_PHRASE } from "./form-of";
import type { Attestation } from "./predicted-forms/attest";
import type { LexemeInput } from "./predicted-forms/classify";
import type { PredictedForm } from "./predicted-forms/generate";
import type { RuleRef } from "./predicted-forms/rules";
import { matchKey } from "./predicted-forms/spelling";

export type FormsTableRow = {
  gurmukhi: string;
  lexemeId: number;
  labelRaw: string | null;
  features: Record<string, unknown> | null;
  /** Corpus frequency of this spelling (words.frequency). */
  frequency: number | null;
};

/** The source's part of speech and gender for a headword sense, by definition_id. */
export type HeadGrammar = Map<number, { pos: string | null; gender: string | null }>;

export type CellEntry = {
  gurmukhi: string;
  frequency: number | null;
  /** Source label and qualifiers, shown on hover only. */
  details: string[];
  doubtful?: boolean;
  /** This is the word the page is showing. */
  current?: boolean;
  /** Set only on a form no source recorded: it was predicted from SLS rules (#460). `attestation`
   *  is null when the corpus was not checked. */
  predicted?: { rules: RuleRef[]; attestation: Attestation | null };
};
export type TableSection = {
  title: string;
  columns: string[];
  columnTitles: string[];
  /** Gender headings spanning the columns, when the section distinguishes gender. */
  columnGroups: { title: string; span: number }[] | null;
  rows: { label: string; cells: CellEntry[][] }[];
};
export type FormsTable = {
  lexemeId: number;
  headword: string | null;
  category: string | null;
  sections: TableSection[];
  extras: { title: string; entries: CellEntry[] }[];
  /** True when some form is shown as masculine without the source saying so. */
  genderNote: boolean;
  /** True when at least one form other than the headword landed in a table. */
  hasGrid: boolean;
  /** Every rule behind a predicted form in these tables, once each (#460). */
  rulesUsed: RuleRef[];
};

type Gender = "m" | "f";
type Num = "s" | "p";

const CASE: Record<string, string> = { d: "Direct", o: "Oblique", l: "Locative", a: "Ablative", v: "Vocative" };
const PRONOMINAL = "Oblique (as pronoun)";
const CASE_ROWS = ["Direct", "Oblique", PRONOMINAL, "Locative", "Ablative", "Vocative"];
const GENDER_TITLE: Record<Gender, string> = { m: "Masculine", f: "Feminine" };
const NUMBER_TITLE: Record<Num, string> = { s: "Singular", p: "Plural" };
const TENSE: Record<string, string> = { "pres.": "Present", "fut.": "Future", "imp.": "Imperative" };
const OTHER_VERB: Record<string, string> = { "abs.": "Absolutive", "inf.": "Infinitive", "ger.": "Gerundive" };
const PERSON_ROWS = ["1st person", "2nd person", "3rd person"];
const EXTRA_TITLES = ["Emphatic", "With pronominal suffix", "Also recorded"] as const;

type Placed =
  | { at: "case"; row: string; gender: Gender | null; num: Num }
  | { at: "finite"; tense: string; person: number; gender: Gender | null; num: Num }
  | { at: "participle"; row: string; gender: Gender | null; num: Num }
  | { at: "verbform"; row: string }
  | { at: "extra"; title: (typeof EXTRA_TITLES)[number] };

function tokensOf(r: FormsTableRow): string[] {
  const t = r.features?.shackle_tags;
  if (Array.isArray(t)) return t.filter((x): x is string => typeof x === "string");
  return r.labelRaw ? r.labelRaw.split(/\s+/).filter(Boolean) : [];
}

function classify(r: FormsTableRow): { placed: Placed; details: string[]; doubtful: boolean } {
  const f = r.features ?? {};
  const details: string[] = [];
  const detail = (d: string) => { if (!details.includes(d)) details.push(d); };
  let doubtful = Boolean(f.doubtful);
  let emphatic = f.emphatic === true;
  if (f.extended === true) detail("extended");
  if (Array.isArray(f.context)) {
    for (const c of f.context) if (typeof c === "string" && CONTEXT_PHRASE[c]) detail(CONTEXT_PHRASE[c]);
  }

  const all = tokensOf(r);
  const plus = all.indexOf("+");
  let tense: string | null = null, participle = false, past = false, otherVerb: string | null = null;
  let passive = false, pronoun = false, unknown = false;
  let person: number | null = null;
  let g: Gender | null = null, n: Num | null = null, c: string | null = null;
  for (let t of plus >= 0 ? all.slice(0, plus) : all) {
    if (t.endsWith("?")) { doubtful = true; t = t.slice(0, -1); }
    let m: RegExpMatchArray | null;
    if (t === "ext.") detail("extended");
    else if (t === "emph.") emphatic = true;
    else if (t === "pass.") passive = true;
    else if (t === "pr.") pronoun = true;
    else if (t === "ptc.") participle = true;
    else if (t === "pp.") past = true;
    else if (TENSE[t]) tense = t;
    else if (OTHER_VERB[t]) otherVerb = t;
    else if ((m = t.match(/^([123])([sp])([mf])?\.?$/))) {
      person = Number(m[1]); n = m[2] as Num; if (m[3]) g = m[3] as Gender;
    } else if ((m = t.match(/^([mf])?([sp])?([dolav])?\.$/)) && (m[1] || m[2] || m[3])) {
      g = (m[1] as Gender) ?? g; n = (m[2] as Num) ?? n; c = m[3] ?? c;
    } else unknown = true;
  }
  if (emphatic) detail("emphatic");

  const out = (placed: Placed) => ({ placed, details, doubtful });
  const extra = (title: (typeof EXTRA_TITLES)[number]) => out({ at: "extra", title });
  if (plus >= 0) return extra("With pronominal suffix");
  if (unknown) return extra("Also recorded");

  if (past || participle) {
    if (participle && tense !== "pres.") return extra("Also recorded");
    const base = past ? "Past" : passive ? "Present passive" : "Present";
    const row = c && c !== "d" ? `${base}, ${CASE[c].toLowerCase()}` : base;
    return out({ at: "participle", row, gender: g, num: n ?? "s" });
  }
  if (otherVerb) return out({ at: "verbform", row: OTHER_VERB[otherVerb] });
  if (tense) {
    if (!person || !n) return extra("Also recorded");
    return out({ at: "finite", tense: TENSE[tense] + (passive ? " passive" : ""), person, gender: g, num: n });
  }
  if (!person && c && n) {
    return out({ at: "case", row: pronoun && c === "o" ? PRONOMINAL : CASE[c], gender: g, num: n });
  }
  return extra(emphatic ? "Emphatic" : "Also recorded");
}

type Kind = "verb" | "noun" | "adjective" | "other";

function headInfo(rows: FormsTableRow[], grammar: HeadGrammar) {
  const senses = rows.flatMap((r) => {
    const id = r.features?.definition_id;
    const s = typeof id === "number" ? grammar.get(id) : undefined;
    return s ? [s] : [];
  });
  const pos = senses.map((s) => s.pos ?? "").join("; ");
  const genders: Gender[] = [];
  if (senses.some((s) => s.gender === "masculine") || /\bmasculine\b/.test(pos)) genders.push("m");
  if (senses.some((s) => s.gender === "feminine") || /\bfeminine\b/.test(pos)) genders.push("f");
  const kind: Kind = /\bverb\b/.test(pos)
    ? "verb"
    : /adjective/.test(pos)
      ? "adjective"
      : /noun|masculine|feminine/.test(pos)
        ? "noun"
        : "other";
  const first = pos.split(/[;,]/)[0].trim();
  const category =
    kind === "adjective" ? "Adjective"
    : kind === "noun" ? (genders.length === 1 ? `${GENDER_TITLE[genders[0]]} noun` : "Noun")
    : first ? first[0].toUpperCase() + first.slice(1)
    : null;
  return { kind, genders, category, pronoun: /\bpronoun\b/.test(pos) };
}

/** Exact repeats of a spelling in one slot merge; their details are combined. */
function push(list: CellEntry[], e: CellEntry) {
  const seen = list.find((x) => x.gurmukhi === e.gurmukhi);
  if (!seen) { list.push(e); return; }
  for (const d of e.details) if (!seen.details.includes(d)) seen.details.push(d);
}

type Grid = Map<string, Map<string, CellEntry[]>>;
function slot(grid: Grid, row: string, col: string): CellEntry[] {
  const r = grid.get(row) ?? new Map<string, CellEntry[]>();
  grid.set(row, r);
  const c = r.get(col) ?? [];
  r.set(col, c);
  return c;
}

/** A section with gender by number columns, or number columns alone. */
function section(title: string, rowLabels: string[], grid: Grid, genders: Gender[], unmarkedTitle: string | null): TableSection {
  const nums: Num[] = ["s", "p"];
  const keys: { key: string; title: string }[] = [];
  const groups: { title: string; span: number }[] = [];
  const addGroup = (prefix: string, heading: string | null) => {
    for (const n of nums) keys.push({ key: prefix + n, title: NUMBER_TITLE[n] });
    if (heading) groups.push({ title: heading, span: nums.length });
  };
  if (genders.length === 0 || unmarkedTitle) addGroup("", unmarkedTitle);
  for (const g of genders) addGroup(g, GENDER_TITLE[g]);
  return {
    title,
    columns: keys.map((k) => k.key),
    columnTitles: keys.map((k) => k.title),
    columnGroups: groups.length ? groups : null,
    rows: rowLabels.map((label) => ({ label, cells: keys.map((k) => grid.get(label)?.get(k.key) ?? []) })),
  };
}

/** What the predictor needs of each lexeme: the headword and the source's part of speech and gender. */
export function predictionInputs(rows: FormsTableRow[], grammar: HeadGrammar): (LexemeInput & { lexemeId: number })[] {
  const byLexeme = new Map<number, FormsTableRow[]>();
  for (const r of rows) byLexeme.set(r.lexemeId, [...(byLexeme.get(r.lexemeId) ?? []), r]);
  return [...byLexeme].flatMap(([lexemeId, list]) => {
    const head = list.find((r) => r.features?.headword === true);
    if (!head) return [];
    const info = headInfo(list, grammar);
    return [{ lexemeId, headword: head.gurmukhi, kind: info.kind, genders: info.genders, pronoun: info.pronoun }];
  });
}

function buildOne(
  lexemeId: number,
  rows: FormsTableRow[],
  grammar: HeadGrammar,
  currentWord?: string,
  predictions: PredictedForm[] = [],
  attestation?: Map<string, Attestation> | null,
): FormsTable {
  const info = headInfo(rows, grammar);
  const head = rows.find((r) => r.features?.headword === true);
  const classified = rows.filter((r) => r.features?.headword !== true).map((r) => ({ r, ...classify(r) }));
  const isVerb = info.kind === "verb" || classified.some((x) => ["finite", "participle", "verbform"].includes(x.placed.at));

  const entry = (r: FormsTableRow, details: string[], doubtful: boolean): CellEntry => ({
    gurmukhi: r.gurmukhi,
    frequency: r.frequency,
    details: [...details],
    ...(doubtful ? { doubtful: true } : {}),
    ...(r.gurmukhi === currentWord ? { current: true } : {}),
  });

  const cases: Grid = new Map();
  const participles: Grid = new Map();
  const verbForms: Grid = new Map();
  const tenses = new Map<string, Grid>();
  const extras = new Map<string, CellEntry[]>();
  let genderNote = false;
  let placedForms = 0;

  // Declension genders: an adjective has both; a noun its own, plus any the tags name.
  const tagged = classified.flatMap((x) => (x.placed.at === "case" && x.placed.gender ? [x.placed.gender] : []));
  const caseGenders: Gender[] =
    info.kind === "adjective"
      ? ["m", "f"]
      : info.genders.length > 0 || tagged.includes("f")
        ? (["m", "f"] as Gender[]).filter((g) => info.genders.includes(g) || tagged.includes(g))
        : [];
  // The column an unmarked form goes in: a single-gender noun's own, else masculine.
  const unmarked = info.genders.length === 1 && info.kind !== "adjective" ? info.genders[0] : "m";
  const caseColumn = (g: Gender | null, n: Num) => (caseGenders.length === 0 ? n : (g ?? unmarked) + n);

  if (head) {
    const e = entry(head, ["headword"], false);
    if (info.kind === "verb") push(slot(verbForms, "Absolutive", "forms"), e);
    else if (info.kind === "noun" || info.kind === "adjective") push(slot(cases, "Direct", caseColumn(null, "s")), e);
  }

  for (const { r, placed, details, doubtful } of classified) {
    const e = entry(r, r.labelRaw ? [r.labelRaw, ...details] : details, doubtful);
    if (placed.at === "extra") {
      const list = extras.get(placed.title) ?? [];
      extras.set(placed.title, list);
      push(list, e);
      continue;
    }
    placedForms++;
    if (placed.at === "case") {
      if (!placed.gender && info.kind === "adjective") genderNote = true;
      push(slot(cases, placed.row, caseColumn(placed.gender, placed.num)), e);
    } else if (placed.at === "participle") {
      if (!placed.gender) genderNote = true;
      push(slot(participles, placed.row, (placed.gender ?? "m") + placed.num), e);
    } else if (placed.at === "verbform") {
      push(slot(verbForms, placed.row, "forms"), e);
    } else {
      const grid: Grid = tenses.get(placed.tense) ?? new Map();
      tenses.set(placed.tense, grid);
      push(slot(grid, PERSON_ROWS[placed.person - 1], (placed.gender === "f" ? "f" : "") + placed.num), e);
    }
  }

  // Predicted forms (#460) fill only cells the source left empty: a recorded form always wins.
  for (const p of predictions) {
    const c = p.cell;
    let list: CellEntry[];
    if (c.t === "case") list = slot(cases, c.row, caseColumn(c.gender, c.num));
    else if (c.t === "participle") list = slot(participles, c.row, c.gender + c.num);
    else if (c.t === "verbform") list = slot(verbForms, c.row, "forms");
    else {
      const grid: Grid = tenses.get(c.tense) ?? new Map();
      tenses.set(c.tense, grid);
      list = slot(grid, PERSON_ROWS[c.person - 1], (c.gender === "f" ? "f" : "") + c.num);
    }
    if (list.some((e) => !e.predicted)) continue;
    // A predicted oblique equal to a form recorded in the "Oblique (as pronoun)" row says nothing new.
    if (c.t === "case" && c.row === "Oblique") {
      const col = caseColumn(c.gender, c.num);
      const key = matchKey(p.form);
      if (cases.get(PRONOMINAL)?.get(col)?.some((e) => !e.predicted && matchKey(e.gurmukhi) === key)) continue;
    }
    // An emphatic form the source records as emphatic is already on the page.
    if (p.rules.every((r) => r.kind === "emphatic") && extras.get("Emphatic")?.some((e) => matchKey(e.gurmukhi) === matchKey(p.form))) continue;
    push(list, {
      gurmukhi: p.form,
      frequency: null,
      details: [],
      ...(p.form === currentWord ? { current: true } : {}),
      predicted: { rules: p.rules, attestation: attestation ? (attestation.get(p.form) ?? null) : null },
    });
  }
  const rulesUsed = new Map<string, RuleRef>();
  for (const g of [cases, participles, verbForms, ...tenses.values()])
    for (const cols of g.values()) for (const es of cols.values()) for (const e of es) for (const r of e.predicted?.rules ?? []) rulesUsed.set(r.id, r);

  const sections: TableSection[] = [];
  // The five cases always show; the pronominal row only where a source records one.
  const caseRows = CASE_ROWS.filter((row) => row !== PRONOMINAL || cases.has(row));
  if (cases.size) sections.push(section("Declension", caseRows, cases, caseGenders, null));
  if (isVerb) {
    const names = ["Present", "Future", "Imperative"];
    const passives = names.map((t) => `${t} passive`).filter((t) => tenses.has(t));
    for (const t of [...names, ...passives]) {
      const grid: Grid = tenses.get(t) ?? new Map();
      const hasF = [...grid.values()].some((cols) => cols.has("fs") || cols.has("fp"));
      sections.push(section(t, PERSON_ROWS, grid, hasF ? ["f"] : [], hasF ? "Unmarked" : null));
    }
    const otherRows = [...participles.keys()].filter((k) => k !== "Present" && k !== "Past").sort();
    sections.push(section("Participles", ["Present", "Past", ...otherRows], participles, ["m", "f"], null));
    sections.push({
      title: "Other verb forms",
      columns: ["forms"],
      columnTitles: ["Forms"],
      columnGroups: null,
      rows: ["Absolutive", "Infinitive", "Gerundive"].map((label) => ({ label, cells: [verbForms.get(label)?.get("forms") ?? []] })),
    });
  }

  return {
    lexemeId,
    headword: head?.gurmukhi ?? null,
    category: info.category,
    sections,
    extras: EXTRA_TITLES.flatMap((title) => (extras.has(title) ? [{ title, entries: extras.get(title)! }] : [])),
    genderNote,
    hasGrid: placedForms > 0,
    rulesUsed: [...rulesUsed.values()],
  };
}

/** One table per lexeme, in the order the lexemes first appear. */
export function buildFormsTables(
  rows: FormsTableRow[],
  grammar: HeadGrammar,
  currentWord?: string,
  predictions?: Map<number, PredictedForm[]>,
  attestation?: Map<string, Attestation> | null,
): FormsTable[] {
  const byLexeme = new Map<number, FormsTableRow[]>();
  for (const r of rows) {
    const list = byLexeme.get(r.lexemeId) ?? [];
    byLexeme.set(r.lexemeId, list);
    list.push(r);
  }
  return [...byLexeme].map(([id, list]) => buildOne(id, list, grammar, currentWord, predictions?.get(id), attestation));
}
