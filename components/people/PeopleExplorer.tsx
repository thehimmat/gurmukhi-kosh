"use client";

import dynamic from "next/dynamic";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import type { ClaimRow } from "@/lib/claims";
import { graphExtent, parseWindow, type PeopleGraph, type TimeWindow, type WhosWho } from "@/lib/people";

// The four people views over one shared time window. The window, the view and the who's who person
// live in the URL, so a view can be linked to and the server loads the right person.

const FamilyTree = dynamic(() => import("./FamilyTree"), { ssr: false, loading: () => <Loading /> });
const WhosWhoView = dynamic(() => import("./WhosWhoView"), { ssr: false, loading: () => <Loading /> });
const TimelineView = dynamic(() => import("./TimelineView"), { ssr: false, loading: () => <Loading /> });
const PeopleMap = dynamic(() => import("./PeopleMap"), { ssr: false, loading: () => <Loading /> });

const VIEWS = [
  { id: "tree", label: "Family tree" },
  { id: "who", label: "Who's who" },
  { id: "timeline", label: "Timeline" },
  { id: "map", label: "Map" },
] as const;
type View = (typeof VIEWS)[number]["id"];

function Loading() {
  return <p className="people-loading">Loading…</p>;
}

export function PeopleExplorer({ graph, whosWho, claims = [] }: { graph: PeopleGraph; whosWho: WhosWho | null; claims?: ClaimRow[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const extent = useMemo(() => graphExtent(graph), [graph]);
  const win = parseWindow(new URLSearchParams(params.toString()), extent);
  const view: View = (VIEWS.find((v) => v.id === params.get("view"))?.id ?? "tree") as View;
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());

  const go = useCallback(
    (patch: Record<string, string | null>, scroll = false) => {
      const next = new URLSearchParams(params.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v === null) next.delete(k);
        else next.set(k, v);
      }
      router.replace(`${pathname}?${next.toString()}`, { scroll });
    },
    [params, pathname, router],
  );

  const setWindow = (w: TimeWindow) =>
    go({
      from: w.from === extent.from ? null : String(w.from),
      to: w.to === extent.to ? null : String(w.to),
      undated: w.showUndated ? null : "0",
    });
  const openWho = (slug: string) => go({ view: "who", who: slug });
  const toggleCollapse = (slug: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (n.has(slug)) n.delete(slug);
      else n.add(slug);
      return n;
    });

  return (
    <div className="people">
      <div className="people-bar">
        <nav className="people-tabs" aria-label="Views">
          {VIEWS.map((v) => (
            <button key={v.id} type="button" aria-pressed={view === v.id} onClick={() => go({ view: v.id === "tree" ? null : v.id })}>
              {v.label}
            </button>
          ))}
        </nav>
        <WindowControl extent={extent} value={win} onChange={setWindow} />
      </div>
      <div className="people-stage">
        {view === "tree" && <FamilyTree graph={graph} win={win} collapsed={collapsed} onToggle={toggleCollapse} onOpen={openWho} />}
        {view === "who" && <WhosWhoView graph={graph} who={whosWho} claims={claims} win={win} onOpen={openWho} />}
        {view === "timeline" && <TimelineView graph={graph} win={win} onOpen={openWho} />}
        {view === "map" && <PeopleMap graph={graph} win={win} />}
      </div>
    </div>
  );
}

/** From and to years (sliders plus numbers) and the undated toggle. */
function WindowControl({ extent, value, onChange }: {
  extent: { from: number; to: number }; value: TimeWindow; onChange: (w: TimeWindow) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [synced, setSynced] = useState(value);
  if (synced.from !== value.from || synced.to !== value.to || synced.showUndated !== value.showUndated) {
    setSynced(value);
    setDraft(value);
  }
  const commit = (w: TimeWindow) => {
    const from = Math.min(w.from, w.to);
    const to = Math.max(w.from, w.to);
    onChange({ ...w, from, to });
  };
  const clamp = (n: number) => Math.max(extent.from, Math.min(extent.to, Math.round(n)));
  return (
    <fieldset className="people-window">
      <legend>Time window (Samvat)</legend>
      <label>
        From
        <input type="number" min={extent.from} max={extent.to} value={draft.from}
          onChange={(e) => setDraft({ ...draft, from: Number(e.target.value) })}
          onBlur={() => commit({ ...draft, from: clamp(draft.from) })} />
      </label>
      <div className="people-window-range">
        <input type="range" aria-label="From year" min={extent.from} max={extent.to} value={draft.from}
          onChange={(e) => setDraft({ ...draft, from: Math.min(Number(e.target.value), draft.to) })}
          onPointerUp={() => commit(draft)} onKeyUp={() => commit(draft)} />
        <input type="range" aria-label="To year" min={extent.from} max={extent.to} value={draft.to}
          onChange={(e) => setDraft({ ...draft, to: Math.max(Number(e.target.value), draft.from) })}
          onPointerUp={() => commit(draft)} onKeyUp={() => commit(draft)} />
      </div>
      <label>
        To
        <input type="number" min={extent.from} max={extent.to} value={draft.to}
          onChange={(e) => setDraft({ ...draft, to: Number(e.target.value) })}
          onBlur={() => commit({ ...draft, to: clamp(draft.to) })} />
      </label>
      <label className="people-undated">
        <input type="checkbox" checked={value.showUndated} onChange={(e) => commit({ ...draft, showUndated: e.target.checked })} />
        Show undated
      </label>
    </fieldset>
  );
}
