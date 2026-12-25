"use client";

import { useEffect, useMemo, useRef } from "react";
import { Timeline } from "vis-timeline/standalone";
import "vis-timeline/styles/vis-timeline-graph2d.min.css";
import { buildTimeline, type PeopleGraph, type TimeWindow, type TimelineItem } from "@/lib/people";

// The timeline, in Samvat years: guruships as bands, lives as bars whose fuzzy ends fade out (solid
// where the dates are certain), and other events. Drag to pan, scroll or pinch to zoom; tap a life
// to open the person's who's who. Undated people and events are listed underneath.
//
// vis-timeline draws on a Date axis, so a Samvat position is drawn as if it were that year number
// on the Gregorian axis (Samvat 1723.77 sits at 1723 + 77% of a year). Only the year numbers show:
// no month or day labels, since those would be Gregorian. Positions are nominal; the labels in the
// tooltips are the dates as the sources give them.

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

const YEAR_MS = 365.2425 * 24 * 3600 * 1000;
/** A Samvat position as a point on the timeline's axis. */
function axis(samvat: number): Date {
  const y = Math.floor(samvat);
  const d = new Date(Date.UTC(2000, 0, 1) + (samvat - y) * YEAR_MS);
  d.setUTCFullYear(y);
  return d;
}

export default function TimelineView({ graph, win, onOpen }: { graph: PeopleGraph; win: TimeWindow; onOpen: (slug: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const data = useMemo(() => buildTimeline(graph, win), [graph, win]);

  useEffect(() => {
    if (!box.current) return;
    const min = axis(win.from - 3);
    const max = axis(win.to + 4);
    const items = data.items.map((i) => ({
      id: i.id,
      group: i.group,
      content: i.content,
      title: i.title,
      start: axis(i.start),
      end: i.end != null ? axis(i.end) : undefined,
      type: i.type === "range" ? "range" : "point",
      className: i.className,
      style: i.type === "range" ? barStyle(i) : undefined,
    }));
    const t = new Timeline(box.current, items, data.groups, {
      min, max, start: min, end: max,
      zoomMin: YEAR_MS * 5,
      format: {
        minorLabels: { millisecond: "", second: "", minute: "", hour: "", weekday: "", day: "", week: "", month: "", year: "YYYY" },
        majorLabels: { millisecond: "", second: "", minute: "", hour: "", weekday: "", day: "", week: "", month: "", year: "" },
      },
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
      <p className="people-dim people-axis-note">Samvat (Bikrami) years</p>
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
