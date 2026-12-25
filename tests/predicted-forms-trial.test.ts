import { describe, it, expect } from "vitest";
import { hitRates, suffixGaps, pickTrialSet } from "../lib/predicted-forms/trial";

describe("trial aggregation (#462)", () => {
  it("counts predicted and attested forms per rule; a form with two rules counts for both", () => {
    const rows = [
      { lexemeId: 1, headword: "ਕਰਿ", cls: "verb-consonant" as const, form: "ਕਰਹਿ", ruleIds: ["A", "B"], attested: true },
      { lexemeId: 1, headword: "ਕਰਿ", cls: "verb-consonant" as const, form: "ਕਰਸਹੁ", ruleIds: ["B"], attested: false },
      { lexemeId: 2, headword: "ਚਲਿ", cls: "verb-consonant" as const, form: "ਚਲਹਿ", ruleIds: ["A"], attested: true },
    ];
    expect(hitRates(rows)).toEqual([
      { ruleId: "A", predicted: 2, attested: 2 },
      { ruleId: "B", predicted: 2, attested: 1 },
    ]);
  });

  it("lists corpus words that start with the stem but that no rule predicted and Shackle did not record", () => {
    const words = [
      { gurmukhi: "ਚਲਹਿ", frequency: 9 },
      { gurmukhi: "ਚਲਿਓ", frequency: 7 },
      { gurmukhi: "ਚਲਾਵੈ", frequency: 3 },
      { gurmukhi: "ਚਲਤ", frequency: 1 },
      { gurmukhi: "ਚਲਿਆ", frequency: 20 },
    ];
    const gaps = suffixGaps("ਚਲ", words, new Set(["ਚਲਹਿ"]), new Set(["ਚਲਿਆ"]), 2);
    expect(gaps).toEqual([
      { suffix: "ਿਓ", form: "ਚਲਿਓ", frequency: 7 },
      { suffix: "ਾਵੈ", form: "ਚਲਾਵੈ", frequency: 3 },
    ]);
  });

  it("picks the rarest forms per class plus an even spread, deterministically", () => {
    const items = Array.from({ length: 40 }, (_, i) => ({ lexemeId: i, headword: `w${i}`, cls: "noun-m1" as const, frequency: i + 1 }));
    const a = pickTrialSet(items, 5, 5);
    expect(a.map((x) => x.lexemeId).slice(0, 5)).toEqual([0, 1, 2, 3, 4]);
    expect(a).toHaveLength(10);
    expect(new Set(a.map((x) => x.lexemeId)).size).toBe(10);
    expect(pickTrialSet(items, 5, 5)).toEqual(a);
  });
});
