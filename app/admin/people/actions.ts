"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/curator-session";
import { curatorDb } from "@/lib/curator";

// Curating the knowledge graph from the people views: one claim row approved, rejected or restored
// (kg_curate_claim, migration 113), or one concept merged into another (kg_merge_concept, 107).

const ACTIONS = ["approve", "reject", "restore", "needs_work"] as const;
const TABLES = ["kg_relations", "kg_union_children", "kg_union_members", "kg_event_participants",
                "kg_event_places", "kg_label_claims", "kg_mentions", "kg_dates"] as const;
const SLUG = /^[a-z0-9-]+$/;

export async function curateClaim(table: string, id: number, action: string, note?: string): Promise<string> {
  await requireAdmin();
  if (!(TABLES as readonly string[]).includes(table) || !(ACTIONS as readonly string[]).includes(action) || !Number.isInteger(id)) {
    throw new Error("Invalid request");
  }
  const { data, error } = await curatorDb(true).rpc("kg_curate_claim", {
    p_table: table, p_id: id, p_action: action, p_note: note?.trim() || null,
  });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/people");
  return data as string;
}

export async function mergeConcept(from: string, into: string): Promise<void> {
  await requireAdmin();
  if (!SLUG.test(from) || !SLUG.test(into) || from === into) throw new Error("Invalid request");
  const { error } = await curatorDb(true).rpc("kg_merge_concept", { p_from: from, p_into: into, p_note: "merged in the people views" });
  if (error) throw new Error(error.message);
  revalidatePath("/admin/people");
}
