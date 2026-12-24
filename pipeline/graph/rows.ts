/**
 * Rows for migration 097's tables from one passage file: source.json + passages.jsonl, as
 * katha-transcripts (tools/passages/SPEC.md) and scan-text-layer (docs/PASSAGES.md) write them.
 * Pure: no database. The ids are the file's own, so loading is an upsert.
 */

export type PassageFileSource = {
  schema_version: number;
  source_id: string;
  kind: "katha" | "scan" | "text";
  speaker?: string | null;
  author?: string | null;
  work?: string | null;
  title: string;
  raw_title?: string | null;
  date?: string | null;
  date_basis?: string | null;
  edition?: string | null;
  school?: string | null;
  language?: string | null;
  tier: "original" | "commentary";
  raw?: Record<string, unknown>;
  pipeline?: Record<string, unknown>;
};

export type PassageFileAnchor = {
  relation: "quotes" | "explains";
  kind: "gurbani" | "other";
  text: string;
  citation: string | null;
  targets: string[];
  resolved: boolean;
  match: Record<string, unknown> | null;
};

export type PassageFilePassage = {
  passage_id: string;
  source_id: string;
  order: number;
  tier: "original" | "commentary" | "translation";
  language: string | null;
  label?: string | null;
  locator: Record<string, unknown>;
  text: string;
  text_hash: string;
  notes: string[];
  confidence: Record<string, unknown>;
  sentences: unknown[];
  anchors: PassageFileAnchor[];
  translation_of: string | null;
  apparatus?: Record<string, unknown>;
};

export type SourceRow = {
  source_id: string; kind: string; person: string | null; work: string | null; title: string;
  date: string | null; date_basis: string | null; edition: string | null; school: string | null;
  language: string | null; tier: string; raw: Record<string, unknown>; pipeline: Record<string, unknown>;
};
export type PassageRow = {
  passage_id: string; source_id: string; ord: number; tier: string; language: string | null;
  label: string | null; locator: Record<string, unknown>; text: string; text_hash: string;
  translation_of: string | null; notes: string[]; confidence: Record<string, unknown>; sentences: unknown[];
  apparatus: Record<string, unknown> | null;
};
export type AnchorRow = {
  passage_id: string; ord: number; part: number; relation: string; kind: string; text: string;
  citation: string | null; external_id: string | null; line_ref: string | null; match: Record<string, unknown> | null;
};

// The pipelines write ISO 639-1 codes for Panjabi and English (katha throughout, scans for their
// English translation passages); the Kosh names language varieties (095). A scan registry already
// uses the Kosh's codes (braj, modern_panjabi, ...), which pass through.
const ISO_LANGUAGE: Record<string, string> = { pa: "modern_panjabi", en: "english" };

export function language(kind: string, code: string | null | undefined): string | null {
  if (!code) return null;
  if (code in ISO_LANGUAGE) return ISO_LANGUAGE[code];
  return kind === "katha" ? null : code;
}

export function parsePassageFile(sourceJson: string, passagesJsonl: string) {
  // Postgres cannot store NUL in text or jsonb, and speech recognition has left some in transcripts
  // (#484). Only NUL is dropped; everything else loads as written, and the source file still needs fixing.
  let nulsDropped = 0;
  const noNul = (_key: string, v: unknown) => {
    if (typeof v !== "string" || !v.includes("\0")) return v;
    nulsDropped += v.split("\0").length - 1;
    return v.replaceAll("\0", "");
  };
  const source = JSON.parse(sourceJson, noNul) as PassageFileSource;
  if (source.schema_version !== 1) throw new Error(`${source.source_id}: schema_version ${source.schema_version}, expected 1`);
  const passages = passagesJsonl
    .split("\n")
    .filter((l) => l.trim())
    .map((l) => JSON.parse(l, noNul) as PassageFilePassage);
  for (const p of passages) {
    if (p.source_id !== source.source_id) throw new Error(`${p.passage_id}: belongs to ${p.source_id}, not ${source.source_id}`);
  }
  return { source, passages, nulsDropped };
}

/**
 * Rows for one passage file. `lineRef` maps an anchor target (shabados:<id>) to a Kosh line ref,
 * or null when it cannot be placed; the target is kept as external_id either way.
 */
export function buildRows(
  source: PassageFileSource,
  passages: PassageFilePassage[],
  lineRef: (externalId: string) => string | null = () => null,
) {
  const sourceRow: SourceRow = {
    source_id: source.source_id,
    kind: source.kind,
    person: source.speaker ?? source.author ?? null,
    work: source.work ?? null,
    title: source.title,
    date: source.date ?? null,
    date_basis: source.date ? (source.date_basis ?? null) : null,
    edition: source.edition ?? null,
    school: source.school ?? null,
    language: language(source.kind, source.language),
    tier: source.tier,
    raw: source.raw ?? {},
    pipeline: source.pipeline ?? {},
  };
  // Originals before translations, so a translation's original exists when it is inserted.
  const ordered = [...passages].sort((a, b) => Number(a.tier === "translation") - Number(b.tier === "translation"));
  const passageRows: PassageRow[] = ordered.map((p) => ({
    passage_id: p.passage_id,
    source_id: p.source_id,
    ord: p.order,
    tier: p.tier,
    language: language(source.kind, p.language),
    label: p.label ?? null,
    locator: p.locator,
    text: p.text,
    text_hash: p.text_hash,
    translation_of: p.translation_of,
    notes: p.notes ?? [],
    confidence: p.confidence ?? {},
    sentences: p.sentences ?? [],
    apparatus: p.apparatus ?? null,
  }));
  const anchorRows: AnchorRow[] = passages.flatMap((p) =>
    (p.anchors ?? []).flatMap((a, ord): AnchorRow[] => {
      const base = { passage_id: p.passage_id, ord, relation: a.relation, kind: a.kind, text: a.text, citation: a.citation, match: a.match };
      if (!a.targets?.length) return [{ ...base, part: 0, external_id: null, line_ref: null }];
      return a.targets.map((t, part) => ({ ...base, part, external_id: t, line_ref: lineRef(t) }));
    }),
  );
  return { source: sourceRow, passages: passageRows, anchors: anchorRows };
}
