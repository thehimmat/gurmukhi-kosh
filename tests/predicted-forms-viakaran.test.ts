import { describe, it, expect } from "vitest";
import { RULES } from "../lib/predicted-forms/rules";
import { VIAKARAN, familyOf, type Verdict } from "../lib/predicted-forms/viakaran";

// #461: every rule family carries a first-hand Viakaran verdict, or an explicit "not checked".
// The verdict is documentation, never an input to generation (a disagreement is listed for the
// user, not resolved).

const VERDICTS: Verdict[] = ["agree", "agree-with-extras", "differs", "silent", "not-checked"];

describe("Viakaran cross-check data", () => {
  it("covers every rule family with a known verdict", () => {
    const families = new Set(RULES.map((r) => familyOf(r.id)));
    for (const f of families) {
      expect(VIAKARAN[f], `family ${f}`).toBeDefined();
      expect(VERDICTS).toContain(VIAKARAN[f].verdict);
    }
  });

  it("has no entry for a family that no rule has", () => {
    const families = new Set(RULES.map((r) => familyOf(r.id)));
    for (const f of Object.keys(VIAKARAN)) expect(families.has(f), `stale family ${f}`).toBe(true);
  });

  it("cites a Viakaran page for every checked family and none for not-checked", () => {
    for (const [f, v] of Object.entries(VIAKARAN)) {
      if (v.verdict === "not-checked") expect(v.pages, f).toEqual([]);
      else {
        expect(v.pages.length, f).toBeGreaterThan(0);
        for (const p of v.pages) expect(Number.isInteger(p) && p > 0 && p <= 446, `${f} page ${p}`).toBe(true);
      }
      expect(v.note.length, f).toBeGreaterThan(10);
    }
  });

  it("records the encoded extras exactly for the families that have Viakaran-sourced rules", () => {
    const withVk = new Set(RULES.filter((r) => r.source === "viakaran").map((r) => familyOf(r.id)));
    for (const [f, v] of Object.entries(VIAKARAN)) expect(!!v.encoded, f).toBe(withVk.has(f));
  });

  it("derives families from rule ids", () => {
    expect(familyOf("N-M1-SD")).toBe("N-M1");
    expect(familyOf("N-M1AU-SO")).toBe("N-M1AU");
    expect(familyOf("V-FUT-G-C3S-M")).toBe("V-FUT-G");
    expect(familyOf("V-PR-VS-3P-EXT-NHI")).toBe("V-PR-VS");
    expect(familyOf("P2-MDS")).toBe("P2");
    expect(familyOf("A-AIII-DMS")).toBe("A-AIII");
  });
});
