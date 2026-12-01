import { cache } from "react";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/site";
import type { SupabaseClient } from "@supabase/supabase-js";
import { curatorDb } from "@/lib/curator";
import { supabase } from "@/lib/supabase";
import { adminKey } from "@/lib/curator-session";
import { fetchLineContext, linePath, lineRefById, parseLineKey, type Scope } from "@/lib/line-context";
import { LineView } from "./LineView";

// Shared by /line/<ref> (scope: passage) and /line/<ref>/ang (scope: ang).

// generateMetadata and the page both need the context; cache() makes that one
// read per request instead of two (#229). Public reads only: the curator page
// below reads through another client and must not share this cache.
const publicLineContext = cache((ref: string, scope: Scope) => fetchLineContext(ref, scope));

/**
 * The ref a URL segment names, once the URL is canonical: an old numeric id (#244), or a ref in
 * another case, redirects permanently to the ref's own page. The browser keeps any #line- anchor.
 */
async function canonicalRef(param: string, scope: Scope, db: SupabaseClient, curator = false): Promise<string> {
  const key = parseLineKey(param);
  const ref = typeof key === "number" ? await lineRefById(key, db) : key;
  if (!ref) notFound();
  if (ref !== param) permanentRedirect(linePath(ref, scope, curator));
  return ref;
}

export async function lineMetadata(param: string, scope: Scope): Promise<Metadata> {
  const key = parseLineKey(param);
  const ctx = typeof key === "string" ? await publicLineContext(key, scope) : null;
  const line = ctx?.lines.find((l) => l.id === ctx.lineId);
  return { title: pageTitle(line ? line.gurmukhi.replace(/\s*॥.*$/, "") : "Line") };
}

export async function linePage(param: string, scope: Scope) {
  const ref = await canonicalRef(param, scope, supabase);
  const ctx = await publicLineContext(ref, scope);
  if (!ctx) notFound();
  return <LineView ctx={ctx} />;
}

/**
 * The curator's line page (/admin/line/<ref>[/ang], with the admin cookie): read through the service-role
 * role, so it can show a curator-only corpus (migration 070). Rendered per request, never cached.
 */
export async function adminLinePage(param: string, scope: Scope, keyParam: string | undefined) {
  if (!(await adminKey(keyParam))) notFound();
  const db = curatorDb(true);
  const ref = await canonicalRef(param, scope, db, true);
  const ctx = await fetchLineContext(ref, scope, db);
  if (!ctx) notFound();
  return <LineView ctx={ctx} curator />;
}
