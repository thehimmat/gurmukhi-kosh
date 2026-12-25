/**
 * The Kosh MCP server's tools (lib/mcp/kosh-tools.ts): what each sends to its RPC (migration 103)
 * and what Claude gets back. The RPCs themselves are tested in tests/db/dict-search.test.ts.
 */
import { describe, it, expect, vi } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { createKoshMcpServer, koshToolHandlers, type Rpc } from "../lib/mcp/kosh-tools";
import { mcpTokenOk } from "../lib/mcp/token";
import { foldGurmukhi } from "../lib/gurmukhi-fold";

const ok = (data: unknown): ReturnType<Rpc> => Promise.resolve({ data, error: null });
const text = (r: { content: Array<{ type: string; text?: string }> }) => r.content.map((c) => c.text ?? "").join("");

describe("search_dictionaries", () => {
  it("sends the query with its fold, and defaults to a headword search of every source", async () => {
    const rpc = vi.fn<Rpc>(() => ok([]));
    await koshToolHandlers(rpc).search_dictionaries({ query: " ਗੁਨ " });
    expect(rpc).toHaveBeenCalledWith("dict_search", {
      p_query: "ਗੁਨ",
      p_fold: foldGurmukhi("ਗੁਨ"),
      p_sources: null,
      p_mode: "headword",
      p_limit: 20,
    });
  });

  it("passes the mode, sources and limit through", async () => {
    const rpc = vi.fn<Rpc>(() => ok([]));
    await koshToolHandlers(rpc).search_dictionaries({ query: "divine", mode: "text", sources: ["mahan_kosh"], limit: 5 });
    expect(rpc.mock.calls[0][1]).toMatchObject({ p_mode: "text", p_sources: ["mahan_kosh"], p_limit: 5 });
  });

  it("returns the hits as JSON", async () => {
    const hit = { ref: "def:mahan_kosh:ਨਾਮ", source_code: "mahan_kosh", source_name: "Mahan Kosh", headword: "ਨਾਮ", match: "exact", snippet: "…" };
    const r = await koshToolHandlers(() => ok([hit])).search_dictionaries({ query: "ਨਾਮ" });
    expect(r.isError).toBeFalsy();
    expect(JSON.parse(text(r))).toEqual({ results: [hit] });
  });

  it("says so when nothing matched, and suggests what to try", async () => {
    const r = await koshToolHandlers(() => ok([])).search_dictionaries({ query: "ਨਹੀਂ" });
    expect(JSON.parse(text(r))).toMatchObject({ results: [], hint: expect.stringMatching(/text/) });
  });

  it("reports a database error as a tool error", async () => {
    const rpc: Rpc = () => Promise.resolve({ data: null, error: { message: "statement timeout" } });
    const r = await koshToolHandlers(rpc).search_dictionaries({ query: "ਨਾਮ" });
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/statement timeout/);
  });
});

describe("get_entry", () => {
  it("returns the entry", async () => {
    const rpc = vi.fn<Rpc>(() => ok({ ref: "sikhri:wn1", body: "name" }));
    const r = await koshToolHandlers(rpc).get_entry({ ref: "sikhri:wn1" });
    expect(rpc).toHaveBeenCalledWith("dict_entry", { p_ref: "sikhri:wn1" });
    expect(JSON.parse(text(r))).toEqual({ ref: "sikhri:wn1", body: "name" });
  });

  it("is a tool error for an unknown ref", async () => {
    const r = await koshToolHandlers(() => ok(null)).get_entry({ ref: "sikhri:nope" });
    expect(r.isError).toBe(true);
    expect(text(r)).toMatch(/search_dictionaries/);
  });
});

describe("lookup_word", () => {
  it("returns every dictionary's entries for the spelling", async () => {
    const rpc = vi.fn<Rpc>(() => ok({ word: "ਨਾਮੁ", entries: [] }));
    await koshToolHandlers(rpc).lookup_word({ word: "ਨਾਮੁ", sources: ["sikhri"] });
    expect(rpc).toHaveBeenCalledWith("dict_lookup_word", { p_word: "ਨਾਮੁ", p_sources: ["sikhri"] });
  });

  it("points to search_dictionaries when the spelling is not a corpus word", async () => {
    const r = await koshToolHandlers(() => ok(null)).lookup_word({ word: "ਅਲਖੁ" });
    expect(r.isError).toBeFalsy();
    expect(JSON.parse(text(r))).toMatchObject({ word: "ਅਲਖੁ", entries: [], hint: expect.stringMatching(/search_dictionaries/) });
  });
});

describe("list_sources", () => {
  it("lists the dictionaries", async () => {
    const rows = [{ code: "mahan_kosh", name: "Mahan Kosh", language: "pa", visibility: "public", entries: 3 }];
    const rpc = vi.fn<Rpc>(() => ok(rows));
    const r = await koshToolHandlers(rpc).list_sources({});
    expect(rpc).toHaveBeenCalledWith("dict_source_list", {});
    expect(JSON.parse(text(r))).toEqual({ sources: rows });
  });
});

describe("the MCP server", () => {
  async function connect(rpc: Rpc) {
    const [a, b] = InMemoryTransport.createLinkedPair();
    const client = new Client({ name: "test", version: "0" });
    await Promise.all([createKoshMcpServer(rpc).connect(a), client.connect(b)]);
    return client;
  }

  it("offers the four tools, all read-only", async () => {
    const client = await connect(() => ok([]));
    const { tools } = await client.listTools();
    expect(tools.map((t) => t.name).sort()).toEqual(["get_entry", "list_sources", "lookup_word", "search_dictionaries"]);
    expect(tools.every((t) => t.annotations?.readOnlyHint === true)).toBe(true);
  });

  it("validates arguments before the database sees them", async () => {
    const rpc = vi.fn<Rpc>(() => ok([]));
    const client = await connect(rpc);
    const r = await client.callTool({ name: "search_dictionaries", arguments: { query: "", limit: 500 } });
    expect(r.isError).toBe(true);
    expect(rpc).not.toHaveBeenCalled();
  });

  it("runs a tool end to end", async () => {
    const client = await connect(() => ok([]));
    const r = await client.callTool({ name: "search_dictionaries", arguments: { query: "ਨਾਮ" } });
    expect(JSON.parse(text(r as never))).toMatchObject({ results: [] });
  });
});

describe("mcpTokenOk", () => {
  const good = "a".repeat(40);
  it("accepts the configured token", () => expect(mcpTokenOk(good, good)).toBe(true));
  it("refuses another token", () => expect(mcpTokenOk("b".repeat(40), good)).toBe(false));
  it("refuses everything when no token is configured", () => {
    expect(mcpTokenOk("", undefined)).toBe(false);
    expect(mcpTokenOk("", "")).toBe(false);
  });
  it("refuses a configured token too short to be secret", () => expect(mcpTokenOk("short", "short")).toBe(false));
});
