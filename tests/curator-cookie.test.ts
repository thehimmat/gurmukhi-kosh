/**
 * The admin key travels in an httpOnly cookie scoped to /admin (#23 status: "Admin key in an
 * httpOnly cookie, so it stops appearing in URLs, logs and server-action arguments"). Opening any
 * /admin page with ?key=ADMIN_KEY swaps the key for the cookie and redirects to the same URL
 * without it. A /word page opened with the key goes to its curator copy, /admin/word, the same way:
 * public /word never renders curator mode, since the CDN caches it by URL (next.config.ts).
 * Run: npm test
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN_COOKIE, CURATOR_MARKER, adminCookieOptions, adminKeyExchange, curatorMarkerOptions, curatorRedirectScript, safeNext } from "../lib/curator";

beforeEach(() => vi.stubEnv("ADMIN_KEY", "s3cret"));
afterEach(() => vi.unstubAllEnvs());

const q = (s: string) => new URLSearchParams(s);

describe("adminKeyExchange", () => {
  it("swaps a valid key on an /admin page for the cookie, keeping the rest of the query", () => {
    expect(adminKeyExchange("/admin/padarth", q("bani=2&key=s3cret&p=4"))).toEqual({ setCookie: true, redirectTo: "/admin/padarth?bani=2&p=4" });
    expect(adminKeyExchange("/admin/flags", q("key=s3cret"))).toEqual({ setCookie: true, redirectTo: "/admin/flags" });
  });

  it("sends a /word page to its curator copy under /admin, setting the cookie", () => {
    expect(adminKeyExchange("/word/ਨਾਮੁ", q("tab=usage&key=s3cret"))).toEqual({ setCookie: true, redirectTo: "/admin/word/ਨਾਮੁ?tab=usage" });
  });

  it("leaves a /word page without a valid key alone", () => {
    expect(adminKeyExchange("/word/ਨਾਮੁ", q("key=nope"))).toEqual({ setCookie: false, redirectTo: null });
  });

  it("does nothing for a missing, wrong or repeated key", () => {
    const none = { setCookie: false, redirectTo: null };
    expect(adminKeyExchange("/admin/padarth", q("bani=2"))).toEqual(none);
    expect(adminKeyExchange("/admin/padarth", q("key=nope"))).toEqual(none);
    expect(adminKeyExchange("/admin/padarth", q("key=s3cret&key=s3cret"))).toEqual(none);
  });

  it("does nothing when ADMIN_KEY is unset", () => {
    vi.stubEnv("ADMIN_KEY", "");
    expect(adminKeyExchange("/admin/padarth", q("key="))).toEqual({ setCookie: false, redirectTo: null });
  });
});

describe("the admin cookie", () => {
  it("is httpOnly, limited to /admin, and not sent cross-site", () => {
    expect(ADMIN_COOKIE).toMatch(/^[a-z_]+$/);
    expect(adminCookieOptions()).toMatchObject({ httpOnly: true, path: "/admin", sameSite: "lax" });
    expect(adminCookieOptions().maxAge).toBeGreaterThan(0);
  });

  it("is Secure in production", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(adminCookieOptions().secure).toBe(true);
  });
});

// The session helpers read the cookie through next/headers.
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({ cookies: async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined) }) }));

describe("adminKey / requireAdmin", () => {
  beforeEach(() => jar.clear());

  it("reads the key from the cookie, and only a valid one", async () => {
    const { adminKey } = await import("../lib/curator-session");
    expect(await adminKey()).toBeNull();
    jar.set(ADMIN_COOKIE, "nope");
    expect(await adminKey()).toBeNull();
    jar.set(ADMIN_COOKIE, "s3cret");
    expect(await adminKey()).toBe("s3cret");
  });

  it("still accepts a valid ?key when there is no cookie (the proxy normally swaps it first)", async () => {
    const { adminKey } = await import("../lib/curator-session");
    expect(await adminKey("s3cret")).toBe("s3cret");
    expect(await adminKey(["s3cret"])).toBeNull();
    expect(await adminKey("nope")).toBeNull();
  });

  it("lets a server action through only with the cookie, never an argument", async () => {
    const { requireAdmin } = await import("../lib/curator-session");
    await expect(requireAdmin()).rejects.toThrow("Unauthorized");
    jar.set(ADMIN_COOKIE, "s3cret");
    await expect(requireAdmin()).resolves.toBeUndefined();
  });
});

// "Authenticate once, stay in curator mode": a second, non-secret marker cookie tells the CDN-cached
// public /word page (which can't read the httpOnly key) to hop to its /admin copy. The real check
// is still the httpOnly cookie on /admin, so a forged marker only lands on a 404.
describe("the curator marker cookie", () => {
  it("is readable by script, site-wide, and lives as long as the key cookie", () => {
    const o = curatorMarkerOptions();
    expect(CURATOR_MARKER).toMatch(/^[a-z_]+$/);
    expect(CURATOR_MARKER).not.toBe(ADMIN_COOKIE);
    expect(o).toMatchObject({ httpOnly: false, path: "/", sameSite: "lax" });
    expect(o.maxAge).toBe(adminCookieOptions().maxAge);
  });
});

describe("curatorRedirectScript", () => {
  const run = (cookie: string, pathname: string, search = "") => {
    const replaced: string[] = [];
    new Function("document", "location", curatorRedirectScript())({ cookie }, { pathname, search, replace: (u: string) => replaced.push(u) });
    return replaced;
  };
  it("sends a public word page to its curator copy, keeping the query", () => {
    expect(run(`a=1; ${CURATOR_MARKER}=1`, "/word/%E0%A8%B9", "?tab=usage")).toEqual(["/admin/word/%E0%A8%B9?tab=usage"]);
  });
  it("does nothing without the marker, or already under /admin", () => {
    expect(run("a=1", "/word/x")).toEqual([]);
    expect(run(`${CURATOR_MARKER}=1`, "/admin/word/x")).toEqual([]);
  });
});

describe("safeNext", () => {
  it("keeps same-site /admin and /word paths, and refuses everything else", () => {
    expect(safeNext("/admin/flags?x=1")).toBe("/admin/flags?x=1");
    expect(safeNext("/word/x")).toBe("/word/x");
    for (const bad of ["//evil.com", "https://evil.com", "/\\evil.com", "/other", "", undefined, null]) expect(safeNext(bad)).toBe("/admin/flags");
  });
});
