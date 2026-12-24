"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type cytoscape from "cytoscape";
import { buildTree, type PeopleGraph, type TimeWindow } from "@/lib/people";
import { cy as cytoscapeLib, STYLE } from "./cy";

// The family tree: the Gurus' family as the main tree (a dot per union, so a person with several
// spouses has several dots, and each child hangs off the one it came from), with associates in side
// clusters to the right, joined by dashed lines when "Associates" is ticked (off by default, so the
// tree stays a family tree). Tap a person for their card; collapse hides
// everyone below them. Scroll or pinch to zoom.

export default function FamilyTree({ graph, win, collapsed, onToggle, onOpen }: {
  graph: PeopleGraph; win: TimeWindow; collapsed: Set<string>;
  onToggle: (slug: string) => void; onOpen: (slug: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const inst = useRef<cytoscape.Core | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [associations, setAssociations] = useState(false);
  const tree = useMemo(() => buildTree(graph, win, collapsed, { associations }), [graph, win, collapsed, associations]);

  useEffect(() => {
    if (!box.current) return;
    const cytoscape = cytoscapeLib();
    const c = cytoscape({ container: box.current, elements: tree.elements, style: STYLE, wheelSensitivity: 0.3, minZoom: 0.15, maxZoom: 3 });
    inst.current = c;

    // main tree: dagre on the kin edges only (buildTree tags each node with its group)
    const inGroup = (group: string) => c.nodes().filter((n) => n.data("group") === group);
    const kin = (nodes: cytoscape.NodeCollection) => nodes.union(nodes.edgesWith(nodes).filter((e) => !e.hasClass("association")));
    const dagreOpts = { name: "dagre", rankDir: "TB", nodeSep: 18, rankSep: 46, edgeSep: 8, animate: false, fit: false } as cytoscape.LayoutOptions;
    const mainNodes = inGroup("main");
    kin(mainNodes).layout(dagreOpts).run();
    const bb = mainNodes.length ? mainNodes.boundingBox() : { x1: 0, x2: 0, y1: 0, y2: 0, w: 0, h: 0 };

    // side clusters, stacked to the right, each level with the person it links to
    let x = bb.x2 + 140;
    let lastBottom = -Infinity;
    for (const [i, cluster] of tree.clusters.entries()) {
      const nodes = inGroup(`cluster:${i}`);
      if (!nodes.length) continue;
      kin(nodes).layout(dagreOpts).run();
      const cb = nodes.boundingBox();
      const anchor = cluster.anchor ? c.getElementById(cluster.anchor) : null;
      const wantTop = anchor && anchor.nonempty() ? anchor.position("y") - cb.h / 2 : bb.y1;
      const top = Math.max(wantTop, lastBottom + 40);
      nodes.shift({ x: x - cb.x1, y: top - cb.y1 });
      lastBottom = top + cb.h;
      if (lastBottom > bb.y2 + 600) {
        x += 220;
        lastBottom = -Infinity;
      }
    }
    c.fit(undefined, 24);
    // on a small screen the whole tree is too small to read: start at a legible zoom, at the top
    const MIN_START_ZOOM = 0.6;
    if (c.zoom() < MIN_START_ZOOM) {
      const top = mainNodes.filter(".person").sort((a, b) => (a as cytoscape.NodeSingular).position("y") - (b as cytoscape.NodeSingular).position("y")).first() as cytoscape.NodeSingular;
      c.zoom(MIN_START_ZOOM);
      if (top.nonempty()) c.pan({ x: c.width() / 2 - top.position("x") * MIN_START_ZOOM, y: 40 - top.boundingBox().y1 * MIN_START_ZOOM });
    }

    c.on("tap", "node.person", (e) => setPicked(e.target.id()));
    c.on("tap", (e) => {
      if (e.target === c) setPicked(null);
    });
    return () => {
      c.destroy();
      inst.current = null;
    };
  }, [tree]);

  const person = picked ? graph.people.find((p) => p.slug === picked) : null;
  const hasChildren = picked ? graph.unions.some((u) => u.members.some((m) => m.slug === picked) && u.children.length) : false;

  return (
    <div className="people-canvas-wrap">
      <div ref={box} className="people-canvas" role="img" aria-label="Family tree" />
      <div className="people-canvas-tools">
        <label className="people-canvas-toggle">
          <input type="checkbox" checked={associations} onChange={(e) => setAssociations(e.target.checked)} /> Associates
        </label>
        <button type="button" onClick={() => inst.current?.fit(undefined, 24)}>Fit</button>
        <button type="button" onClick={() => inst.current?.zoom({ level: (inst.current.zoom() ?? 1) * 1.25, renderedPosition: { x: (box.current?.clientWidth ?? 0) / 2, y: (box.current?.clientHeight ?? 0) / 2 } })}>+</button>
        <button type="button" onClick={() => inst.current?.zoom({ level: (inst.current.zoom() ?? 1) / 1.25, renderedPosition: { x: (box.current?.clientWidth ?? 0) / 2, y: (box.current?.clientHeight ?? 0) / 2 } })}>−</button>
      </div>
      <Legend associations={associations} />
      {person && (
        <div className="people-pick">
          <strong>{person.label}</strong>
          {person.translit && <span> · {person.translit}</span>}
          <div className="people-pick-actions">
            <button type="button" onClick={() => onOpen(person.slug)}>Who&apos;s who</button>
            {(hasChildren || collapsed.has(person.slug)) && (
              <button type="button" onClick={() => onToggle(person.slug)}>
                {collapsed.has(person.slug) ? "Expand" : "Collapse"} descendants
              </button>
            )}
            <button type="button" onClick={() => setPicked(null)} aria-label="Close">×</button>
          </div>
        </div>
      )}
    </div>
  );
}

function Legend({ associations }: { associations: boolean }) {
  return (
    <ul className="people-legend">
      <li><span className="lg lg-guru" /> Guru</li>
      <li><span className="lg lg-union" /> union (a marriage)</li>
      <li><span className="lg lg-unknown">?</span> partner not named</li>
      {associations && <li><span className="lg lg-dashed" /> association</li>}
      <li><span className="lg lg-faded" /> outside window</li>
      <li><span className="lg lg-undated" /> undated</li>
    </ul>
  );
}
