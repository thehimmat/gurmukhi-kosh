"use client";

import { useEffect, useMemo, useRef } from "react";
import type cytoscape from "cytoscape";
import { buildNetwork, windowState, type PeopleGraph, type TimeWindow, type WhosWho } from "@/lib/people";
import { cy as cytoscapeLib, STYLE } from "./cy";

// Who's who: one person's card (names, dates, family by union, associations, events, the passages
// that mention them) beside their network one step out. Tap a neighbour to move to them.

const yr = (d: string | null | undefined) => (d ? d.slice(0, 4) : "?");
const span = (a: string | null | undefined, b: string | null | undefined) => (yr(a) === yr(b) || !b ? yr(a) : `${yr(a)}–${yr(b)}`);

export default function WhosWhoView({ graph, who, win, onOpen }: {
  graph: PeopleGraph; who: WhosWho | null; win: TimeWindow; onOpen: (slug: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const elements = useMemo(() => (who ? buildNetwork(who, graph, win) : []), [who, graph, win]);

  useEffect(() => {
    if (!box.current || !who) return;
    const cytoscape = cytoscapeLib();
    const c = cytoscape({ container: box.current, elements, style: STYLE, wheelSensitivity: 0.3, minZoom: 0.2, maxZoom: 3 });
    const me = who.person.slug;
    c.layout({
      name: "concentric", minNodeSpacing: 18, animate: false,
      concentric: (n: { id: () => string }) => (n.id() === me ? 2 : 1), levelWidth: () => 1,
    } as cytoscape.LayoutOptions).run();
    c.fit(undefined, 20);
    c.on("tap", "node", (e) => {
      const id = e.target.id();
      if (id !== me && graph.people.some((p) => p.slug === id)) onOpen(id);
    });
    return () => c.destroy();
  }, [elements, who, graph, onOpen]);

  const people = [...graph.people].sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className="people-who">
      <aside className="people-card">
        <label className="people-select">
          Person
          <select value={who?.person.slug ?? ""} onChange={(e) => onOpen(e.target.value)}>
            {people.map((p) => (
              <option key={p.slug} value={p.slug}>{p.label}{p.translit ? ` (${p.translit})` : ""}</option>
            ))}
          </select>
        </label>
        {!who ? (
          <p>No one by that name in the graph.</p>
        ) : (
          <Card who={who} win={win} onOpen={onOpen} />
        )}
      </aside>
      <div className="people-canvas-wrap">
        <div ref={box} className="people-canvas" role="img" aria-label="Network one step out" />
      </div>
    </div>
  );
}

function Card({ who, win, onOpen }: { who: WhosWho; win: TimeWindow; onOpen: (slug: string) => void }) {
  const link = (slug: string, label: string) => (
    <button type="button" className="people-link" onClick={() => onOpen(slug)}>{label}</button>
  );
  const ls = who.lifespan;
  const others = who.person.labels.filter((l) => l.kind !== "preferred");
  const status = who.person.review_status === "approved" ? "approved" : who.person.review_status.replace("_", " ");
  return (
    <div>
      <h2 className="people-name">{who.person.label}</h2>
      <p className="people-meta">
        {others.map((l) => l.label).join(" · ")}
        {others.length ? <br /> : null}
        {ls ? <>Born {span(ls.earliest, ls.birth_latest)} · died {span(ls.death_earliest, ls.latest)}</> : "No dates yet"}
        {ls && windowState(ls.earliest, ls.latest, win) === "out" && <em> (outside the window)</em>}
        <br />
        <span className={`people-status ${who.person.review_status}`}>{status}</span>
      </p>
      {who.person.notes && <p className="people-note">{who.person.notes}</p>}

      {who.parents.length > 0 && (
        <section>
          <h3>Parents</h3>
          {who.parents.map((u) => (
            <p key={u.id}>
              {u.members.length ? u.members.map((m, i) => <span key={m.slug}>{i ? " + " : ""}{link(m.slug, m.label)}</span>) : "?"}
              {u.is_placeholder && <em> (a parent shared, not named)</em>}
            </p>
          ))}
        </section>
      )}
      {who.unions.length > 0 && (
        <section>
          <h3>Unions</h3>
          {who.unions.map((u) => (
            <div key={u.id} className="people-union">
              <p>
                with {u.partners.length ? u.partners.map((p, i) => <span key={p.slug}>{i ? ", " : ""}{link(p.slug, p.label)}</span>) : <em>partner not named</em>}
                {u.dates.length > 0 && <span className="people-dim"> · {u.dates.map((d) => d.edtf).join(", ")}</span>}
              </p>
              {u.children.length > 0 && (
                <p className="people-children">children: {u.children.map((c, i) => <span key={c.slug}>{i ? ", " : ""}{link(c.slug, c.label)}</span>)}</p>
              )}
            </div>
          ))}
        </section>
      )}
      {who.siblings.length > 0 && (
        <section>
          <h3>Siblings</h3>
          <p>{who.siblings.map((s, i) => <span key={s.slug}>{i ? ", " : ""}{link(s.slug, s.label)} <span className="people-dim">({s.kind === "unknown" ? "full or half unknown" : s.kind})</span></span>)}</p>
        </section>
      )}
      {who.associations.length > 0 && (
        <section>
          <h3>Associations</h3>
          <ul>
            {who.associations.map((a) => (
              <li key={`${a.type}:${a.direction}:${a.slug}`}>
                {a.direction === "out" ? <>{a.type.replace("_", " ")} {link(a.slug, a.label)}</> : <>{link(a.slug, a.label)} {a.type.replace("_", " ")} them</>}
                {a.sources > 1 && <span className="people-dim"> · {a.sources} sources</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      {who.events.length > 0 && (
        <section>
          <h3>Events</h3>
          <ul>
            {who.events.map((e) => (
              <li key={`${e.slug}:${e.role}`} className={windowState(e.earliest, e.latest, win) === "out" ? "people-out" : ""}>
                {span(e.earliest, e.latest)} · {e.label}
                {e.place && <span className="people-dim"> · {e.place.label}</span>}
                {e.role !== "subject" && <span className="people-dim"> · {e.role}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h3>Passages ({who.passages.length})</h3>
        {who.passages.length === 0 ? (
          <p className="people-dim">None tagged yet.</p>
        ) : (
          <ul>
            {who.passages.slice(0, 8).map((p) => (
              <li key={p.passage_id}><span className="people-dim">{p.title}:</span> {p.text.slice(0, 140)}{p.text.length > 140 ? "…" : ""}</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
