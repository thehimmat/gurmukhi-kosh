// Forms table (#455): a lexeme's source-recorded forms placed in a paradigm grid.
//
// Pure (no Supabase client) so it unit-tests without a database. Placement uses
// only the source's own tags (Shackle's shackle_tags / label_raw); nothing is
// derived from a form's ending. A tag this parser cannot place is kept verbatim
// in `other`, never dropped. Forms that share a cell share a grammatical label,
// which is not a claim that they are interchangeable (show, don't adjudicate).

import { CONTEXT_PHRASE } from "./form-of";

export type FormsTableRow = {
  gurmukhi: string;
  labelRaw: string | null;
  features: Record<string, unknown> | null;
  /** Corpus frequency of this spelling (words.frequency). */
  frequency: number | null;
};

export type CellEntry = {
  gurmukhi: string;
  frequency: number | null;
  notes: string[];
  /** This is the word the page is showing. */
  current?: boolean;
};
export type TableSection = {
  title: string;
  /** Column keys (Shackle's own notation for person/number), with display titles alongside. */
  columns: string[];
  columnTitles: string[];
  rows: { label: string; cells: CellEntry[][] }[];
};
export type OtherEntry = CellEntry & { label: string };
export type FormsTableModel = {
  kind: "verb" | "nominal";
  /** The source's headword(s), the citation form. */
  stem: CellEntry[];
  /** Forms the source gives no grammatical label for. */
  unlabelled: CellEntry[];
  sections: TableSection[];
  other: OtherEntry[];
  /** True when at least one form landed in the grid. */
  hasGrid: boolean;
};

const PERSONS = ["1s.", "2s.", "3s.", "1p.", "2p.", "3p."];
const PERSON_TITLE: Record<string, string> = {
  "1s.": "1st sg.", "2s.": "2nd sg.", "3s.": "3rd sg.", "1p.": "1st pl.", "2p.": "2nd pl.", "3p.": "3rd pl.",
};
const TENSE: Record<string, string> = { "pres.": "Present", "fut.": "Future", "imp.": "Imperative" };
const NONFINITE: Record<string, string> = {
  "pp.": "Past participle", "inf.": "Infinitive", "ger.": "Gerund", "abs.": "Absolutive",
};
const CASE: Record<string, string> = { d: "Direct", o: "Oblique", l: "Locative", a: "Ablative", v: "Vocative" };
const CASE_ORDER = ["Direct", "Oblique", "Locative", "Ablative", "Vocative"];
const NUMBER: Record<string, string> = { s: "Singular", p: "Plural" };
const GENDER: Record<string, string> = { m: "masculine", f: "feminine" };
const NUM_NOTE: Record<string, string> = { s: "singular", p: "plural" };
const CASE_NOTE: Record<string, string> = { d: "direct", o: "oblique", l: "locative", a: "ablative", v: "vocative" };

type Placed =
  | { at: "finite"; row: string; col: string }
  | { at: "nonfinite"; row: string }
  | { at: "case"; row: string; col: string }
  | { at: "none"; label: string }
  | { at: "unlabelled" };

function tokensOf(r: FormsTableRow): string[] {
  const t = r.features?.shackle_tags;
  if (Array.isArray(t)) return t.filter((x): x is string => typeof x === "string");
  return r.labelRaw ? r.labelRaw.split(/\s+/).filter(Boolean) : [];
}

function classify(r: FormsTableRow): { placed: Placed; notes: string[] } {
  const f = r.features ?? {};
  const notes: string[] = [];
  const note = (n: string) => { if (!notes.includes(n)) notes.push(n); };
  if (f.extended === true) note("extended");
  if (f.emphatic === true) note("emphatic");
  if (f.doubtful) note("uncertain");
  if (Array.isArray(f.context)) {
    for (const c of f.context) if (typeof c === "string" && CONTEXT_PHRASE[c]) note(CONTEXT_PHRASE[c]);
  }
  if (f.unmarked_in_script === true) note("spelling without the nasal mark");

  let toks = tokensOf(r);
  const plus = toks.indexOf("+");
  if (plus >= 0) { note("with pronominal suffix"); toks = toks.slice(0, plus); }
  toks = toks.flatMap((t) => {
    if (t === "ext.") { note("extended"); return []; }
    if (t === "emph.") { note("emphatic"); return []; }
    if (t.endsWith("?")) { note("uncertain"); return [t.slice(0, -1)]; }
    return [t];
  });
  if (toks.length === 0) return { placed: { at: "unlabelled" }, notes };

  let tense: string | null = null;
  let person: string | null = null;
  let nonfin: string | null = null;
  let passive = false;
  let ptc = false;
  let g: string | null = null, n: string | null = null, c: string | null = null;
  const unknown: string[] = [];
  for (const t of toks) {
    let m: RegExpMatchArray | null;
    if (t === "pass.") passive = true;
    else if (TENSE[t]) tense = t;
    else if (t === "ptc.") ptc = true;
    else if (NONFINITE[t]) nonfin = t;
    else if ((m = t.match(/^([123])([sp])([mf])?\.?$/))) { person = `${m[1]}${m[2]}.`; if (m[3]) g = m[3]; }
    else if ((m = t.match(/^([mf])?([sp])?([dolav])?\.$/)) && (m[1] || m[2] || m[3])) {
      g = m[1] ?? g; n = m[2] ?? n; c = m[3] ?? c;
    } else unknown.push(t);
  }
  const verbal = tense || person || ptc || nonfin;
  if (g) note(GENDER[g]);
  if (verbal) { if (n) note(NUM_NOTE[n]); if (c) note(CASE_NOTE[c]); }
  const raw = tokensOf(r).join(" ");
  const none = (): { placed: Placed; notes: string[] } => ({ placed: { at: "none", label: r.labelRaw ?? raw }, notes });
  if (unknown.length) return none();

  if (verbal) {
    if (ptc) {
      if (tense !== "pres.") return none();
      return { placed: { at: "nonfinite", row: passive ? "Passive present participle" : "Present participle" }, notes };
    }
    if (nonfin) return { placed: { at: "nonfinite", row: NONFINITE[nonfin] }, notes };
    if (tense && person) {
      return { placed: { at: "finite", row: (passive ? "Passive " : "") + TENSE[tense], col: person }, notes };
    }
    return none();
  }
  return {
    placed: { at: "case", row: c ? CASE[c] : "Case not given", col: n ? NUMBER[n] : "Number not given" },
    notes,
  };
}

function push(list: CellEntry[], e: CellEntry) {
  if (!list.some((x) => x.gurmukhi === e.gurmukhi && x.notes.join("|") === e.notes.join("|"))) list.push(e);
}

export function buildFormsTable(rows: FormsTableRow[], currentWord?: string): FormsTableModel {
  const stem: CellEntry[] = [];
  const unlabelled: CellEntry[] = [];
  const other: OtherEntry[] = [];
  const finite = new Map<string, Map<string, CellEntry[]>>();
  const nonfinite = new Map<string, CellEntry[]>();
  const cases = new Map<string, Map<string, CellEntry[]>>();

  const cellOf = (grid: Map<string, Map<string, CellEntry[]>>, row: string, col: string) => {
    const r = grid.get(row) ?? new Map<string, CellEntry[]>();
    grid.set(row, r);
    const c = r.get(col) ?? [];
    r.set(col, c);
    return c;
  };

  for (const r of rows) {
    const entry = (notes: string[]): CellEntry => ({
      gurmukhi: r.gurmukhi,
      frequency: r.frequency,
      notes,
      ...(r.gurmukhi === currentWord ? { current: true } : {}),
    });
    if (r.features?.headword === true) { push(stem, entry([])); continue; }
    const { placed, notes } = classify(r);
    const e = entry(notes);
    if (placed.at === "unlabelled") push(unlabelled, e);
    else if (placed.at === "none") {
      if (!other.some((x) => x.gurmukhi === e.gurmukhi && x.label === placed.label)) other.push({ ...e, label: placed.label });
    } else if (placed.at === "finite") push(cellOf(finite, placed.row, placed.col), e);
    else if (placed.at === "nonfinite") {
      const cell = nonfinite.get(placed.row) ?? [];
      nonfinite.set(placed.row, cell);
      push(cell, e);
    } else push(cellOf(cases, placed.row, placed.col), e);
  }

  const kind: FormsTableModel["kind"] = finite.size || nonfinite.size ? "verb" : "nominal";
  const sections: TableSection[] = [];
  if (kind === "verb") {
    const tenseRows = ["Present", "Future", "Imperative"];
    const passiveRows = tenseRows.map((t) => `Passive ${t.toLowerCase()}`).filter((t) => finite.has(t));
    sections.push({
      title: "Finite",
      columns: PERSONS,
      columnTitles: PERSONS.map((p) => PERSON_TITLE[p]),
      rows: [...tenseRows, ...passiveRows].map((label) => ({
        label,
        cells: PERSONS.map((p) => finite.get(label)?.get(p) ?? []),
      })),
    });
    const nfRows = [
      "Present participle",
      ...(nonfinite.has("Passive present participle") ? ["Passive present participle"] : []),
      "Past participle", "Infinitive", "Gerund", "Absolutive",
    ];
    sections.push({
      title: "Non-finite",
      columns: ["Forms"],
      columnTitles: ["Forms"],
      rows: nfRows.map((label) => ({ label, cells: [nonfinite.get(label) ?? []] })),
    });
  } else {
    const extra = [...cases.values()].some((m) => m.has("Number not given")) ? ["Number not given"] : [];
    const cols = ["Singular", "Plural", ...extra];
    const rowLabels = [...CASE_ORDER, ...(cases.has("Case not given") ? ["Case not given"] : [])];
    sections.push({
      title: "Cases",
      columns: cols,
      columnTitles: cols,
      rows: rowLabels.map((label) => ({ label, cells: cols.map((c) => cases.get(label)?.get(c) ?? []) })),
    });
  }
  const hasGrid = sections.some((s) => s.rows.some((r) => r.cells.some((c) => c.length > 0)));
  return { kind, stem, unlabelled, sections, other, hasGrid };
}
