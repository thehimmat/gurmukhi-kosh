# The Kosh MCP server

Claude can read the Kosh's dictionaries through an MCP server that this app serves at
`/mcp/<KOSH_MCP_TOKEN>`. Add the URL to claude.ai as a custom connector, and it works in any
chat or Project where that connector is turned on.

- **Route:** `app/mcp/[token]/route.ts`: Streamable HTTP, stateless, JSON responses. Only POST;
  GET and DELETE answer 405. A wrong or unset token answers 404.
- **Tools:** `lib/mcp/kosh-tools.ts`. Each tool makes one RPC call from migration
  `103_dict_search.sql`:

| Tool | RPC | What it does |
|---|---|---|
| `search_dictionaries` | `dict_search` | Search by headword (exact, then prefix, then spelling-variant fold) or by text inside entries. Can be limited to some sources. |
| `get_entry` | `dict_entry` | Returns one entry whole, looked up by its ref: `def:<code>:<headword>` for word-linked senses (`definitions`, where the Mahan Kosh is), or the `dict_entries` entry_ref |
| `lookup_word` | `dict_lookup_word` | Returns every dictionary's entries for one corpus spelling, including proposed links and how each matched |
| `list_sources` | `dict_source_list` | Lists each dictionary with its visibility and entry count |

**Visibility.** The route reads through the service role, so curator-only sources (SikhRI,
Shackle, the Punjabi University English Mahan Kosh, …) are included. The endpoint is the curator's
own research tool. Treat the token like the admin key, and don't share a connector URL that
contains it. The RPCs refuse anon and authenticated callers.

**Text search** (`mode: "text"`) scans the definitions and entry bodies without an index. That's
fine for a single user, and it's the reason the RPCs aren't on the public API.

## Setting it up on the VM

The host is `kosh.<SITE_ADDRESS>` (atthebunga-server's `sites/kosh-mcp.caddy`). It bypasses
Cloudflare, whose Bot Fight Mode would block Claude's requests, and it serves only `/mcp/*`.

1. Apply migration 103 with the Apply migration workflow, as for the others (`supabase/APPLIED.md`).
2. On the server, add `KOSH_MCP_TOKEN=$(openssl rand -hex 32)` to `/opt/infra/.env`, then deploy
   (`kosh`). If the token is unset or under 32 characters, the endpoint stays closed.
3. In claude.ai, go to Settings → Connectors → Add custom connector and enter the URL
   `https://kosh.141-148-39-45.sslip.io/mcp/<token>`.

Check the endpoint (it should list four tools):

```sh
curl -s https://kosh.141-148-39-45.sslip.io/mcp/$TOKEN -H 'content-type: application/json' \
  -H 'accept: application/json, text/event-stream' \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}'
```
