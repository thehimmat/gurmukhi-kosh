"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { audioAt, conflicts, FAMILIES, groupClaims, type ClaimGroup, type ClaimRow } from "@/lib/claims";
import type { PeopleGraph } from "@/lib/people";
import { curateClaim, mergeConcept } from "@/app/admin/people/actions";

// Claims and sources, at the foot of the who's-who card: each thing the graph says about this person,
// with chips for the kinds of source behind it (the Suraj Prakash verse, Vir Singh, the podcast, a
// curator). Open one to see each source's passage, play the podcast at that second, and approve or
// reject that source's row. Where sources disagree (two sets of parents) a note says so at the top.
// Merging this person into another is at the bottom.

const LABEL = Object.fromEntries(FAMILIES.map((f) => [f.family, f.label]));
const KIND_TITLE: Record<string, string> = {
  parents: "Parents", spouse: "Partners", relation: "Associations", event: "Events", name: "Names",
};

export function ClaimsPanel({ slug, rows, graph }: { slug: string; rows: ClaimRow[]; graph: PeopleGraph }) {
  const groups = useMemo(() => groupClaims(rows), [rows]);
  const clashes = useMemo(() => conflicts(groups), [groups]);
  const [showRejected, setShowRejected] = useState(false);
  const shown = groups.filter((g) => showRejected || !g.rejected);
  const kinds = [...new Set(shown.map((g) => g.kind))];

  return (
    <section className="people-claims">
      <h3>Claims and sources ({groups.filter((g) => !g.rejected).length})</h3>
      {clashes.map((c) => <p key={c.kind} className="people-conflict" role="note">{c.text}</p>)}
      {groups.length === 0 && <p className="people-dim">No claims yet.</p>}
      {kinds.map((k) => (
        <div key={k}>
          <h4>{KIND_TITLE[k] ?? k}</h4>
          <ul>{shown.filter((g) => g.kind === k).map((g) => <Group key={g.key} g={g} conflict={clashes.some((c) => c.groups.includes(g.key))} />)}</ul>
        </div>
      ))}
      {groups.some((g) => g.rejected) && (
        <label className="people-dim"><input type="checkbox" checked={showRejected} onChange={(e) => setShowRejected(e.target.checked)} /> Show rejected</label>
      )}
      <Merge slug={slug} graph={graph} />
    </section>
  );
}

function Group({ g, conflict }: { g: ClaimGroup; conflict: boolean }) {
  return (
    <li className={`people-claim${g.rejected ? " rejected" : ""}${conflict ? " conflict" : ""}`}>
      <details>
        <summary>
          <span>{g.kind === "parents" ? g.otherLabel : g.kind === "name" ? `${g.otherLabel} (${g.relation})` : `${g.relation} ${g.otherLabel}`}</span>
          <span className="people-chips">
            {g.families.map((f) => <span key={f} className={`people-chip ${f}`}>{LABEL[f] ?? f}</span>)}
          </span>
        </summary>
        <ul className="people-claim-rows">{g.rows.map((r) => <Row key={`${r.table}:${r.id}`} r={r} />)}</ul>
      </details>
    </li>
  );
}

function Row({ r }: { r: ClaimRow }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [status, setStatus] = useState(r.review_status);
  const [error, setError] = useState<string | null>(null);
  const act = (action: string) => start(async () => {
    setError(null);
    try {
      setStatus(await curateClaim(r.table, r.id, action));
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save");
    }
  });
  const audio = audioAt(r);
  return (
    <li className={status === "rejected" ? "rejected" : ""}>
      <div className="people-claim-source">
        <span className={`people-chip ${r.family}`}>{LABEL[r.family] ?? r.family}</span>
        <span>{r.source_title ?? r.source_id ?? "no source"}{r.verse != null ? `, verse ${r.verse}` : ""}</span>
        <span className={`people-status ${status}`}>{status.replace("_", " ")}</span>
      </div>
      {r.excerpt && <p className="people-claim-excerpt">{r.excerpt}{r.excerpt.length >= 240 ? "…" : ""}</p>}
      {r.notes && <p className="people-dim">{r.notes}</p>}
      <div className="people-claim-actions">
        {audio && <audio controls preload="none" src={audio} aria-label="Play this passage" />}
        {status !== "approved" && <button type="button" disabled={pending} onClick={() => act("approve")}>Approve</button>}
        {status !== "rejected" && <button type="button" disabled={pending} onClick={() => act("reject")}>Reject</button>}
        {status !== "unreviewed" && <button type="button" disabled={pending} onClick={() => act("restore")}>Undo</button>}
        {error && <span className="people-error" role="alert">{error}</span>}
      </div>
    </li>
  );
}

function Merge({ slug, graph }: { slug: string; graph: PeopleGraph }) {
  const router = useRouter();
  const [into, setInto] = useState("");
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const me = graph.people.find((p) => p.slug === slug);
  const others = graph.people.filter((p) => p.slug !== slug).sort((a, b) => a.label.localeCompare(b.label));
  const go = () => {
    const target = graph.people.find((p) => p.slug === into);
    if (!target || !window.confirm(`Merge ${me?.label ?? slug} into ${target.label}? Every claim moves to ${target.label}.`)) return;
    start(async () => {
      setError(null);
      try {
        await mergeConcept(slug, into);
        const url = new URL(window.location.href);
        url.searchParams.set("who", into);
        router.push(url.pathname + url.search);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Couldn't merge");
      }
    });
  };
  return (
    <details className="people-merge">
      <summary>Same person as someone else?</summary>
      <label>
        Merge into{" "}
        <select value={into} onChange={(e) => setInto(e.target.value)}>
          <option value="">choose…</option>
          {others.map((p) => <option key={p.slug} value={p.slug}>{p.label}{p.translit ? ` (${p.translit})` : ""}</option>)}
        </select>
      </label>{" "}
      <button type="button" disabled={!into || pending} onClick={go}>Merge</button>
      {error && <span className="people-error" role="alert"> {error}</span>}
    </details>
  );
}
