// Claims about one person with their sources (kg_claims_for, migration 113), grouped by what they
// assert, for the who's-who card: which kinds of source back each claim, and where sources disagree.

export type Family = "podcast" | "verse" | "commentary" | "curator" | "web" | "scan" | "seed" | string;

export interface ClaimRow {
  table: string; id: number; kind: string; relation: string | null; code: string | null;
  other: string | null; other_label: string | null; other_type: string | null;
  source_id: string | null; family: Family; source_title: string | null; audio_url: string | null;
  passage_id: string | null; excerpt: string | null; start_ms: number | null; verse: number | null;
  review_status: string; run_id: string | null; notes: string | null;
}

export interface ClaimGroup {
  key: string; kind: string; relation: string; other: string | null; otherLabel: string;
  families: Family[]; rows: ClaimRow[]; rejected: boolean;
}

export interface Conflict { kind: string; text: string; groups: string[] }

/** Display order and names for the kinds of source. */
export const FAMILIES: { family: Family; label: string }[] = [
  { family: "verse", label: "Suraj Prakash" }, { family: "commentary", label: "Vir Singh" },
  { family: "podcast", label: "Podcast" }, { family: "curator", label: "Curator" },
  { family: "web", label: "Web" }, { family: "scan", label: "Scan" }, { family: "seed", label: "Seed" },
];

const KIND_ORDER = ["parents", "spouse", "relation", "event", "name"];

/** Rows that say the same thing (same kind, relation and other end), each group with its kinds of source. */
export function groupClaims(rows: ClaimRow[]): ClaimGroup[] {
  const groups = new Map<string, ClaimGroup>();
  for (const r of rows) {
    const relation = r.relation ?? r.kind;
    const key = `${r.kind}|${r.kind === "parents" ? r.other_label : relation}|${r.other ?? r.other_label}`;
    let g = groups.get(key);
    if (!g) {
      g = { key, kind: r.kind, relation, other: r.other, otherLabel: r.other_label ?? r.other ?? "?",
            families: [], rows: [], rejected: true };
      groups.set(key, g);
    }
    g.rows.push(r);
    if (r.review_status !== "rejected") {
      g.rejected = false;
      if (!g.families.includes(r.family)) g.families.push(r.family);
    }
  }
  const order = (f: Family) => { const i = FAMILIES.findIndex((x) => x.family === f); return i < 0 ? 99 : i; };
  for (const g of groups.values()) g.families.sort((a, b) => order(a) - order(b));
  return [...groups.values()].sort((a, b) =>
    KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) || a.relation.localeCompare(b.relation) ||
    a.otherLabel.localeCompare(b.otherLabel));
}

/**
 * Where sources disagree: two sets of parents for one person, or two places someone is based at, each
 * from a different source. A claim only one source makes is not a conflict, just a difference.
 */
export function conflicts(groups: ClaimGroup[]): Conflict[] {
  const out: Conflict[] = [];
  const live = groups.filter((g) => !g.rejected);
  const parents = live.filter((g) => g.kind === "parents");
  if (parents.length > 1 && new Set(parents.flatMap((g) => g.families)).size > 1) {
    out.push({ kind: "parents", groups: parents.map((g) => g.key),
               text: `Sources name different parents: ${parents.map((g) => `${g.otherLabel} (${g.families.join(", ")})`).join("; ")}` });
  }
  const based = live.filter((g) => g.kind === "relation" && g.rows[0].code === "based_at" && g.rows[0].table === "kg_relations");
  const sameSide = based.filter((g) => g.relation === based[0]?.relation);
  if (sameSide.length > 1 && new Set(sameSide.flatMap((g) => g.families)).size > 1) {
    out.push({ kind: "based_at", groups: sameSide.map((g) => g.key),
               text: `Sources place them differently: ${sameSide.map((g) => `${g.otherLabel} (${g.families.join(", ")})`).join("; ")}` });
  }
  return out;
}

/** The second to start a passage's audio at, or null when it has no audio. */
export function audioAt(r: ClaimRow): string | null {
  if (!r.audio_url || r.start_ms == null) return null;
  return `${r.audio_url}#t=${Math.max(0, Math.floor(r.start_ms / 1000) - 2)}`;
}
