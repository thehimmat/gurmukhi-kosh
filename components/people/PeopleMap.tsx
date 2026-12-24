"use client";

import { useEffect, useMemo, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { buildMap, type PeopleGraph, type TimeWindow } from "@/lib/people";

// The map: each place with events in the time window, its events listed on tap. Places whose only
// events are undated show faded (or not, with "Show undated" off). Markers are HTML, so Gurmukhi
// names render in the page's own fonts. Basemap: OpenFreeMap (free, no key).

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export default function PeopleMap({ graph, win }: { graph: PeopleGraph; win: TimeWindow }) {
  const box = useRef<HTMLDivElement>(null);
  const data = useMemo(() => buildMap(graph, win), [graph, win]);

  useEffect(() => {
    if (!box.current) return;
    const map = new maplibregl.Map({
      container: box.current,
      style: STYLE_URL,
      center: [75.5, 30.5],
      zoom: 5,
      attributionControl: { compact: true },
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
    const markers: maplibregl.Marker[] = [];
    for (const f of data.features) {
      const p = f.properties;
      const el = document.createElement("button");
      el.type = "button";
      el.className = `people-marker ${p.state}${p.kind ? ` ${p.kind}` : ""}`;
      el.innerHTML = `<span class="people-marker-dot"></span><span class="people-marker-label">${esc(p.label)}</span>`;
      const events = p.events.length
        ? `<ul>${p.events.map((e) => `<li>${esc(e.date_label ?? "undated")} · ${esc(e.label)}</li>`).join("")}</ul>`
        : `<p><em>No dated events here yet.</em></p>`;
      const names = [p.modern_name, ...p.former].filter(Boolean).map((n) => esc(n!)).join(" · ");
      const unsure = p.precision === "uncertain" ? `<div class="people-dim">Which place this is is uncertain</div>` : "";
      const within = p.within ? data.features.find((x) => x.properties.slug === p.within)?.properties.label ?? null : null;
      const kindLine = p.kind === "region" ? `<div class="people-dim">Region</div>`
        : within ? `<div class="people-dim">In ${esc(within)}</div>` : "";
      const popup = new maplibregl.Popup({ offset: 12, maxWidth: "300px" }).setHTML(
        `<div class="people-popup"><strong>${esc(p.label)}</strong>${names ? `<div class="people-dim">${names}</div>` : ""}${kindLine}${unsure}${events}</div>`,
      );
      markers.push(new maplibregl.Marker({ element: el, anchor: "left" }).setLngLat(f.geometry.coordinates).setPopup(popup).addTo(map));
    }
    if (data.features.length) {
      const b = new maplibregl.LngLatBounds();
      for (const f of data.features) b.extend(f.geometry.coordinates);
      map.fitBounds(b, { padding: { top: 40, bottom: 40, left: 40, right: 120 }, maxZoom: 8, duration: 0 });
    }
    return () => {
      for (const m of markers) m.remove();
      map.remove();
    };
  }, [data]);

  return (
    <div className="people-map">
      <div ref={box} className="people-map-box" />
      {data.unplaced.length > 0 && (
        <p className="people-dim people-unplaced">Not on the map yet (no coordinates): {data.unplaced.map((u) => u.label).join(" · ")}</p>
      )}
    </div>
  );
}
