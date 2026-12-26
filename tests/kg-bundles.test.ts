import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { bundleHash, parseBundle, parsePlaces } from "../pipeline/graph/bundles";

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

describe("parsePlaces", () => {
  it("reads the checked-in coordinates list", () => {
    const places = parsePlaces(readFileSync("pipeline/graph/places.json", "utf8"));
    expect(places.find((p) => p.slug === "kangar")).toMatchObject({ precision: "settlement" });
    expect(new Set(places.map((p) => p.slug)).size).toBe(places.length);
  });

  it("refuses coordinates out of range or an unknown precision", () => {
    expect(() => parsePlaces(`{"places":[{"slug":"x","lat":91,"lng":0}]}`)).toThrow(/bad place/);
    expect(() => parsePlaces(`{"places":[{"slug":"x","lat":1,"lng":1,"precision":"close"}]}`)).toThrow(/bad precision/);
    expect(() => parsePlaces(`{"places":[{"slug":"x","lat":1}]}`)).toThrow(/bad place/);
    expect(() => parsePlaces(`{"places":[{"slug":"x","kind":"lake"}]}`)).toThrow(/bad kind/);
    expect(parsePlaces(`{"places":[{"slug":"satluj","kind":"river"}]}`)).toHaveLength(1);
  });
});

describe("bundleHash", () => {
  it("is the sha256 of the file's text, so any change to a bundle loads it again (migration 114)", () => {
    expect(bundleHash("abc")).toBe("ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    expect(bundleHash("abc\n")).not.toBe(bundleHash("abc"));
  });
});
