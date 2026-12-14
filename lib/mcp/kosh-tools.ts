/**
 * The Kosh MCP server: dictionary lookups for Claude (a claude.ai custom connector).
 *
 * Four read-only tools, each one call to an RPC from migration 103:
 *   search_dictionaries → dict_search       (headword exact → prefix → fold, or text)
 *   get_entry           → dict_entry        (one entry whole, by ref)
 *   lookup_word         → dict_lookup_word  (every dictionary's entries for a corpus spelling)
 *   list_sources        → dict_source_list  (what is loaded)
 *
 * The route (app/mcp/[token]) passes the service-role client's rpc, so curator-only sources are
 * included: the endpoint is the curator's own, behind a secret token.
 */
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";
import { foldGurmukhi } from "@/lib/gurmukhi-fold";

/** The shape of supabase-js's `rpc`, as much of it as the tools use. */
export type Rpc = (fn: string, args: Record<string, unknown>) => PromiseLike<{
  data: unknown;
  error: { message: string } | null;
}>;

const sourcesArg = z
  .array(z.string().regex(/^[a-z0-9_]+$/))
  .min(1)
  .optional()
  .describe("Only these dictionaries, by code (see list_sources). Omit for all.");

const searchArgs = {
  query: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .describe(
      "In headword mode, a Gurmukhi spelling or its start (e.g. ਨਾਮ); write romanized words in Gurmukhi first. " +
        "In text mode, any text to find inside entries: Panjabi, English or another language.",
    ),
  mode: z
    .enum(["headword", "text"])
    .default("headword")
    .describe("headword: exact, then prefix, then spelling-variant (fold) matches. text: substring of the entry text."),
  sources: sourcesArg,
  limit: z.number().int().min(1).max(50).default(20),
};
const entryArgs = {
  ref: z.string().min(3).max(300).describe("An entry's ref, as search_dictionaries or lookup_word returns it."),
};
const wordArgs = {
  word: z.string().trim().min(1).max(100).describe("A spelling exactly as it appears in the corpus (e.g. ਨਾਮੁ)."),
  sources: sourcesArg,
};

type Args<S extends z.ZodRawShape> = z.input<z.ZodObject<S>>;

const json = (value: unknown): CallToolResult => ({ content: [{ type: "text", text: JSON.stringify(value) }] });
const fail = (message: string): CallToolResult => ({ isError: true, content: [{ type: "text", text: message }] });

async function call(rpc: Rpc, fn: string, args: Record<string, unknown>): Promise<{ data: unknown } | CallToolResult> {
  const { data, error } = await rpc(fn, args);
  if (error) return fail(`Kosh database error (${fn}): ${error.message}`);
  return { data };
}
const isResult = (r: { data: unknown } | CallToolResult): r is CallToolResult => "content" in r;

/** The tool handlers, apart from the MCP server so they can be tested directly. */
export function koshToolHandlers(rpc: Rpc) {
  return {
    async search_dictionaries(raw: Args<typeof searchArgs>): Promise<CallToolResult> {
      const a = z.object(searchArgs).parse(raw);
      const r = await call(rpc, "dict_search", {
        p_query: a.query,
        p_fold: foldGurmukhi(a.query),
        p_sources: a.sources ?? null,
        p_mode: a.mode,
        p_limit: a.limit,
      });
      if (isResult(r)) return r;
      const results = (r.data ?? []) as unknown[];
      if (results.length === 0) {
        return json({
          results,
          hint:
            a.mode === "headword"
              ? "No headword matched. Try a shorter prefix, another spelling, or mode: text to search inside entries."
              : "No entry text matched. Try a shorter phrase or another language.",
        });
      }
      return json({ results });
    },

    async get_entry(raw: Args<typeof entryArgs>): Promise<CallToolResult> {
      const a = z.object(entryArgs).parse(raw);
      const r = await call(rpc, "dict_entry", { p_ref: a.ref });
      if (isResult(r)) return r;
      if (r.data == null) return fail(`No entry with ref ${a.ref}. Find refs with search_dictionaries.`);
      return json(r.data);
    },

    async lookup_word(raw: Args<typeof wordArgs>): Promise<CallToolResult> {
      const a = z.object(wordArgs).parse(raw);
      const r = await call(rpc, "dict_lookup_word", { p_word: a.word, p_sources: a.sources ?? null });
      if (isResult(r)) return r;
      if (r.data == null) {
        return json({
          word: a.word,
          entries: [],
          hint: "Not a corpus spelling. Use search_dictionaries to find dictionary headwords, which may be spelled differently.",
        });
      }
      return json(r.data);
    },

    async list_sources(_raw: Record<string, never>): Promise<CallToolResult> {
      const r = await call(rpc, "dict_source_list", {});
      if (isResult(r)) return r;
      return json({ sources: r.data ?? [] });
    },
  };
}

const READ_ONLY = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false } as const;

/** A fresh MCP server over the given rpc. One per request: the route is stateless. */
export function createKoshMcpServer(rpc: Rpc): McpServer {
  const h = koshToolHandlers(rpc);
  const server = new McpServer(
    { name: "gurmukhi-kosh", version: "1.0.0" },
    {
      instructions:
        "Dictionaries of Gurbani and Panjabi in the Gurmukhi Kosh: Bhai Kahn Singh Nabha's Mahan Kosh and others " +
        "(list_sources). Search headwords in Gurmukhi script. For a word as it appears in a line of Gurbani, " +
        "lookup_word gathers every dictionary's entries for that exact spelling. Snippets are cut short: read " +
        "an entry whole with get_entry before quoting or relying on it. Say which dictionary a meaning comes from.",
    },
  );

  server.registerTool(
    "search_dictionaries",
    {
      title: "Search dictionaries",
      description:
        "Find dictionary entries by headword (Gurmukhi; exact, then prefix, then spelling variants) or by text inside " +
        "the entries. Returns refs, headwords, the dictionary and a snippet; read an entry with get_entry.",
      inputSchema: searchArgs,
      annotations: READ_ONLY,
    },
    (a) => h.search_dictionaries(a),
  );
  server.registerTool(
    "get_entry",
    {
      title: "Read a dictionary entry",
      description:
        "One dictionary entry whole: every sense (Mahan Kosh senses in Panjabi, with an English gloss where one exists), " +
        "the corpus words it covers, and its source.",
      inputSchema: entryArgs,
      annotations: READ_ONLY,
    },
    (a) => h.get_entry(a),
  );
  server.registerTool(
    "lookup_word",
    {
      title: "Look up a corpus word",
      description:
        "Every dictionary's entries for one spelling as it appears in Gurbani or another Kosh corpus (an inflected " +
        "form such as ਨਾਮੁ finds the Mahan Kosh entry ਨਾਮ). Includes automatically proposed links, with how each matched.",
      inputSchema: wordArgs,
      annotations: READ_ONLY,
    },
    (a) => h.lookup_word(a),
  );
  server.registerTool(
    "list_sources",
    {
      title: "List dictionaries",
      description: "The dictionaries in the Kosh: code, name, language, whether public or curator-only, and entry count.",
      annotations: READ_ONLY,
    },
    () => h.list_sources({}),
  );
  return server;
}
