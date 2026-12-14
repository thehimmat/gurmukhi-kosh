"use client";

import { useState } from "react";
import type { CellEntry, FormsTableModel, TableSection } from "@/lib/forms-table";

// Forms table (#455). Two views of one model: "Encountered" hides slots the
// source records nothing for; "All slots" shows the whole layout with the empty
// ones marked. Neither view predicts forms nobody recorded.

const small = { fontFamily: '"Inter", sans-serif', fontSize: "0.78rem", color: "var(--text-secondary)" } as const;
const cellBase = { padding: "0.4rem 0.7rem", borderBottom: "1px solid var(--border, #e6dfd2)", verticalAlign: "top" } as const;

function Entry({ e }: { e: CellEntry }) {
  const title = [
    e.frequency != null ? `${e.frequency.toLocaleString()} occurrences of this spelling, all corpora` : null,
    ...e.notes,
  ].filter(Boolean).join("; ");
  return (
    <span title={title || undefined} style={{ whiteSpace: "nowrap" }}>
      <a
        href={`/word/${encodeURIComponent(e.gurmukhi)}`}
        className="gurmukhi"
        style={{ color: "var(--accent)", textDecoration: "none", fontSize: "1.1rem", fontWeight: e.current ? 700 : 400 }}
      >
        {e.gurmukhi}
      </a>
      {e.notes.length > 0 && <span style={{ ...small, fontSize: "0.7rem", marginLeft: "0.25rem" }}>({e.notes.join(", ")})</span>}
    </span>
  );
}

function Cell({ entries }: { entries: CellEntry[] }) {
  if (entries.length === 0) return <span style={{ ...small, opacity: 0.55 }} aria-label="no form recorded">·</span>;
  return (
    <>
      {entries.map((e, i) => (
        <span key={`${e.gurmukhi}-${e.notes.join("|")}`}>
          {i > 0 && ", "}
          <Entry e={e} />
        </span>
      ))}
    </>
  );
}

function Section({ s, all }: { s: TableSection; all: boolean }) {
  const colUsed = s.columns.map((_, ci) => s.rows.some((r) => r.cells[ci].length > 0));
  const cols = s.columns.map((_, ci) => ci).filter((ci) => all || colUsed[ci]);
  const rows = s.rows.filter((r) => all || r.cells.some((c) => c.length > 0));
  if (rows.length === 0 || cols.length === 0) return null;
  const showHead = !(s.columns.length === 1 && s.columns[0] === "Forms");
  return (
    <div style={{ overflowX: "auto", marginBottom: "1.2rem" }}>
      <table style={{ borderCollapse: "collapse", fontFamily: '"Inter", sans-serif', fontSize: "0.9rem", minWidth: "min(100%, 28rem)" }}>
        <caption style={{ ...small, textAlign: "left", fontWeight: 600, letterSpacing: "0.04em", textTransform: "uppercase", paddingBottom: "0.3rem" }}>
          {s.title}
        </caption>
        {showHead && (
          <thead>
            <tr>
              <th style={{ ...cellBase, textAlign: "left" }} />
              {cols.map((ci) => (
                <th key={s.columns[ci]} scope="col" title={s.columns[ci]} style={{ ...cellBase, ...small, textAlign: "left", fontWeight: 600 }}>
                  {s.columnTitles[ci]}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((r) => (
            <tr key={r.label}>
              <th scope="row" style={{ ...cellBase, ...small, textAlign: "left", fontWeight: 600, whiteSpace: "nowrap" }}>{r.label}</th>
              {cols.map((ci) => (
                <td key={s.columns[ci]} style={cellBase}>
                  <Cell entries={r.cells[ci]} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function FormsTable({ model }: { model: FormsTableModel }) {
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
      <div role="group" aria-label="Forms view" style={{ marginBottom: "0.9rem" }}>
        {btn("encountered", "Encountered forms")}
        {btn("all", "All slots")}
      </div>

      {model.stem.length > 0 && (
        <p style={{ ...small, margin: "0 0 0.8rem" }}>
          Stem (headword):{" "}
          {model.stem.map((e, i) => (
            <span key={e.gurmukhi}>{i > 0 && ", "}<Entry e={e} /></span>
          ))}
        </p>
      )}

      {model.sections.map((s) => <Section key={s.title} s={s} all={all} />)}

      {model.unlabelled.length > 0 && (
        <p style={{ ...small, margin: "0 0 0.5rem" }}>
          Given without a grammatical label:{" "}
          {model.unlabelled.map((e, i) => (
            <span key={`${e.gurmukhi}-${e.notes.join("|")}`}>{i > 0 && ", "}<Entry e={e} /></span>
          ))}
        </p>
      )}
      {model.other.length > 0 && (
        <p style={{ ...small, margin: "0 0 0.5rem" }}>
          Labels not placed in the grid:{" "}
          {model.other.map((e, i) => (
            <span key={`${e.gurmukhi}-${e.label}`}>
              {i > 0 && "; "}
              <Entry e={e} /> <span style={{ ...small, fontSize: "0.7rem" }}>{e.label}</span>
            </span>
          ))}
        </p>
      )}

      <p style={{ ...small, margin: "0.8rem 0 0", maxWidth: "46rem" }}>
        {all
          ? "Every slot of the layout, filled where a source records a form. An empty slot only means no recorded form; it does not say the form cannot exist. Forms are not predicted for empty slots."
          : "Forms recorded by a source (such as Shackle’s Guru Nanak Glossary), not a complete paradigm and not every form found in the corpus."}{" "}
        Forms in one cell carry the same grammatical label; that does not mean they are interchangeable. Hover a form for its corpus count.
      </p>
    </div>
  );
}
