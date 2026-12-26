import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { adminKey } from "@/lib/curator-session";
import { curatorDb } from "@/lib/curator";
import { loadClaims, loadPeopleGraph, loadWhosWho } from "@/lib/people-data";
import { pageTitle } from "@/lib/site";
import { PeopleExplorer } from "@/components/people/PeopleExplorer";

// The curator's people, places and time views over the knowledge graph (migration 101): family
// tree, who's who, timeline and map, sharing one time window (?from=&to=&undated=). ?view picks the
// view and ?who the person for who's who.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: pageTitle("People, places and time"), robots: { index: false, follow: false } };

type Params = { key?: string; who?: string };

export default async function PeoplePage({ searchParams }: { searchParams: Promise<Params> }) {
  const params = await searchParams;
  if (!(await adminKey(params.key))) notFound();
  const db = () => curatorDb(true);
  const graph = await loadPeopleGraph(db);
  const fallback = graph.people.find((p) => p.slug === "guru-hargobind") ?? graph.people[0];
  const who = typeof params.who === "string" && /^[a-z0-9-]+$/.test(params.who) ? params.who : fallback?.slug;
  const [whosWho, claims] = who ? await Promise.all([loadWhosWho(db, who), loadClaims(db, who)]) : [null, []];
  return <PeopleExplorer graph={graph} whosWho={whosWho} claims={claims} />;
}
