"use client";

import { useState } from "react";
import type { CellEntry, FormsTable, TableSection } from "@/lib/forms-table";

// Forms tables (#455). A table always shows its whole paradigm, blanks included.
// The toggle only adds or drops tables with nothing recorded at all (a tense, say).
// Neither view predicts forms nobody recorded.

const small = { fontFamily: '"Inter", sans-serif', fontSize: "0.78rem", color: "var(--text-secondary)" } as const;
const cellBase = { padding: "0.4rem 0.7rem", border: "1px solid var(--border, #e6dfd2)", verticalAlign: "top", textAlign: "left" } as const;
const headCell = { ...cellBase, ...small, fontWeight: 600 } as const;

function Entry({ e }: { e: CellEntry }) {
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

const isEmpty = (s: TableSection) => s.rows.every((r) => r.cells.every((c) => c.length === 0));

function Section({ s, all }: { s: TableSection; all: boolean }) {
  if (!all && isEmpty(s)) return null;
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
                  {entries.length === 0 ? <span aria-label="no form recorded" /> : <Entries entries={entries} />}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Lexeme({ t, all }: { t: FormsTable; all: boolean }) {
  return (
    <div style={{ marginBottom: "1.6rem" }}>
      {t.headword && (
        <p style={{ margin: "0 0 0.7rem" }}>
          <span className="gurmukhi" style={{ fontSize: "1.25rem" }}>{t.headword}</span>
          {t.category && <span style={{ ...small, marginLeft: "0.6rem" }}>{t.category}</span>}
        </p>
      )}
      <div style={{ display: "flex", flexWrap: "wrap", gap: "1.2rem", alignItems: "flex-start" }}>
        {t.sections.map((s) => <Section key={s.title} s={s} all={all} />)}
      </div>
      {t.extras.map((x) => (
        <p key={x.title} style={{ ...small, margin: "0.7rem 0 0" }}>
          {x.title}: <Entries entries={x.entries} />
        </p>
      ))}
    </div>
  );
}

export default function FormsTables({ models }: { models: FormsTable[] }) {
  const [view, setView] = useState<"encountered" | "all">("encountered");
  const all = view === "all";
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
      {models.some((t) => t.sections.some(isEmpty)) && (
        <div role="group" aria-label="Forms view" style={{ marginBottom: "0.9rem" }}>
          {btn("encountered", "Encountered forms")}
          {btn("all", "All slots")}
        </div>
      )}
      {models.map((t) => <Lexeme key={t.lexemeId} t={t} all={all} />)}
      <p style={{ ...small, margin: "0.4rem 0 0", maxWidth: "46rem" }}>
        Recorded forms only; an empty cell does not mean the form cannot exist.
        {models.some((t) => t.genderNote) && " Forms not marked feminine are listed as masculine."}
      </p>
    </div>
  );
}
