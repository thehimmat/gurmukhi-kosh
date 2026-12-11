/**
 * Data shaping for the curator's people views (/admin/people): family tree, who's who, timeline
 * and map, all filtered by one shared time window. Pure functions over what kg_people_graph() and
 * kg_whos_who() return (migration 101), so they are tested without a browser or database.
 *
 * Dates arrive as ISO strings (YYYY-MM-DD). The window is in whole years. Like kg_in_window, a life
 * with one end missing is assumed to last at most 110 years, for filtering and drawing only.
 */

// ── Shapes from the database ──────────────────────────────────────────────────────────────────
export type Iso = string;
export type ReviewStatus = "unreviewed" | "approved" | "needs_work" | "rejected";

export interface Person {
  id: number;
  slug: string;
  label: string;
  translit: string | null;
  review_status: ReviewStatus;
  birth_earliest: Iso | null;
  birth_latest: Iso | null;
  death_earliest: Iso | null;
  death_latest: Iso | null;
}
export interface Union {
  id: number;
  key: string | null;
  is_placeholder: boolean;
  members: { slug: string; order: number | null; sources: number }[];
  children: { slug: string; birth_order: number | null; sources: number }[];
  earliest: Iso | null;
  latest: Iso | null;
}
export interface Place {
  slug: string;
  label: string;
  lat: number | null;
  lng: number | null;
  precision: string | null;
  modern_name: string | null;
  review_status: ReviewStatus | null;
  translit: string | null;
  former: string[];
}
export interface PeopleEvent {
  slug: string;
  label: string;
  event_type: string;
  review_status: ReviewStatus;
  earliest: Iso | null;
  latest: Iso | null;
  solid_from: Iso | null;
  solid_to: Iso | null;
  sources: number;
  disputed: boolean;
  /** The date as its sources give it ("Poh sudi 7, Samvat 1723", or an EDTF); several joined by "; ". */
  date_label: string | null;
  place: string | null;
  participants: { slug: string; role: string }[];
}
/** A person-to-person relation; type is a kg_relation_types code, relation its wording. */
export interface Association {
  from: string; to: string; type: string; sources: number;
  relation: string; category: "association" | "concept"; symmetric: boolean;
}
export interface PeopleGraph {
  people: Person[];
  unions: Union[];
  places: Place[];
  events: PeopleEvent[];
  associations: Association[];
}

interface Ref { slug: string; label: string; sources?: number }
export interface WhosWho {
  person: { id: number; slug: string; label: string; type: string; notes: string | null; review_status: ReviewStatus;
            labels: { label: string; kind: string; variety: string | null }[] };
  lifespan: { earliest: Iso | null; birth_latest: Iso | null; death_earliest: Iso | null; latest: Iso | null } | null;
  unions: { id: number; key: string | null; is_placeholder: boolean; order: number | null; partners: Ref[];
            children: (Ref & { birth_order: number | null })[]; dates: { edtf: string; earliest: Iso; latest: Iso }[] }[];
  parents: { id: number; key: string | null; is_placeholder: boolean; members: Ref[] }[];
  siblings: { slug: string; label: string; kind: "full" | "half" | "unknown" }[];
  /** relation is worded from this person's side: "served" (out) or "served by" (in). */
  associations: { slug: string; label: string; concept_type: string; type: string; direction: "in" | "out"; sources: number;
                  relation: string; category: "association" | "concept"; symmetric: boolean }[];
  events: { slug: string; label: string; event_type: string; role: string; earliest: Iso | null; latest: Iso | null;
            date_label: string | null;
            place: { slug: string; label: string; lat: number | null; lng: number | null } | null }[];
  passages: { passage_id: string; source_id: string; title: string; person: string | null; text: string; locator: unknown }[];
}

// ── Time ──────────────────────────────────────────────────────────────────────────────────────
export interface TimeWindow { from: number; to: number; showUndated: boolean }
export type WindowState = "in" | "out" | "undated";

export const LIFE_CAP_YEARS = 110;

const year = (d: Iso) => Number(d.slice(0, 4));
const addYears = (d: Iso, n: number) => `${String(year(d) + n).padStart(4, "0")}${d.slice(4)}`;
/** Days since 0000-01-01 (proleptic Gregorian), for proportions along a span. */
const dayNo = (d: Iso) => Date.UTC(year(d), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / 86_400_000;

/** The years the graph's dates cover, rounded out to whole decades. */
export function graphExtent(g: PeopleGraph): { from: number; to: number } {
  const dates = [
    ...g.events.flatMap((e) => [e.earliest, e.latest]),
    ...g.people.flatMap((p) => [p.birth_earliest, p.death_latest]),
    ...g.unions.flatMap((u) => [u.earliest, u.latest]),
  ].filter((d): d is Iso => !!d);
  if (!dates.length) return { from: 1460, to: 1710 };
  const years = dates.map(year);
  return { from: Math.floor(Math.min(...years) / 10) * 10, to: Math.ceil(Math.max(...years) / 10) * 10 };
}

/** The window from ?from=&to=&undated=, kept inside the extent; bad values fall back to it. */
export function parseWindow(params: URLSearchParams, extent: { from: number; to: number }): TimeWindow {
  const num = (k: string, fallback: number) => {
    const n = Number(params.get(k));
    return params.has(k) && Number.isInteger(n) && n >= extent.from && n <= extent.to ? n : fallback;
  };
  const a = num("from", extent.from);
  const b = num("to", extent.to);
  return { from: Math.min(a, b), to: Math.max(a, b), showUndated: params.get("undated") !== "0" };
}

/** Whether a span (either end may be open) overlaps the window. */
export function windowState(earliest: Iso | null, latest: Iso | null, w: TimeWindow): WindowState {
  if (!earliest && !latest) return "undated";
  const lo = earliest ? year(earliest) : -Infinity;
  const hi = latest ? year(latest) : Infinity;
  return lo <= w.to && hi >= w.from ? "in" : "out";
}

/** A person's life for filtering: birth to death, with a missing end capped at 110 years. */
export function personSpan(p: Person): { earliest: Iso | null; latest: Iso | null } {
  const earliest = p.birth_earliest ?? (p.death_earliest ? addYears(p.death_earliest, -LIFE_CAP_YEARS) : null);
  const latest = p.death_latest ?? (p.birth_latest ? addYears(p.birth_latest, LIFE_CAP_YEARS) : null);
  return { earliest, latest };
}

const personState = (p: Person, w: TimeWindow) => {
  const s = personSpan(p);
  return windowState(s.earliest, s.latest, w);
};

// ── Shared helpers ────────────────────────────────────────────────────────────────────────────
export interface CyElement {
  group: "nodes" | "edges";
  data: { id: string; label?: string; kind?: string; source?: string; target?: string; [k: string]: unknown };
  classes?: string;
  /** Set when the builder lays the graph out itself (who's who). */
  position?: { x: number; y: number };
}

const yearsLabel = (p: Person) => {
  const b = p.birth_earliest ? (p.birth_earliest === p.birth_latest ? `${year(p.birth_earliest)}` : `c. ${year(p.birth_earliest)}`) : "?";
  const d = p.death_latest ? (p.death_earliest === p.death_latest ? `${year(p.death_latest)}` : `c. ${year(p.death_latest)}`) : "?";
  return b === "?" && d === "?" ? "" : `${b}–${d}`;
};

function index(g: PeopleGraph) {
  return { people: new Map(g.people.map((p) => [p.slug, p])) };
}

/** Everyone below a collapsed person: their children, the children's partners, and so on down. */
export function hiddenByCollapse(g: PeopleGraph, collapsed: Set<string>): Set<string> {
  const hidden = new Set<string>();
  const queue = [...collapsed];
  while (queue.length) {
    const slug = queue.shift()!;
    for (const u of g.unions) {
      if (!u.members.some((m) => m.slug === slug)) continue;
      for (const c of u.children) {
        if (collapsed.has(c.slug) || hidden.has(c.slug)) continue;
        hidden.add(c.slug);
        queue.push(c.slug);
        // the child's partners go with them, unless they have a family of their own above
        for (const cu of g.unions) {
          if (!cu.members.some((m) => m.slug === c.slug)) continue;
          for (const m of cu.members) {
            const hasParents = g.unions.some((pu) => pu.children.some((k) => k.slug === m.slug));
            if (m.slug !== c.slug && !hasParents && !collapsed.has(m.slug)) hidden.add(m.slug);
          }
        }
      }
    }
  }
  for (const c of collapsed) hidden.delete(c);
  return hidden;
}

// ── Family tree ───────────────────────────────────────────────────────────────────────────────
export interface Tree {
  elements: CyElement[];
  /** The main family: the kin component holding the most people who held a guruship. */
  main: Set<string>;
  /** Other kin groups (and lone associates), each placed beside the person it first links to. */
  clusters: { ids: string[]; anchor: string | null }[];
}

export function buildTree(g: PeopleGraph, w: TimeWindow, collapsed: Set<string>): Tree {
  const { people } = index(g);
  const hidden = hiddenByCollapse(g, collapsed);
  const shown = (slug: string) => {
    if (hidden.has(slug)) return false;
    const p = people.get(slug);
    return !(p && !w.showUndated && personState(p, w) === "undated");
  };

  // kin components (people joined through unions)
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    if (!parent.has(x)) parent.set(x, x);
    const p = parent.get(x)!;
    if (p === x) return x;
    const r = find(p);
    parent.set(x, r);
    return r;
  };
  const join = (a: string, b: string) => parent.set(find(a), find(b));
  for (const p of g.people) find(p.slug);
  for (const u of g.unions) {
    const all = [...u.members.map((m) => m.slug), ...u.children.map((c) => c.slug)];
    for (const s of all.slice(1)) join(all[0], s);
  }
  const components = new Map<string, string[]>();
  for (const p of g.people) {
    const r = find(p.slug);
    components.set(r, [...(components.get(r) ?? []), p.slug]);
  }
  const gurus = new Set(g.events.filter((e) => e.event_type === "guruship").flatMap((e) => e.participants.map((x) => x.slug)));
  const ranked = [...components.values()].sort(
    (a, b) => b.filter((s) => gurus.has(s)).length - a.filter((s) => gurus.has(s)).length || b.length - a.length,
  );
  const main = new Set(ranked[0] ?? []);
  const clusters = ranked.slice(1).map((ids) => {
    const link = g.associations.find((a) => (ids.includes(a.from) && main.has(a.to)) || (ids.includes(a.to) && main.has(a.from)));
    return { ids, anchor: link ? (main.has(link.to) ? link.to : link.from) : null };
  });

  const groupOf = (slug: string) => {
    if (main.has(slug)) return "main";
    const i = clusters.findIndex((c) => c.ids.includes(slug));
    return `cluster:${i}`;
  };

  const elements: CyElement[] = [];
  for (const p of g.people) {
    if (!shown(p.slug)) continue;
    const state = personState(p, w);
    const classes = ["person", state, main.has(p.slug) ? "main" : "associate", gurus.has(p.slug) ? "guru" : "",
      collapsed.has(p.slug) ? "collapsed" : "", p.review_status === "approved" ? "approved" : "draft"];
    elements.push({
      group: "nodes",
      data: { id: p.slug, label: p.label, sub: [p.translit, yearsLabel(p)].filter(Boolean).join(" · "), kind: "person", group: groupOf(p.slug) },
      classes: classes.filter(Boolean).join(" "),
    });
  }
  for (const u of g.unions) {
    const members = u.members.filter((m) => shown(m.slug));
    const children = u.children.filter((c) => shown(c.slug));
    if (!members.length && !children.length) continue;
    if (u.members.some((m) => hidden.has(m.slug))) continue;
    const id = `union:${u.id}`;
    const group = groupOf([...u.members, ...u.children][0].slug);
    elements.push({ group: "nodes", data: { id, kind: "union", group }, classes: u.is_placeholder ? "union placeholder" : "union" });
    for (const m of members) {
      elements.push({ group: "edges", data: { id: `${m.slug}->${id}`, source: m.slug, target: id, kind: "partner" }, classes: "partner" });
    }
    if (u.members.length < 2) {
      // a partner no source names (or, for a placeholder, the unknown shared parent)
      const uid = `unknown:${u.id}`;
      elements.push({ group: "nodes", data: { id: uid, label: "?", kind: "unknown", group }, classes: u.is_placeholder ? "unknown placeholder" : "unknown" });
      elements.push({ group: "edges", data: { id: `${uid}->${id}`, source: uid, target: id, kind: "partner" }, classes: "partner unknown" });
    }
    if (collapsed.size && u.members.some((m) => collapsed.has(m.slug))) continue;
    for (const c of children) {
      elements.push({ group: "edges", data: { id: `${id}->${c.slug}`, source: id, target: c.slug, kind: "child" }, classes: "child" });
    }
  }
  for (const a of g.associations) {
    if (!shown(a.from) || !shown(a.to)) continue;
    elements.push({
      group: "edges",
      data: { id: `assoc:${a.from}:${a.type}:${a.to}`, source: a.from, target: a.to, kind: "association", label: a.relation },
      classes: "association dashed",
    });
  }
  return { elements, main, clusters };
}

// ── Timeline ──────────────────────────────────────────────────────────────────────────────────
export interface TimelineItem {
  id: string;
  group: "guruship" | "life" | "event";
  content: string;
  title: string;
  start: Iso;
  end: Iso | null;
  type: "range" | "point";
  /** The share of the bar, at each end, whose dates are uncertain: drawn faded. */
  fade: { start: number; end: number };
  /** An end no source gives (shown fading out). */
  open: "start" | "end" | null;
  className: string;
}
export interface Timeline {
  groups: { id: TimelineItem["group"]; content: string }[];
  items: TimelineItem[];
  undated: { slug: string; label: string; kind: "person" | "event" }[];
}

function fadeShares(earliest: Iso, latest: Iso, solidFrom: Iso | null, solidTo: Iso | null) {
  const len = dayNo(latest) - dayNo(earliest);
  if (len <= 0) return { start: 0, end: 0 };
  if (!solidFrom || !solidTo) return { start: 0.5, end: 0.5 };
  const clamp = (x: number) => Math.max(0, Math.min(1, Math.round(x * 1000) / 1000));
  return { start: clamp((dayNo(solidFrom) - dayNo(earliest)) / len), end: clamp((dayNo(latest) - dayNo(solidTo)) / len) };
}

const disputedNote = (e: PeopleEvent) => (e.disputed ? ` · sources differ (${e.sources})` : "");
/** The source's own date, when it is not just the EDTF years already shown (a Bikrami or Julian date). */
const sourceDate = (e: { date_label?: string | null }) => (e.date_label && !/^[0-9X.[\]~?%/,-]+$/.test(e.date_label) ? e.date_label : null);

export function buildTimeline(g: PeopleGraph, w: TimeWindow): Timeline {
  const items: TimelineItem[] = [];
  const undated: Timeline["undated"] = [];

  for (const p of g.people) {
    const span = personSpan(p);
    const state = windowState(span.earliest, span.latest, w);
    if (state === "undated") {
      if (w.showUndated) undated.push({ slug: p.slug, label: p.label, kind: "person" });
      continue;
    }
    if (state === "out") continue;
    const open = !p.death_latest ? "end" : !p.birth_earliest ? "start" : null;
    const solidFrom = p.birth_latest ?? p.death_earliest;
    const solidTo = p.death_earliest ?? p.birth_latest;
    items.push({
      id: `life:${p.slug}`, group: "life", content: p.label,
      title: [p.label, p.translit, yearsLabel(p)].filter(Boolean).join(" · "),
      start: span.earliest!, end: span.latest!, type: "range",
      fade: fadeShares(span.earliest!, span.latest!, solidFrom, solidTo), open,
      className: `life ${p.review_status === "approved" ? "approved" : "draft"}`,
    });
  }

  for (const e of g.events) {
    if (e.event_type === "birth" || e.event_type === "death") continue;   // drawn as lifespans
    const state = windowState(e.earliest, e.latest, w);
    if (state === "undated") {
      if (w.showUndated) undated.push({ slug: e.slug, label: e.label, kind: "event" });
      continue;
    }
    if (state === "out") continue;
    // within one year, a point reads better than a sliver of a bar
    const isRange = year(e.earliest!) !== year(e.latest!);
    items.push({
      id: e.slug, group: e.event_type === "guruship" ? "guruship" : "event", content: e.label,
      title: `${e.label} · ${sourceDate(e) ? `${sourceDate(e)} (c. ` : ""}${e.earliest?.slice(0, 4)}${isRange ? `–${e.latest?.slice(0, 4)}` : ""}${sourceDate(e) ? ")" : ""}${disputedNote(e)}`,
      start: e.earliest!, end: isRange ? e.latest : null, type: isRange ? "range" : "point",
      fade: isRange ? fadeShares(e.earliest!, e.latest!, e.solid_from, e.solid_to) : { start: 0, end: 0 }, open: null,
      className: `${e.event_type} ${e.disputed ? "disputed" : ""} ${e.review_status === "approved" ? "approved" : "draft"}`.trim(),
    });
  }

  return {
    groups: [
      { id: "guruship", content: "Guruship" },
      { id: "life", content: "Lives" },
      { id: "event", content: "Events" },
    ],
    items,
    undated,
  };
}

// ── Map ───────────────────────────────────────────────────────────────────────────────────────
export interface PlaceFeature {
  type: "Feature";
  geometry: { type: "Point"; coordinates: [number, number] };
  properties: {
    slug: string; label: string; modern_name: string | null; former: string[]; precision: string | null;
    state: "in" | "undated"; events: { slug: string; label: string; years: string; date_label: string | null }[];
  };
}
export interface MapData {
  type: "FeatureCollection";
  features: PlaceFeature[];
  /** Places with no coordinates yet. */
  unplaced: { slug: string; label: string }[];
}

export function buildMap(g: PeopleGraph, w: TimeWindow): MapData {
  const features: PlaceFeature[] = [];
  const unplaced: MapData["unplaced"] = [];
  for (const pl of g.places) {
    if (pl.lat == null || pl.lng == null) {
      unplaced.push({ slug: pl.slug, label: pl.label });
      continue;
    }
    const here = g.events.filter((e) => e.place === pl.slug);
    const dated = here.filter((e) => windowState(e.earliest, e.latest, w) !== "undated");
    const inWindow = here.filter((e) => windowState(e.earliest, e.latest, w) === "in");
    let state: "in" | "undated";
    if (inWindow.length) state = "in";
    else if (!dated.length) state = "undated";
    else continue;                       // everything here happened outside the window
    if (state === "undated" && !w.showUndated) continue;
    features.push({
      type: "Feature",
      geometry: { type: "Point", coordinates: [pl.lng, pl.lat] },
      properties: {
        slug: pl.slug, label: pl.label, modern_name: pl.modern_name, former: pl.former, precision: pl.precision, state,
        events: inWindow.map((e) => ({
          slug: e.slug, label: e.label, date_label: sourceDate(e),
          years: e.earliest === e.latest || !e.latest ? `${e.earliest?.slice(0, 4)}` : `${e.earliest?.slice(0, 4)}–${e.latest.slice(0, 4)}`,
        })),
      },
    });
  }
  return { type: "FeatureCollection", features, unplaced };
}

// ── Who's who network ─────────────────────────────────────────────────────────────────────────
const sourcesNote = (n: number | undefined) => (n && n > 1 ? ` · ${n} sources` : "");

export interface NetworkFilter { family: boolean; associates: boolean }

/** Spacing for the who's who layout, in Cytoscape units. */
const COL = 168;
const ROW = 150;

/**
 * One person's network one step out, laid out top-down: parents above; the person in the middle
 * with siblings to the left and partners to the right; children below; associates (and linked
 * concepts) in a column to the side. Every edge is worded from the person's side.
 */
export function buildNetwork(who: WhosWho, g: PeopleGraph, w: TimeWindow, filter: NetworkFilter): CyElement[] {
  const { people } = index(g);
  const me = who.person.slug;
  const nodes = new Map<string, CyElement>();
  const edges: CyElement[] = [];

  const addNode = (slug: string, label: string, role: string, side: "family" | "associates", x: number, y: number) => {
    if (nodes.has(slug)) return false;
    const p = people.get(slug);
    const state = p ? personState(p, w) : "undated";
    if (state === "undated" && !w.showUndated && slug !== me) return false;
    nodes.set(slug, {
      group: "nodes",
      data: { id: slug, label, sub: p ? [p.translit, yearsLabel(p)].filter(Boolean).join(" · ") : "", kind: role, side },
      classes: [slug === me ? "center" : role, slug === me ? "" : state].filter(Boolean).join(" "),
      position: { x, y },
    });
    return true;
  };
  const addEdge = (source: string, target: string, kind: string, label: string, extra = "", arc = 0) => {
    if (!nodes.has(source) || !nodes.has(target)) return;
    // arc lifts an edge over the nodes between its ends (partners further along the row)
    edges.push({ group: "edges", data: { id: `${kind}:${source}:${target}:${label}`, source, target, kind, label, ...(arc ? { arc } : {}) },
      classes: [kind, kind === "association" ? "dashed" : "", extra].filter(Boolean).join(" ") });
  };
  const centred = (i: number, n: number, mid = 0) => mid + (i - (n - 1) / 2) * COL;

  addNode(me, who.person.label, "center", "family", 0, 0);
  let familyRight = 0;

  if (filter.family) {
    const parents = who.parents.flatMap((u) => u.members);
    parents.forEach((p, i) => {
      if (addNode(p.slug, p.label, "parent", "family", centred(i, parents.length), -ROW)) {
        addEdge(p.slug, me, "parent", `parent${sourcesNote(p.sources)}`);
      }
    });
    who.siblings.forEach((s, i) => {
      if (addNode(s.slug, s.label, "sibling", "family", -(i + 1) * COL, 0)) {
        addEdge(me, s.slug, "sibling", s.kind === "unknown" ? "sibling (full or half unknown)" : `${s.kind} sibling`, "", i === 0 ? 0 : 30 + 22 * i);
      }
    });
    const partners = who.unions.flatMap((u) => u.partners);
    partners.forEach((p, i) => {
      if (addNode(p.slug, p.label, "partner", "family", (i + 1) * COL, 0)) {
        addEdge(me, p.slug, "partner", `partner${sourcesNote(p.sources)}`, "", i === 0 ? 0 : -(30 + 22 * i));
      }
    });
    const children = who.unions.flatMap((u) => u.children);
    const mid = partners.length ? (partners.length * COL) / 2 : 0;   // under the person and their partners
    children.forEach((c, i) => {
      if (addNode(c.slug, c.label, "child", "family", centred(i, children.length, mid), ROW)) {
        addEdge(me, c.slug, "child", `child${sourcesNote(c.sources)}`);
      }
    });
    familyRight = Math.max(0, ...[...nodes.values()].map((n) => n.position!.x));
  }

  if (filter.associates) {
    const x = familyRight + COL * 1.4;
    const others = [...new Set(who.associations.map((a) => a.slug))];
    for (const a of who.associations) {
      const row = others.indexOf(a.slug);
      addNode(a.slug, a.label, a.concept_type === "person" ? "associate" : "concept", "associates", x, -ROW + row * 90);
      addEdge(me, a.slug, "association", `${a.relation}${sourcesNote(a.sources)}`, a.symmetric ? "symmetric" : "");
    }
  }
  return [...nodes.values(), ...edges];
}
