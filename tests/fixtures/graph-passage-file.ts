import type { PassageFilePassage, PassageFileSource } from "../../pipeline/graph/rows";

// Shapes as katha-transcripts and scan-text-layer write them. Synthetic text: the real transcripts
// are curator-only and this repo is public.
export const KATHA_SOURCE: PassageFileSource = {
  schema_version: 1, source_id: "katha:aaaabbbbcccc", kind: "katha", speaker: "maskeen", work: "Series",
  title: "Hukam", date: "1992-08-18", date_basis: "filename", school: null, language: "pa", tier: "commentary",
  raw: { duration_ms: 150000 }, pipeline: { builder_version: 1 },
};

const anchor = (targets: string[]) => ({
  relation: "quotes" as const, kind: "gurbani" as const, text: "ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ", citation: "SGGS ang 1",
  targets, resolved: targets.length > 0, match: { tuks: [1.0] },
});

export const KATHA_PASSAGES: PassageFilePassage[] = [
  {
    passage_id: "katha:aaaabbbbcccc#00000.en", source_id: "katha:aaaabbbbcccc", order: 0, tier: "translation", language: "en",
    locator: { start_ms: 0, end_ms: 58000 }, text: "Walk in the Hukam.", text_hash: "000000000003", notes: [], confidence: {},
    sentences: [], anchors: [], translation_of: "katha:aaaabbbbcccc#00000",
  },
  {
    passage_id: "katha:aaaabbbbcccc#00000", source_id: "katha:aaaabbbbcccc", order: 0, tier: "commentary", language: "pa",
    locator: { start_ms: 0, end_ms: 58000 }, text: "ਹੁਕਮਿ ਰਜਾਈ ਚਲਣਾ, ਇਹ ਹਉਮੈ ਦਾ ਦਾਰੂ ਹੈ।", text_hash: "000000000001",
    notes: ["editor note"], confidence: { avg_logprob: -0.2 }, sentences: [{ start_ms: 0, end_ms: 9000, text: "ਹੁਕਮਿ" }],
    anchors: [anchor(["shabados:AAA1", "shabados:AAA2"]), anchor([])], translation_of: null,
  },
];

