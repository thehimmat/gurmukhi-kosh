import { describe, it, expect } from "vitest";
import { audioAt, conflicts, groupClaims, type ClaimRow } from "../lib/claims";

let id = 0;
const row = (over: Partial<ClaimRow>): ClaimRow => ({
  table: "kg_relations", id: ++id, kind: "relation", relation: "Sikh of", code: "sikh_of", other: "guru-hargobind",
  other_label: "ਗੁਰੂ ਹਰਿਗੋਬਿੰਦ", other_type: "person", source_id: "katha:a", family: "podcast", source_title: "Episode 4",
  audio_url: null, passage_id: "katha:a#00120", excerpt: "…", start_ms: 120000, verse: null, review_status: "unreviewed",
  run_id: null, notes: null, ...over });

describe("groupClaims", () => {
  it("puts each source's row for the same claim in one group, with its kinds of source", () => {
    const g = groupClaims([row({}), row({ family: "verse", source_id: "text:sp-r7-027" }), row({ other: "sondhe-khan", other_label: "ਸੋਂਧੇ ਖਾਂ" })]);
    expect(g).toHaveLength(2);
    expect(g.find((x) => x.other === "guru-hargobind")!.families).toEqual(["verse", "podcast"]);
  });

  it("leaves a rejected row's source out, and marks a group with only rejected rows", () => {
    const g = groupClaims([row({ review_status: "rejected" }), row({ other: "x", other_label: "x", review_status: "rejected" }),
                           row({ other: "x", other_label: "x", family: "verse" })]);
    expect(g.find((x) => x.other === "guru-hargobind")!.rejected).toBe(true);
    expect(g.find((x) => x.other === "x")!.families).toEqual(["verse"]);
  });

  it("puts parents first", () => {
    const g = groupClaims([row({}), row({ kind: "parents", relation: "child of", other: "u1", other_label: "A + B", family: "seed" })]);
    expect(g[0].kind).toBe("parents");
  });
});

describe("conflicts", () => {
  it("flags two sets of parents named by different kinds of source", () => {
    const g = groupClaims([
      row({ kind: "parents", relation: "child of", other: "u1", other_label: "Guru Arjan + Mata Ganga", family: "seed" }),
      row({ kind: "parents", relation: "child of", other: "u2", other_label: "Guru Arjan + Mata Nanaki", family: "verse" })]);
    expect(conflicts(g).map((c) => c.kind)).toEqual(["parents"]);
  });

  it("doesn't flag one source alone, or claims that differ without clashing", () => {
    const g = groupClaims([row({}), row({ other: "y", other_label: "y", family: "verse" })]);
    expect(conflicts(g)).toEqual([]);
  });
});

describe("audioAt", () => {
  it("starts the audio a moment before the passage", () => {
    expect(audioAt(row({ audio_url: "https://x/ep.mp3", start_ms: 120000 }))).toBe("https://x/ep.mp3#t=118");
    expect(audioAt(row({}))).toBeNull();
  });
});
