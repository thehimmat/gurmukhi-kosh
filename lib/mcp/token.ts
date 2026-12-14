// The Kosh MCP server's secret (KOSH_MCP_TOKEN), carried in its URL path: /mcp/<token>.
// Claude's custom connectors take a URL, so the path is the simplest place for a shared secret.

/** Shorter than this, a configured token is treated as unset: the endpoint stays closed. */
export const MIN_TOKEN_LENGTH = 32;

/** Whether `given` is the configured token. Constant time for tokens of the same length. */
export function mcpTokenOk(given: string | null | undefined, expected: string | null | undefined): boolean {
  if (!expected || expected.length < MIN_TOKEN_LENGTH) return false;
  if (typeof given !== "string" || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}
