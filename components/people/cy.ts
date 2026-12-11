import cytoscape from "cytoscape";
import dagre from "cytoscape-dagre";

// Shared Cytoscape setup for the family tree and the who's who network: plain, neutral styling
// (to be restyled later). Faded = outside the time window; dashed outline = undated.

let registered = false;
export function cy(): typeof cytoscape {
  if (!registered) {
    cytoscape.use(dagre);
    registered = true;
  }
  return cytoscape;
}

const FONT = '"Noto Sans Gurmukhi", "Inter", sans-serif';

export const STYLE: cytoscape.StylesheetJson = [
  {
    selector: "node[kind = 'person'], node.partner, node.child, node.parent, node.sibling, node.associate, node.concept, node.center",
    style: {
      shape: "round-rectangle",
      width: 132,
      height: 46,
      "background-color": "#ffffff",
      "border-width": 1,
      "border-color": "#8a8079",
      label: (n: cytoscape.NodeSingular) => [n.data("label"), n.data("sub")].filter(Boolean).join("\n"),
      "text-wrap": "wrap",
      "text-max-width": "124px",
      "text-valign": "center",
      "text-halign": "center",
      "font-family": FONT,
      "font-size": 11,
      color: "#2c2826",
      "line-height": 1.3,
    },
  },
  { selector: "node.guru", style: { "border-width": 2.5, "border-color": "#5c3d2e", "background-color": "#f5ede6" } },
  { selector: "node.associate", style: { "background-color": "#f4f4f2" } },
  { selector: "node.concept", style: { shape: "ellipse", "background-color": "#f4f4f2" } },
  { selector: "node.center", style: { "border-width": 3, "border-color": "#2c2826", "background-color": "#f5ede6", width: 150, height: 52 } },
  { selector: "node.collapsed", style: { "border-style": "double", "border-width": 4 } },
  { selector: "node.union", style: { shape: "ellipse", width: 8, height: 8, "background-color": "#8a8079", label: "" } },
  { selector: "node.union.placeholder", style: { "background-color": "#ffffff", "border-width": 1, "border-color": "#8a8079", "border-style": "dashed" } },
  {
    selector: "node.unknown",
    style: {
      shape: "ellipse", width: 26, height: 26, label: "?", "text-valign": "center", "text-halign": "center",
      "background-color": "#ffffff", "border-width": 1, "border-style": "dashed", "border-color": "#8a8079",
      color: "#8a8079", "font-size": 13, "font-family": FONT,
    },
  },
  { selector: "node.out", style: { opacity: 0.22 } },
  { selector: "node.undated", style: { opacity: 0.55, "border-style": "dashed" } },
  { selector: "node:selected", style: { "overlay-color": "#5c3d2e", "overlay-opacity": 0.12, "overlay-padding": 4 } },
  {
    selector: "edge",
    style: { width: 1.2, "line-color": "#8a8079", "curve-style": "bezier", "font-family": "Inter, sans-serif", "font-size": 9, color: "#5c534d" },
  },
  { selector: "edge.child", style: { "curve-style": "taxi", "taxi-direction": "downward", "taxi-turn": "50%" } },
  { selector: "edge.partner", style: { "curve-style": "straight" } },
  { selector: "edge[arc]", style: { "curve-style": "unbundled-bezier", "control-point-distances": "data(arc)", "control-point-weights": 0.5 } },
  { selector: "edge.unknown", style: { "line-style": "dashed" } },
  {
    selector: "edge.dashed",
    style: {
      "line-style": "dashed", "line-dash-pattern": [6, 4], "line-color": "#a9a29b", label: "data(label)",
      "text-background-color": "#faf7f2", "text-background-opacity": 1, "text-background-padding": "2px", "text-rotation": "autorotate",
    },
  },
  { selector: "edge.sibling, edge.parent, edge.partner[label], edge.child[label]", style: { label: "data(label)", "text-background-color": "#faf7f2", "text-background-opacity": 1, "text-background-padding": "2px" } },
];
