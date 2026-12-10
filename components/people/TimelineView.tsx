"use client";

import { useEffect, useMemo, useRef } from "react";
import { Timeline } from "vis-timeline/standalone";
import "vis-timeline/styles/vis-timeline-graph2d.min.css";
import { buildTimeline, type PeopleGraph, type TimeWindow, type TimelineItem } from "@/lib/people";

// The timeline: guruships as bands, lives as bars whose fuzzy ends fade out (solid where the dates
// are certain), and other events. Drag to pan, scroll or pinch to zoom; tap a life to open the
// person's who's who. Undated people and events are listed underneath.

const COLOURS: Record<TimelineItem["group"], string> = { guruship: "92, 61, 46", life: "92, 83, 77", event: "120, 110, 100" };

/** A bar's background: faded where its dates are uncertain, solid in between. */
function barStyle(i: TimelineItem): string {
  const c = COLOURS[i.group];
  const a = (x: number) => `rgba(${c}, ${x})`;
  const solid = i.group === "guruship" ? 0.85 : 0.6;
  const faint = 0.08;
  const s = Math.round(i.fade.start * 100);
  const e = Math.round(100 - i.fade.end * 100);
  const end = i.open === "end" ? "rgba(255,255,255,0)" : a(faint);
  const start = i.open === "start" ? "rgba(255,255,255,0)" : a(faint);
  if (s >= e) return `background: linear-gradient(to right, ${start}, ${a(solid * 0.6)} 50%, ${end}); border-color: transparent;`;
  return `background: linear-gradient(to right, ${start} 0%, ${a(solid)} ${s}%, ${a(solid)} ${e}%, ${end} 100%); border-color: transparent;`;
}

export default function TimelineView({ graph, win, onOpen }: { graph: PeopleGraph; win: TimeWindow; onOpen: (slug: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const data = useMemo(() => buildTimeline(graph, win), [graph, win]);

  useEffect(() => {
    if (!box.current) return;
    const min = new Date(Date.UTC(win.from - 5, 0, 1));
    const max = new Date(Date.UTC(win.to + 5, 11, 31));
    const items = data.items.map((i) => ({
      id: i.id,
      group: i.group,
      content: i.content,
      title: i.title,
      start: i.start,
      end: i.end ?? undefined,
      type: i.type === "range" ? "range" : "point",
      className: i.className,
      style: i.type === "range" ? barStyle(i) : undefined,
    }));
    const t = new Timeline(box.current, items, data.groups, {
      min, max, start: min, end: max,
      zoomMin: 1000 * 60 * 60 * 24 * 365 * 3,
      stack: true,
      orientation: { axis: "top" },
      margin: { item: { horizontal: 2, vertical: 4 } },
      tooltip: { followMouse: true },
      showCurrentTime: false,
      groupHeightMode: "auto",
    });
    t.on("select", ({ items: picked }: { items: string[] }) => {
      const id = picked[0];
      if (id?.startsWith("life:")) onOpen(id.slice(5));
    });
    return () => t.destroy();
  }, [data, win, onOpen]);

  return (
    <div className="people-timeline">
      <div ref={box} className="people-timeline-box" />
      {data.undated.length > 0 && (
        <div className="people-undated-list">
          <h3>Undated ({data.undated.length})</h3>
          <p>
            {data.undated.map((u, i) => (
              <span key={u.slug}>
                {i ? " · " : ""}
                {u.kind === "person" ? (
                  <button type="button" className="people-link" onClick={() => onOpen(u.slug)}>{u.label}</button>
                ) : (
                  u.label
                )}
              </span>
            ))}
          </p>
        </div>
      )}
    </div>
  );
}
