/**
 * #244: line pages and the line API are addressed by the line's permanent ref; the old numeric ids
 * still work, the pages redirecting to the ref URL.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { NextRequest } from "next/server";

const ctx = { lineId: 7, lineRef: "k3m9qa", lines: [{ id: 7, ref: "k3m9qa", gurmukhi: "ਸਤਿ ਨਾਮੁ ॥੧॥" }], resources: new Map() };
const fetchLineContext = vi.fn(async (..._: unknown[]) => ctx);
const lineRefById = vi.fn(async (id: number, ..._: unknown[]) => (id === 7 ? "k3m9qa" : null));

vi.mock("../lib/line-context", async (orig) => ({
  ...(await orig<typeof import("../lib/line-context")>()),
  fetchLineContext: (...a: unknown[]) => fetchLineContext(...a),
  lineRefById: (id: number, ...a: unknown[]) => lineRefById(id, ...a),
}));
vi.mock("../lib/supabase", () => ({ supabase: {} }));
vi.mock("../lib/curator", () => ({ curatorDb: () => ({}), isCurator: () => false }));
vi.mock("../lib/curator-session", () => ({ adminKey: async () => "secret" }));
vi.mock("../components/line/LineView", () => ({ LineView: () => null }));
vi.mock("next/navigation", () => ({
  notFound: () => { throw new Error("404"); },
  permanentRedirect: (to: string) => { throw new Error(`redirect ${to}`); },
}));

beforeEach(() => vi.clearAllMocks());

describe("parseLineKey", () => {
  it("reads a numeric id or a ref, in either case", async () => {
    const { parseLineKey } = await import("../lib/line-context");
    expect(parseLineKey("123")).toBe(123);
    expect(parseLineKey("k3m9qa")).toBe("k3m9qa");
    expect(parseLineKey("K3M9QA")).toBe("k3m9qa");
    for (const bad of ["", "0", "abc", "k3m9qi", "k3m9qaa", "1k3m9q", "12a"]) expect(parseLineKey(bad)).toBeNull();
  });
});

describe("line pages", () => {
  it("redirect a numeric id to the ref URL, keeping scope and the curator pages", async () => {
    const { linePage, adminLinePage } = await import("../components/line/linePage");
    await expect(linePage("7", "passage")).rejects.toThrow("redirect /line/k3m9qa");
    await expect(linePage("7", "ang")).rejects.toThrow("redirect /line/k3m9qa/ang");
    await expect(adminLinePage("7", "passage", undefined)).rejects.toThrow("redirect /admin/line/k3m9qa");
  });

  it("redirect an upper-case ref to its canonical form", async () => {
    const { linePage } = await import("../components/line/linePage");
    await expect(linePage("K3M9QA", "passage")).rejects.toThrow("redirect /line/k3m9qa");
  });

  it("render a ref", async () => {
    const { linePage } = await import("../components/line/linePage");
    await linePage("k3m9qa", "passage");
    expect(fetchLineContext.mock.calls[0][0]).toBe("k3m9qa");
  });

  it("404 an unknown id or a malformed key", async () => {
    const { linePage } = await import("../components/line/linePage");
    await expect(linePage("8", "passage")).rejects.toThrow("404");
    await expect(linePage("nope", "passage")).rejects.toThrow("404");
  });
});

describe("GET /api/line/[id]", () => {
  const get = async (id: string) => {
    const { GET } = await import("../app/api/line/[id]/route");
    return GET(new NextRequest(`http://x/api/line/${id}`), { params: Promise.resolve({ id }) });
  };

  it("answers both a ref and a numeric id, without redirecting", async () => {
    for (const [given, key] of [["k3m9qa", "k3m9qa"], ["7", 7]] as const) {
      const res = await get(given);
      expect(res.status).toBe(200);
      expect((await res.json()).lineRef).toBe("k3m9qa");
      expect(fetchLineContext.mock.calls.at(-1)![0]).toBe(key);
    }
  });

  it("refuses anything else", async () => {
    expect((await get("nope")).status).toBe(400);
  });
});
