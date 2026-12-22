/**
 * app/mcp/[token]/route.ts: the Kosh MCP server over Streamable HTTP, stateless, behind a secret
 * token in the path. A wrong or missing token is a plain 404, so the endpoint isn't advertised.
 */
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const rpc = vi.fn(async () => ({ data: [], error: null }));
vi.mock("@/lib/supabase", () => ({ supabaseAdmin: () => ({ rpc }) }));

const { POST, GET } = await import("../app/mcp/[token]/route");

const TOKEN = "t".repeat(48);
const ctx = (token: string) => ({ params: Promise.resolve({ token }) });
const rpcCall = (body: unknown) =>
  new Request(`http://localhost/mcp/${TOKEN}`, {
    method: "POST",
    headers: { "content-type": "application/json", accept: "application/json, text/event-stream" },
    body: JSON.stringify(body),
  });

const INIT = {
  jsonrpc: "2.0",
  id: 1,
  method: "initialize",
  params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "0" } },
};

beforeEach(() => vi.stubEnv("KOSH_MCP_TOKEN", TOKEN));
afterEach(() => vi.unstubAllEnvs());

describe("the MCP route", () => {
  it("is a 404 for a wrong token", async () => {
    const res = await POST(rpcCall(INIT), ctx("x".repeat(48)));
    expect(res.status).toBe(404);
  });

  it("is a 404 when no token is configured", async () => {
    vi.stubEnv("KOSH_MCP_TOKEN", "");
    const res = await POST(rpcCall(INIT), ctx(TOKEN));
    expect(res.status).toBe(404);
  });

  it("initializes with the right token", async () => {
    const res = await POST(rpcCall(INIT), ctx(TOKEN));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.result.serverInfo.name).toBe("gurmukhi-kosh");
  });

  it("lists the tools", async () => {
    const res = await POST(rpcCall({ jsonrpc: "2.0", id: 2, method: "tools/list", params: {} }), ctx(TOKEN));
    const body = await res.json();
    expect(body.result.tools).toHaveLength(4);
  });

  it("calls a tool through the service-role client", async () => {
    const res = await POST(
      rpcCall({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "list_sources", arguments: {} } }),
      ctx(TOKEN),
    );
    expect(res.status).toBe(200);
    expect(rpc).toHaveBeenCalledWith("dict_source_list", {});
  });

  it("has no server-sent event stream to open (stateless)", async () => {
    const res = await GET(new Request(`http://localhost/mcp/${TOKEN}`, { headers: { accept: "text/event-stream" } }), ctx(TOKEN));
    expect(res.status).toBe(405);
  });
});
