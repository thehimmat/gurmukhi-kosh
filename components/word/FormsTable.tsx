"use client";

import { useState } from "react";
import type { CellEntry, FormsTable, TableSection } from "@/lib/forms-table";
import { SOURCE_LABELS } from "@/lib/predicted-forms/attest";
import type { RuleRef } from "@/lib/predicted-forms/rules";

// Forms tables (#455). A table always shows its whole paradigm, blanks included.
// The toggle only adds or drops tables with nothing recorded at all (a tense, say).
// Forms nobody recorded are predicted from Shackle's SLS rules (#460): they fill only empty
// cells, are drawn in italics with a dotted underline, and name their rule and corpus counts on hover.

const small = { fontFamily: '"Inter", sans-serif', fontSize: "0.78rem", color: "var(--text-secondary)" } as const;
const cellBase = { padding: "0.4rem 0.7rem", border: "1px solid var(--border, #e6dfd2)", verticalAlign: "top", textAlign: "left" } as const;
const headCell = { ...cellBase, ...small, fontWeight: 600 } as const;

const kindText = (r: RuleRef) => (r.kind === "standard" ? "" : `; ${r.kind}`);
// A rule is cited to its own source: Shackle's SLS, or Sahib Singh's Gurbani Viakaran (#469).
const citeText = (r: RuleRef) =>
  r.source === "viakaran" ? `Sahib Singh, Gurbani Viakaran p.${r.cite.page}; not in SLS` : `SLS §${r.cite.section}, p.${r.cite.page}`;
const ruleText = (r: RuleRef) => `${r.title} (${citeText(r)}${kindText(r)})${r.note ? `: ${r.note}` : ""}`;
const viakaranOnly = (rules: RuleRef[]) => rules.length > 0 && rules.every((r) => r.source === "viakaran");

function attestationText(e: CellEntry): string {
  const a = e.predicted?.attestation;
  if (a === null || a === undefined) return "Corpus not checked.";
  if (a.total === 0) return "Not found in the corpus (the corpus is finite; this does not make the form wrong).";
  const per = Object.entries(a.bySource).map(([k, n]) => `${SOURCE_LABELS[Number(k)] ?? `corpus ${k}`} ${n.toLocaleString()}`).join(", ");
  const note = a.spellings.length && !(a.spellings.length === 1 && a.spellings[0] === e.gurmukhi) ? ` as ${a.spellings.join(", ")}` : "";
  return `Found ${a.total.toLocaleString()} times${note} (${per}). By spelling only: this does not say which cell a line uses it for.`;
}

function PredictedEntry({ e }: { e: CellEntry }) {
  const p = e.predicted!;
  const vk = viakaranOnly(p.rules);
  const title = [vk ? "Predicted from Gurbani Viakaran, not from SLS; not recorded by Shackle." : "Predicted, not recorded by Shackle.", ...p.rules.map(ruleText), attestationText(e)].join(" ");
  const found = p.attestation && p.attestation.total > 0;
  const style = {
    color: "var(--text-secondary)", fontStyle: "italic", fontSize: "1.15rem", textDecoration: "underline dotted",
    textUnderlineOffset: "0.25em", fontWeight: e.current ? 700 : 400,
  } as const;
  return (
    <span title={title} data-predicted="true" data-source={vk ? "viakaran" : p.rules.some((r) => r.source === "viakaran") ? "sls+viakaran" : "sls"} style={{ whiteSpace: "nowrap" }}>
      {found ? (
        <a href={`/word/${encodeURIComponent(p.attestation!.spellings[0] ?? e.gurmukhi)}`} className="gurmukhi" style={{ ...style, textDecorationColor: "var(--accent)" }}>
          {e.gurmukhi}
        </a>
      ) : (
        <span className="gurmukhi" style={style}>{e.gurmukhi}</span>
      )}
      {p.attestation && p.attestation.total > 0 && <sup style={small}>{p.attestation.total.toLocaleString()}</sup>}
      {p.rules.some((r) => r.kind === "analogy") && <sup style={small}>a</sup>}
      {vk && <sup style={small}>V</sup>}
    </span>
  );
}

function Entry({ e }: { e: CellEntry }) {
  if (e.predicted) return <PredictedEntry e={e} />;
  const title = [
    ...e.details,
    e.frequency != null ? `${e.frequency.toLocaleString()} occurrences of this spelling` : null,
  ].filter(Boolean).join("; ");
  return (
    <span title={title || undefined} style={{ whiteSpace: "nowrap" }}>
      <a
        href={`/word/${encodeURIComponent(e.gurmukhi)}`}
        className="gurmukhi"
        style={{ color: "var(--accent)", textDecoration: "none", fontSize: "1.15rem", fontWeight: e.current ? 700 : 400 }}
      >
        {e.gurmukhi}
      </a>
      {e.doubtful && <sup style={small}>?</sup>}
    </span>
  );
}

function Entries({ entries }: { entries: CellEntry[] }) {
  return (
    <>
      {entries.map((e, i) => (
        <span key={e.gurmukhi}>
          {i > 0 && ", "}
          <Entry e={e} />
        </span>
      ))}
    </>
  );
}

const shown = (c: CellEntry[], showPredicted: boolean) => (showPredicted ? c : c.filter((e) => !e.predicted));
const isEmpty = (s: TableSection, showPredicted: boolean) => s.rows.every((r) => r.cells.every((c) => shown(c, showPredicted).length === 0));

function Section({ s, all, showPredicted }: { s: TableSection; all: boolean; showPredicted: boolean }) {
  if (!all && isEmpty(s, showPredicted)) return null;
  const single = s.columns.length === 1;
  return (
    <div style={{ overflowX: "auto", maxWidth: "100%" }}>
      <table style={{ borderCollapse: "collapse", fontFamily: '"Inter", sans-serif', fontSize: "0.9rem" }}>
        <caption style={{ ...small, textAlign: "left", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", paddingBottom: "0.3rem" }}>
          {s.title}
        </caption>
        {!single && (
          <thead>
            {s.columnGroups && (
              <tr>
                <td style={cellBase} />
                {s.columnGroups.map((g) => (
                  <th key={g.title} scope="colgroup" colSpan={g.span} style={{ ...headCell, textAlign: "center" }}>{g.title}</th>
                ))}
              </tr>
            )}
            <tr>
              <td style={cellBase} />
              {s.columns.map((c, i) => (
                <th key={c} scope="col" style={{ ...headCell, minWidth: "5.5rem" }}>{s.columnTitles[i]}</th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {s.rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" style={{ ...headCell, whiteSpace: "nowrap" }}>{r.label}</th>
              {r.cells.map((entries, i) => (
                <td key={s.columns[i]} style={{ ...cellBase, minWidth: single ? "12rem" : undefined }}>
                  {shown(entries, showPredicted).length === 0 ? <span aria-label="no form recorded" /> : <Entries entries={shown(entries, showPredicted)} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function RulesUsed({ rules }: { rules: RuleRef[] }) {
  if (rules.length === 0) return null;
  return (
    <details style={{ ...small, margin: "0.7rem 0 0", maxWidth: "46rem" }}>
      <summary style={{ cursor: "pointer" }}>Rules behind the predicted forms ({rules.length})</summary>
      <ul style={{ margin: "0.4rem 0 0", paddingLeft: "1.1rem" }}>
        {rules.map((r) => (
          <li key={r.id} data-source={r.source}>
            {r.source === "viakaran" && <strong>Viakaran: </strong>}
            {ruleText(r)}
          </li>
        ))}
      </ul>
    </details>
  );
}

function Lexeme({ t, all, showPredicted }: { t: FormsTable; all: boolean; showPredicted: boolean }) {
  return (
    <div style={{ marginBottom: "1.6rem" }}>
      {t.headword && (
        <p style={{ margin: "0 0 0.7rem" }}>
          <span className="gurmukhi" style={{ fontSize: "1.25rem" }}>{t.headword}</span>
          {t.category && <span style={{ ...small, marginLeft: "0.6rem" }}>{t.category}</span>}
        </p>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1.2rem", alignItems: "flex-start" }}>
        {t.sections.map((s) => <Section key={s.title} s={s} all={all} showPredicted={showPredicted} />)}
      </div>
      {t.extras.map((x) => (
        <p key={x.title} style={{ ...small, margin: "0.7rem 0 0" }}>
          {x.title}: <Entries entries={x.entries} />
        </p>
      ))}
      {showPredicted && <RulesUsed rules={t.rulesUsed} />}
    </div>
  );
}

export default function FormsTables({ models }: { models: FormsTable[] }) {
  const [view, setView] = useState<"encountered" | "all">("encountered");
  const all = view === "all";
  const hasPredicted = models.some((t) => t.rulesUsed.length > 0);
  const [showPredicted, setShowPredicted] = useState(true);
  const btn = (v: "encountered" | "all", label: string) => (
    <button
      type="button"
      aria-pressed={view === v}
      onClick={() => setView(v)}
      style={{
        fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", padding: "0.3rem 0.8rem", cursor: "pointer",
        border: "1px solid var(--accent)", color: view === v ? "#fff" : "var(--accent)",
        background: view === v ? "var(--accent)" : "transparent",
        borderRadius: v === "encountered" ? "999px 0 0 999px" : "0 999px 999px 0",
        marginLeft: v === "all" ? "-1px" : 0,
      }}
    >
      {label}
    </button>
  );

  return (
    <div>
      {hasPredicted && (
        <label style={{ ...small, display: "block", marginBottom: "0.7rem" }}>
          <input type="checkbox" checked={showPredicted} onChange={(ev) => setShowPredicted(ev.target.checked)} style={{ marginRight: "0.4rem" }} />
          Show predicted forms
        </label>
      )}
      {models.some((t) => t.sections.some((s) => isEmpty(s, showPredicted))) && (
        <div role="group" aria-label="Forms view" style={{ marginBottom: "0.9rem" }}>
          {btn("encountered", "Encountered forms")}
          {btn("all", "All slots")}
        </div>
      )}
      {models.map((t) => <Lexeme key={t.lexemeId} t={t} all={all} showPredicted={showPredicted} />)}
      <p style={{ ...small, margin: "0.4rem 0 0", maxWidth: "46rem" }}>
        {hasPredicted && showPredicted
          ? "Forms in plain type are recorded by Shackle. Italic dotted forms are not recorded: they are predicted from the rules of Shackle's Introduction to the Sacred Language of the Sikhs (hover for the rule and page), and the small number is how often that spelling occurs in the corpus. 'a' marks a form extended by analogy, not tabled by Shackle. 'V' marks a form predicted only from Sahib Singh's Gurbani Viakaran, not from Shackle; where both predict a form, the hover cites both. A prediction is a candidate form for the paradigm, not a claim that any line uses it."
          : "Recorded forms only; an empty cell does not mean the form cannot exist."}
        {models.some((t) => t.genderNote) && " Forms not marked feminine are listed as masculine."}
      </p>
    </div>
  );
}
