/**
 * The people views' data shaping (lib/people.ts): the shared time window, and the elements each
 * view draws (family tree, who's who network, timeline, map). Pure functions over what
 * kg_people_graph() and kg_whos_who() return (migration 101), tested on the seed (102) through
 * tests/fixtures/kg-people.json (scripts/kg-people-fixture.ts).
 */
import { describe, it, expect } from "vitest";
import fixture from "./fixtures/kg-people.json";
import {
  type PeopleGraph, type WhosWho, type TimeWindow,
  graphExtent, parseWindow, windowState, personSpan, hiddenByCollapse,
  buildTree, buildTimeline, buildMap, buildNetwork,
} from "@/lib/people";

const graph = fixture.graph as unknown as PeopleGraph;
const whos = fixture.whosWho as unknown as Record<string, WhosWho>;
const ALL: TimeWindow = { from: 1500, to: 1700, showUndated: true };

const nodeIds = (els: { group: string; data: { id: string } }[]) => els.filter((e) => e.group === "nodes").map((e) => e.data.id);
const node = (els: any[], id: string) => els.find((e) => e.group === "nodes" && e.data.id === id);

describe("the shared time window", () => {
  it("spans the graph's dates, rounded out to decades", () => {
    expect(graphExtent(graph)).toEqual({ from: 1530, to: 1670 });
  });

  it("reads from, to and the undated toggle from the URL, within the extent", () => {
    const extent = { from: 1530, to: 1670 };
    expect(parseWindow(new URLSearchParams(""), extent)).toEqual({ from: 1530, to: 1670, showUndated: true });
    expect(parseWindow(new URLSearchParams("from=1600&to=1620&undated=0"), extent)).toEqual({ from: 1600, to: 1620, showUndated: false });
    expect(parseWindow(new URLSearchParams("from=1620&to=1600"), extent)).toEqual({ from: 1600, to: 1620, showUndated: true });
    expect(parseWindow(new URLSearchParams("from=abc&to=9999"), extent)).toEqual({ from: 1530, to: 1670, showUndated: true });
  });

  it("says whether a fuzzy span overlaps the window, by whole years", () => {
    const w = { from: 1582, to: 1590, showUndated: true };
    expect(windowState("1578-01-01", "1582-12-31", w)).toBe("in");    // 1580~ reaches 1582
    expect(windowState("1570-01-01", "1581-12-31", w)).toBe("out");
    expect(windowState(null, null, w)).toBe("undated");
    expect(windowState("1585-01-01", null, w)).toBe("in");            // open end
  });

  it("bounds a life with one end missing by 110 years, as the database does", () => {
    const bhaiGurdas = graph.people.find((p) => p.slug === "bhai-gurdas")!;
    expect(personSpan(bhaiGurdas)).toEqual({ earliest: "1546-01-01", latest: "1637-12-31" });
    const tegh = graph.people.find((p) => p.slug === "guru-tegh-bahadur")!;   // born 1621, no death seeded
    expect(personSpan(tegh)).toEqual({ earliest: "1621-04-01", latest: "1731-04-01" });
    const bhani = graph.people.find((p) => p.slug === "bibi-bhani")!;
    expect(personSpan(bhani)).toEqual({ earliest: null, latest: null });
  });
});

describe("family tree", () => {
  const tree = buildTree(graph, ALL, new Set());

  it("draws a node per person and per union, with partners into the union and children out of it", () => {
    expect(nodeIds(tree.elements)).toEqual(expect.arrayContaining(["guru-hargobind", "mata-nanaki", "union:3"]));
    const partnerEdges = tree.elements.filter((e) => e.group === "edges" && e.data.kind === "partner" && e.data.source === "guru-hargobind");
    expect(partnerEdges).toHaveLength(3);   // three unions
    const teghFrom = tree.elements.find((e) => e.group === "edges" && e.data.kind === "child" && e.data.target === "guru-tegh-bahadur");
    const nanakiUnion = graph.unions.find((u) => u.members.some((m) => m.slug === "mata-nanaki"))!;
    expect(teghFrom?.data.source).toBe(`union:${nanakiUnion.id}`);
  });

  it("shows an unnamed partner as a '?' node", () => {
    const gurditta = graph.unions.find((u) => u.key === "gurditta-wife")!;
    expect(node(tree.elements, `unknown:${gurditta.id}`)?.data.label).toBe("?");
  });

  it("gives a placeholder union an unknown parent", () => {
    const g: PeopleGraph = {
      ...graph,
      unions: [...graph.unions, { id: 99, key: null, is_placeholder: true, members: [], earliest: null, latest: null,
        children: [{ slug: "prithi-chand", birth_order: null, sources: 1 }, { slug: "bhai-gurdas", birth_order: null, sources: 1 }] }],
    };
    const t = buildTree(g, ALL, new Set());
    expect(node(t.elements, "unknown:99")?.classes).toContain("placeholder");
  });

  it("keeps the Gurus' family as the main tree and puts associates in side clusters, joined by dashed edges", () => {
    expect(tree.main.has("guru-ram-das")).toBe(true);
    expect(tree.main.has("guru-har-rai")).toBe(true);
    expect(tree.main.has("bhai-gurdas")).toBe(false);
    const bidhi = tree.clusters.find((c) => c.ids.includes("bhai-bidhi-chand"))!;
    expect(bidhi.ids).toContain("bhai-bidhi-chand-son");
    expect(bidhi.anchor).toBe("guru-arjan-dev");   // its first association into the main tree
    const assoc = tree.elements.filter((e) => e.group === "edges" && e.data.kind === "association");
    expect(assoc.length).toBe(graph.associations.length);
    expect(assoc.every((e) => e.classes?.includes("dashed"))).toBe(true);
  });

  it("tags every node, unions and '?' included, with the group it is laid out in", () => {
    const gurditta = graph.unions.find((u) => u.key === "gurditta-wife")!;
    const bidhi = graph.unions.find((u) => u.key === "bidhi-chand-wife")!;
    expect(node(tree.elements, `union:${gurditta.id}`).data.group).toBe("main");
    expect(node(tree.elements, `unknown:${gurditta.id}`).data.group).toBe("main");
    const cluster = node(tree.elements, "bhai-bidhi-chand").data.group;
    expect(cluster).toMatch(/^cluster:/);
    expect(node(tree.elements, `union:${bidhi.id}`).data.group).toBe(cluster);
    expect(tree.elements.filter((e) => e.group === "nodes").every((e) => typeof e.data.group === "string")).toBe(true);
  });

  it("collapses a person's descendants, their partners and unions", () => {
    const hidden = hiddenByCollapse(graph, new Set(["guru-arjan-dev"]));
    expect([...hidden].sort()).toEqual(expect.arrayContaining(["guru-hargobind", "mata-nanaki", "baba-gurditta", "guru-har-rai"]));
    expect(hidden.has("mata-ganga")).toBe(false);          // a partner of the collapsed person stays
    expect(hidden.has("guru-arjan-dev")).toBe(false);
    const t = buildTree(graph, ALL, new Set(["guru-arjan-dev"]));
    expect(nodeIds(t.elements)).not.toContain("guru-har-rai");
    expect(node(t.elements, "guru-arjan-dev").classes).toContain("collapsed");
  });

  it("fades people outside the window or undated, and hides undated ones when asked", () => {
    const late = buildTree(graph, { from: 1650, to: 1670, showUndated: true }, new Set());
    expect(node(late.elements, "guru-ram-das").classes).toContain("out");
    expect(node(late.elements, "guru-har-rai").classes).not.toContain("out");
    expect(node(late.elements, "bibi-bhani").classes).toContain("undated");
    const hide = buildTree(graph, { ...ALL, showUndated: false }, new Set());
    expect(nodeIds(hide.elements)).not.toContain("bibi-bhani");
  });
});

describe("timeline", () => {
  const tl = buildTimeline(graph, ALL);

  it("puts the four guruships in their own band", () => {
    expect(tl.items.filter((i) => i.group === "guruship").map((i) => i.id).sort()).toEqual([
      "guruship-guru-arjan-dev", "guruship-guru-har-rai", "guruship-guru-hargobind", "guruship-guru-ram-das",
    ]);
  });

  it("draws a lifespan with faded ends where its dates are fuzzy", () => {
    const ramDas = tl.items.find((i) => i.id === "life:guru-ram-das")!;
    expect(ramDas.fade).toEqual({ start: 0, end: 0 });                  // exact birth and death
    const gurditta = tl.items.find((i) => i.id === "life:baba-gurditta")!;   // 1613~ to 1638~
    expect(gurditta.fade.start).toBeGreaterThan(0.1);
    expect(gurditta.fade.end).toBeGreaterThan(0.1);
    const tegh = tl.items.find((i) => i.id === "life:guru-tegh-bahadur")!;   // no death: fades out
    expect(tegh.fade.end).toBe(1);
    expect(tegh.open).toBe("end");
  });

  it("shows only what overlaps the window, and lists undated people apart", () => {
    const late = buildTimeline(graph, { from: 1645, to: 1670, showUndated: true });
    expect(late.items.map((i) => i.id)).not.toContain("life:guru-ram-das");
    expect(late.items.map((i) => i.id)).toContain("life:guru-har-rai");
    expect(late.undated.map((u) => u.slug)).toContain("bibi-bhani");
    expect(buildTimeline(graph, { ...ALL, showUndated: false }).undated).toEqual([]);
  });

  it("draws an event within one year as a point", () => {
    expect(tl.items.find((i) => i.id === "compilation-adi-granth")).toMatchObject({ type: "point", start: "1604-01-01", end: null });
    expect(tl.items.find((i) => i.id === "detention-gwalior")).toMatchObject({ type: "range" });
  });

  it("shows the source's own date (Bikrami) in the event's title", () => {
    const g = { ...graph, events: graph.events.map((e) => (e.slug === "battle-kartarpur" ? { ...e, date_label: "Katak sudi 5, Samvat 1692" } : e)) };
    expect(buildTimeline(g, ALL).items.find((i) => i.id === "battle-kartarpur")?.title).toMatch(/Katak sudi 5, Samvat 1692/);
    const m = buildMap(g, ALL).features.find((f) => f.properties.slug === "kartarpur")!;
    expect(m.properties.events.find((e) => e.slug === "battle-kartarpur")?.date_label).toBe("Katak sudi 5, Samvat 1692");
  });

  it("marks events whose sources give different dates", () => {
    const g = { ...graph, events: graph.events.map((e) => (e.slug === "battle-kartarpur" ? { ...e, disputed: true, sources: 3 } : e)) };
    expect(buildTimeline(g, ALL).items.find((i) => i.id === "battle-kartarpur")?.title).toMatch(/sources differ \(3\)/);
  });
});

describe("map", () => {
  it("places each located place with its events in the window", () => {
    const m = buildMap(graph, ALL);
    const kiratpur = m.features.find((f) => f.properties.slug === "kiratpur")!;
    expect(kiratpur.geometry.coordinates).toEqual([76.5716, 31.1818]);
    expect(kiratpur.properties.events.length).toBeGreaterThanOrEqual(3);
    expect(m.unplaced.map((p) => p.slug)).toContain("harmandar");   // no coordinates yet
  });

  it("drops places whose events all fall outside the window", () => {
    const m = buildMap(graph, { from: 1655, to: 1670, showUndated: true });
    expect(m.features.map((f) => f.properties.slug)).toContain("kiratpur");       // Guru Har Rai, 1661
    expect(m.features.map((f) => f.properties.slug)).not.toContain("gwalior");
  });

  it("fades places with no dated events, or hides them", () => {
    const g = { ...graph, events: graph.events.filter((e) => e.place !== "lahore") };
    const m = buildMap(g, ALL);
    expect(m.features.find((f) => f.properties.slug === "lahore")?.properties.state).toBe("undated");
    expect(buildMap(g, { ...ALL, showUndated: false }).features.map((f) => f.properties.slug)).not.toContain("lahore");
  });
});

describe("who's who network", () => {
  const ON = { family: true, associates: true };
  const net = buildNetwork(whos["guru-hargobind"], graph, ALL, ON);

  it("puts the person in the middle with every edge one step out", () => {
    expect(node(net, "guru-hargobind").classes).toContain("center");
    expect(nodeIds(net)).toEqual(expect.arrayContaining([
      "mata-damodari", "mata-nanaki", "mata-marvahi",   // partners
      "baba-gurditta", "guru-tegh-bahadur",             // children
      "guru-arjan-dev", "mata-ganga",                   // parents
      "bhai-bidhi-chand", "bhai-gurdas",                // associations
    ]));
  });

  it("lays family out top-down: parents above, the person and partners in the middle, children below", () => {
    const y = (id: string) => node(net, id).position.y;
    const x = (id: string) => node(net, id).position.x;
    expect(y("guru-arjan-dev")).toBeLessThan(y("guru-hargobind"));
    expect(y("mata-ganga")).toBe(y("guru-arjan-dev"));
    expect(y("mata-nanaki")).toBe(y("guru-hargobind"));
    expect(y("guru-tegh-bahadur")).toBeGreaterThan(y("guru-hargobind"));
    expect(x("mata-nanaki")).toBeGreaterThan(x("guru-hargobind"));          // partners to the right
    const sib = buildNetwork(whos["baba-gurditta"], graph, ALL, ON);
    expect(node(sib, "guru-tegh-bahadur").position.x).toBeLessThan(node(sib, "baba-gurditta").position.x);   // siblings to the left
  });

  it("arcs partner edges over the partners nearer the person", () => {
    const arcs = net.filter((e: any) => e.group === "edges" && e.data.kind === "partner").map((e: any) => e.data.arc ?? 0);
    expect(arcs[0]).toBe(0);
    expect(arcs.slice(1).every((a: number) => a < 0)).toBe(true);
  });

  it("puts associates in their own column beside the family", () => {
    const familyX = net.filter((e: any) => e.group === "nodes" && e.data.side === "family").map((e: any) => e.position.x);
    const assocX = net.filter((e: any) => e.group === "nodes" && e.data.side === "associates").map((e: any) => e.position.x);
    expect(assocX.length).toBe(2);
    expect(Math.min(...assocX)).toBeGreaterThan(Math.max(...familyX));
  });

  it("shows family or associates only, when the other is switched off", () => {
    const familyOnly = nodeIds(buildNetwork(whos["guru-hargobind"], graph, ALL, { family: true, associates: false }));
    expect(familyOnly).not.toContain("bhai-gurdas");
    expect(familyOnly).toContain("mata-nanaki");
    const assocOnly = nodeIds(buildNetwork(whos["guru-hargobind"], graph, ALL, { family: false, associates: true }));
    expect(assocOnly.sort()).toEqual(["bhai-bidhi-chand", "bhai-gurdas", "guru-hargobind"]);
  });

  it("words each edge from the person's side, from the relation types table", () => {
    const gurdas = net.find((e: any) => e.group === "edges" && e.data.kind === "association" && e.data.target === "bhai-gurdas");
    expect(gurdas?.data.label).toBe("served by");
    const bidhi = net.filter((e: any) => e.group === "edges" && e.data.target === "bhai-bidhi-chand").map((e: any) => e.data.label);
    expect(bidhi.sort()).toEqual(["fought alongside", "served by"]);
  });

  it("names half siblings", () => {
    const n = buildNetwork(whos["baba-gurditta"], graph, ALL, ON);
    const e = n.find((x: any) => x.group === "edges" && x.data.kind === "sibling" && x.data.target === "guru-tegh-bahadur");
    expect(e?.data.label).toBe("half sibling");
  });

  it("notes when more than one source makes an edge", () => {
    const w = structuredClone(whos["bhai-gurdas"]);
    w.associations[0].sources = 2;
    expect(buildNetwork(w, graph, ALL, ON).some((e: any) => e.group === "edges" && /2 sources/.test(e.data.label))).toBe(true);
  });

  it("fades neighbours outside the window", () => {
    const late = buildNetwork(whos["guru-hargobind"], graph, { from: 1650, to: 1670, showUndated: true }, ON);
    expect(node(late, "guru-arjan-dev").classes).toContain("out");
  });
});
