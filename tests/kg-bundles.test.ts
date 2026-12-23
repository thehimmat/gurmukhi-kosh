import { describe, it, expect } from "vitest";
import { parseBundle } from "../pipeline/graph/bundles";

const H = JSON.stringify({ bundle_version: 1, run_id: "r1", source_id: "katha:abc" });

describe("parseBundle", () => {
  it("reads the header and claims", () => {
    const b = parseBundle(`${H}\n{"kind":"person","passage_id":"katha:abc#00000"}\n`);
    expect(b.header.run_id).toBe("r1");
    expect(b.claims).toHaveLength(1);
  });

  it("refuses a claim citing another recording's passage", () => {
    expect(() => parseBundle(`${H}\n{"kind":"person","passage_id":"katha:xyz#00000"}`)).toThrow(/not a passage of katha:abc/);
  });

  it("refuses an unknown bundle version or a header without a run", () => {
    expect(() => parseBundle(`{"bundle_version":2,"run_id":"r","source_id":"s"}`)).toThrow(/bundle_version/);
    expect(() => parseBundle(`{"bundle_version":1,"source_id":"s"}`)).toThrow(/run_id/);
    expect(() => parseBundle("")).toThrow(/empty/);
  });
});
