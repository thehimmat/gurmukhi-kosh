/**
 * GET /api/line/[ref]?scope=passage|ang
 *
 * The line viewer's context as JSON: the line with its shabad (or bani passage,
 * or whole ang), each line's translations and commentaries, and the previous /
 * next passage. [ref] is the line's permanent ref (#244); its numeric row id
 * also answers, without a redirect. Used by the santhya transcriber's lookup aside to correct the
 * lines a class is citing.
 *
 * With ?key=ADMIN_KEY (curator mode) it also returns curator-only commentaries
 * (#258, migration 069), read through the service role and never cached.
 */

import { NextRequest, NextResponse } from "next/server";
import { fetchLineContext, lineContextJson, parseLineKey, type Scope } from "@/lib/line-context";
import { curatorDb, isCurator } from "@/lib/curator";

type Params = { params: Promise<{ id: string }> };

// Lines change only when an ingest runs (as /api/word).
const CDN_CACHE = "public, max-age=0, s-maxage=86400, stale-while-revalidate=604800";

export async function GET(req: NextRequest, { params }: Params) {
  const { id } = await params;
  const key = parseLineKey(id);
  if (key === null) return NextResponse.json({ error: "Not a line ref or id" }, { status: 400 });
  const scope: Scope = req.nextUrl.searchParams.get("scope") === "ang" ? "ang" : "passage";
  const curator = isCurator(req.nextUrl.searchParams.get("key"));
  const ctx = await fetchLineContext(key, scope, curatorDb(curator));
  if (!ctx) return NextResponse.json({ error: "Line not found" }, { status: 404 });
  // A curator response holds curator-only text: never let a CDN keep it.
  const cache = curator ? "private, no-store" : CDN_CACHE;
  return NextResponse.json(lineContextJson(ctx), { headers: { "Cache-Control": cache } });
}
