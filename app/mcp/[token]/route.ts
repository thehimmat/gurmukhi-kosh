// The Kosh MCP server (lib/mcp/kosh-tools.ts) for Claude, as a custom connector at
// https://<kosh host>/mcp/<KOSH_MCP_TOKEN>. Streamable HTTP, stateless: each request gets a fresh
// server and transport, with JSON responses rather than event streams. Reads go through the
// service role, so curator-only dictionaries are included; a wrong or unset token is a plain 404.
import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { supabaseAdmin } from "@/lib/supabase";
import { createKoshMcpServer, type Rpc } from "@/lib/mcp/kosh-tools";
import { mcpTokenOk } from "@/lib/mcp/token";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ token: string }> };

async function handle(req: Request, { params }: Ctx): Promise<Response> {
  const { token } = await params;
  if (!mcpTokenOk(token, process.env.KOSH_MCP_TOKEN)) return new Response("Not found", { status: 404 });

  const db = supabaseAdmin();
  const rpc: Rpc = (fn, args) => db.rpc(fn, args);
  const server = createKoshMcpServer(rpc);
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  });
  await server.connect(transport);
  return transport.handleRequest(req);
}

export const POST = handle;

// Stateless: no server-initiated event stream to open (GET) and no session to end (DELETE). The
// spec's answer to both is 405; left to the SDK, a GET would hold an idle stream open.
async function notAllowed(_req: Request, { params }: Ctx): Promise<Response> {
  const { token } = await params;
  if (!mcpTokenOk(token, process.env.KOSH_MCP_TOKEN)) return new Response("Not found", { status: 404 });
  return new Response("Method not allowed", { status: 405, headers: { Allow: "POST" } });
}
export const GET = notAllowed;
export const DELETE = notAllowed;
