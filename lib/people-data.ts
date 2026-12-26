import { readFileSync } from "node:fs";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { PeopleGraph, WhosWho } from "./people";
import type { ClaimRow } from "./claims";

// Loads the people views' data (migration 101) for /admin/people, through the service role.
//
// In development only, KG_PEOPLE_FIXTURE=<path> reads tests/fixtures/kg-people.json (written by
// scripts/kg-people-fixture.ts from the seed) instead, so the views can be worked on without the
// database. Production never reads it.

interface Fixture { graph: PeopleGraph; whosWho: Record<string, WhosWho>; claims?: Record<string, ClaimRow[]> }

function fixture(): Fixture | null {
  const path = process.env.KG_PEOPLE_FIXTURE;
  if (!path || process.env.NODE_ENV === "production") return null;
  return JSON.parse(readFileSync(path, "utf8")) as Fixture;
}

export async function loadPeopleGraph(db: () => SupabaseClient): Promise<PeopleGraph> {
  const f = fixture();
  if (f) return f.graph;
  const { data, error } = await db().rpc("kg_people_graph");
  if (error) throw new Error(`kg_people_graph: ${error.message}`);
  return data as PeopleGraph;
}

export async function loadWhosWho(db: () => SupabaseClient, slug: string): Promise<WhosWho | null> {
  const f = fixture();
  if (f) return f.whosWho[slug] ?? null;
  const { data, error } = await db().rpc("kg_whos_who", { p_slug: slug });
  if (error) throw new Error(`kg_whos_who: ${error.message}`);
  return (data as WhosWho | null) ?? null;
}

/** Every claim about a person with its sources (kg_claims_for, migration 113). */
export async function loadClaims(db: () => SupabaseClient, slug: string): Promise<ClaimRow[]> {
  const f = fixture();
  if (f) return f.claims?.[slug] ?? [];
  const { data, error } = await db().rpc("kg_claims_for", { p_slug: slug });
  if (error) throw new Error(`kg_claims_for: ${error.message}`);
  return (data as ClaimRow[] | null) ?? [];
}
