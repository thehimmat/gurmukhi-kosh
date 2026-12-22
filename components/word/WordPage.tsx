import { notFound } from "next/navigation";
import { lineHref } from "@/lib/line-context";
import { SOURCE_COLUMNS, isSggs, placeLabel, type SourceMeta } from "@/lib/sources";
import type { Metadata } from "next";
import { pageTitle } from "@/lib/site";
import type { DefinitionWithSource, DictExample, Etymology, WordGrammarWithRule } from "@/lib/supabase";
import { buildGrammarView, normalizePos, sourceDisplayLabel, type AttributeView, type AttributeReading } from "@/lib/grammar-view";
import { asParsedSense, collectXrefTargets, nfdNormalize } from "@/lib/mahan-kosh-parsed";
import { entryLink, secondaryGloss, splitPointerRows } from "@/lib/definition-display";
import { parseMkPointer } from "@/lib/padarth/mk-pointer";
import { homographMark, seeTargets, splitShackleGloss } from "@/lib/shackle-display";
import { curatorDb, curatorRedirectScript, isCurator, isPublicOrigin } from "@/lib/curator";
import { curatorHref } from "@/lib/curator-href";
import FormsTables from "@/components/word/FormsTable";
import { buildFormsTables, predictionInputs } from "@/lib/forms-table";
import { generatePredictions } from "@/lib/predicted-forms/generate";
import { fetchAttestation } from "@/lib/predicted-forms/fetch";
import { toMorphVariants } from "@/lib/morph-variants";
import { DEFINITION_COLUMNS, fetchFormOf, fetchFormRows, fetchHeadGrammar, fetchPosMap, fetchUsage, fetchWriterStats } from "@/lib/word-data";
import { ProvenanceBadge } from "@/components/word/ProvenanceBadge";
import { ParsedSenseChips } from "@/components/word/ParsedSenseChips";
import { TabNav } from "@/components/word/TabNav";
import { FlagForm } from "@/components/word/FlagForm";
import { DictionaryEntries } from "@/components/word/DictionaryEntries";
import { dictEntryGroups, fetchDictEntryLinks } from "@/lib/dict-entry-view";
import { wordSpan } from "@/lib/word-highlight";

// The word page, shared by /word/<w> (public) and /admin/word/<w> (curator mode, behind the admin
// cookie). Public /word never renders curator mode: the CDN caches it by URL (next.config.ts).

export function wordMetadata(gurmukhi: string): Metadata {
  const word = decodeURIComponent(gurmukhi);
  return {
    title: pageTitle(word),
    description: `Dictionary entry for the Gurmukhi word ${word} as found in Sri Guru Granth Sahib Ji and other early Sikh texts.`,
  };
}

export type WordPageProps = {
  /** The route's [gurmukhi] segment, still URL-encoded. */
  encoded: string;
  tab?: string;
  page?: string;
  /** The admin key in curator mode (/admin/word), else null. */
  curatorKey: string | null;
};

// ─── Shared style helpers ────────────────────────────────────────────────────

const SECTION_HEADING: React.CSSProperties = {
  fontSize: "0.875rem",
  fontFamily: '"Inter", sans-serif',
  fontWeight: 600,
  letterSpacing: "0.07em",
  textTransform: "uppercase",
  color: "var(--text-secondary)",
  marginBottom: "0.85rem",
};

const CARD: React.CSSProperties = {
  background: "var(--card-bg, #fff)",
  border: "1px solid var(--border)",
  borderRadius: "8px",
  padding: "1rem 1.25rem",
  marginBottom: "0.75rem",
};

// ─── Sub-components ──────────────────────────────────────────────────────────

function SectionHeading({ children }: { children: React.ReactNode }) {
  return (
    <h2 style={SECTION_HEADING}>{children}</h2>
  );
}

function CrossRefTags({ refs }: { refs: Record<string, string> | null }) {
  if (!refs || Object.keys(refs).length === 0) return null;
  const display: Record<string, string> = {
    ar_fa: "Arabic / Farsi",
    sa:    "Sanskrit",
    hi:    "Hindi",
    fa:    "Farsi",
    ar:    "Arabic",
    ur:    "Urdu",
    pa:    "Punjabi",
  };
  return (
    <span style={{ display: "inline-flex", gap: "0.35rem", flexWrap: "wrap", marginLeft: "0.4rem" }}>
      {Object.entries(refs).map(([key, val]) =>
        key !== "origin_lang" && key !== "see" ? (
          <span
            key={key}
            title={display[key] ?? key}
            style={{
              background: "var(--accent-bg, #f5ede6)",
              color: "var(--accent)",
              borderRadius: "4px",
              padding: "0 5px",
              fontSize: "0.8rem",
              fontFamily: '"Inter", sans-serif',
              direction: "rtl",
            }}
          >
            {val}
          </span>
        ) : null
      )}
    </span>
  );
}

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p style={{ color: "var(--text-secondary)", fontStyle: "italic", fontFamily: '"Inter", sans-serif', fontSize: "0.95rem", padding: "1rem 0" }}>
      {children}
    </p>
  );
}

// ─── Page ────────────────────────────────────────────────────────────────────

export async function WordPage({ encoded, tab = "overview", page: pageParam, curatorKey }: WordPageProps) {
  // Curator mode (#125): per-row flag forms, provenance pills outside the
  // Sources tab, spelling caveats and methodology/roadmap copy show only to a
  // curator. Public visitors get one word-level "Report an error" link.
  const curator = isCurator(curatorKey);
  // Curator-only sources (#258) are hidden from the anon key; a curator reads them too.
  const db = curatorDb(curator);
  const OCC_PAGE_SIZE = 50;
  const occPage = Math.max(1, parseInt(pageParam ?? "1", 10) || 1);
  const word = decodeURIComponent(encoded);

  // Step 1: fetch word + grammar together (and the POS map the view compares through)
  const [{ data: wordRow }, posMap] = await Promise.all([
    db
      .from("words")
      .select("id, gurmukhi, frequency, ipa_display, roman_iso15919, roman_practical, in_corpus, origin_source, spelling_status, spelling_reviewed_at, word_grammar(*, grammar_rules(*))")
      .eq("gurmukhi", word)
      .single(),
    fetchPosMap(db),
  ]);

  if (!wordRow) notFound();

  const wordId = wordRow.id;
  const inCorpus = (wordRow as unknown as { in_corpus: boolean | null }).in_corpus ?? true;
  // An off-corpus word listed only by a curator-only source (#258) isn't public.
  const originSource = (wordRow as unknown as { origin_source: string | null }).origin_source;
  if (!curator && !inCorpus && !(await isPublicOrigin(originSource))) notFound();
  // A human-reviewed spelling is no longer "unverified", even if its origin
  // marker (spelling_status) still records how it first entered.
  const spellingReviewed = !!(wordRow as unknown as { spelling_reviewed_at: string | null }).spelling_reviewed_at;
  const spellingStatus = spellingReviewed ? null : (wordRow as unknown as { spelling_status: string | null }).spelling_status;
  const ipaDisplay = (wordRow as unknown as { ipa_display: string | null }).ipa_display;
  const romanIso = (wordRow as unknown as { roman_iso15919: string | null }).roman_iso15919;
  const romanPractical = (wordRow as unknown as { roman_practical: string | null }).roman_practical;
  const grammar = ((wordRow as unknown as { word_grammar: WordGrammarWithRule[] }).word_grammar ?? []);
  // Regroup the raw rows into one view per attribute: each value with its
  // distinct sources (cited scholar > dictionary marker), so the UI
  // can corroborate agreement and flag conflicts instead of stacking raw rows.
  const grammarView = buildGrammarView(grammar, posMap);
  // Part of speech each Shackle sense was printed with, so homographs (hari¹
  // 'God', a noun; hari² 'snatch', a verb) read as separate words (#131).
  const posByDefinition = new Map<number, string>();
  for (const g of grammar) {
    if (g.definition_id == null || !g.pos) continue;
    const pos = normalizePos(g.source_code ?? null, g.pos, posMap)[0];
    if (pos) posByDefinition.set(g.definition_id, pos);
  }

  // Step 2: fire remaining queries in parallel — but only the ones the active
  // tab actually renders. Every tab still pays for the header (word row +
  // per-corpus stats); the heavy joins (occurrences with commentaries) and the
  // enrichment tables are fetched per tab.
  const needsDefs = tab === "overview" || tab === "meanings" || tab === "sources";
  const needsExamples = tab === "overview" || tab === "meanings";
  const needsForms = tab === "overview";
  const EMPTY = Promise.resolve({ data: null });

  // Sibling inflected forms (overview) and the Usage tab's data need only the
  // word id, so they join this batch rather than waiting for it (#201).
  const [defsResult, etymResult, occsResult, examplesResult, corpusStatsResult, formRows, formOf, usageData, dictLinks] = await Promise.all([
    // Definitions with source info (parsed = structured Mahan Kosh layer, #34)
    needsDefs
      ? db
          .from("definitions")
          .select(`${DEFINITION_COLUMNS}, parsed`)
          .eq("word_id", wordId)
          .order("dict_source_id", { ascending: true })
          .order("sense_number", { ascending: true })
      : EMPTY,

    // Etymology
    tab === "etymology"
      ? db
          .from("etymology")
          .select("*")
          .eq("word_id", wordId)
          .order("order_index", { ascending: true })
      : EMPTY,

    // Occurrences with line + shabad + corpus (multi-source since #65)
    tab === "occurrences"
      ? db
          .from("word_occurrences")
          .select(`
            id, position,
            lines (
              id, ref, ang, line_no, gurmukhi, translation_en, transliteration_en, shabad_id,
              sources ( ${SOURCE_COLUMNS} ),
              shabads ( id, raag_english, writer_english, ang_start ),
              line_translations (
                body_unicode, language, caveat,
                translation_sources ( code, name, author, kind, notes, url )
              )
            )
          `)
          .eq("word_id", wordId)
          .order("id", { ascending: true })
          .range((occPage - 1) * OCC_PAGE_SIZE, occPage * OCC_PAGE_SIZE - 1)
      : EMPTY,

    // Dictionary example quotations (Shackle etc.) — English translation + AG
    // citation. The romanized quote (quote_roman) is internal and not selected.
    needsExamples
      ? db
          .from("dict_examples")
          .select("id, definition_id, order_index, translation, citation_raw, citation_siglum, citation_hymn, citation_verse, citation_author")
          .eq("word_id", wordId)
          .order("id", { ascending: true })
      : EMPTY,

    // Per-corpus frequencies (#65): every displayed count names its text.
    db
      .from("word_corpus_stats")
      .select("frequency, sources(name)")
      .eq("word_id", wordId)
      .order("frequency", { ascending: false }),

    // Sibling inflected forms, across every lexeme this word belongs to, from
    // source-asserted memberships only (lib/word-data.ts — shared with the JSON
    // API). Each label is the source's own wording.
    needsForms ? fetchFormRows(wordId, db) : Promise.resolve([]),
    needsForms ? fetchFormOf(wordId, db) : Promise.resolve([]),

    // Usage tab: common phrases (bigrams) + statistical collocations + writer
    // breakdown (lib/word-data.ts — shared with the JSON API).
    tab === "usage" ? Promise.all([fetchUsage(wordId, 15, db), fetchWriterStats(wordId, 8, db)]) : Promise.resolve(null),

    // Dictionaries tab (curator only): every dictionary entry linked to the word (089, 092).
    curator && tab === "dictionaries" ? fetchDictEntryLinks(db, wordId) : Promise.resolve([]),
  ]);

  // Sibling forms: the flat list (fallback) and the paradigm table (#455), both
  // from the same source-asserted rows.
  const morphForms = toMorphVariants(formRows, word);
  const tableRows = formRows.flatMap((r) =>
    r.words?.gurmukhi && r.lexeme_id != null
      ? [{ gurmukhi: r.words.gurmukhi, lexemeId: r.lexeme_id, labelRaw: r.label_raw, features: r.features ?? null, frequency: r.words.frequency ?? null }]
      : [],
  );
  const headGrammar = await fetchHeadGrammar(formRows, db);
  // Predicted forms (#460): SLS rules fill the cells Shackle does not record, checked against the corpus.
  const predictions = new Map(predictionInputs(tableRows, headGrammar).map((i) => [i.lexemeId, generatePredictions(i)]));
  const attestation = await fetchAttestation(db, [...predictions.values()].flat());
  const formsTables = buildFormsTables(tableRows, headGrammar, word, predictions, attestation);
  const hasFormsGrid = formsTables.some((t) => t.hasGrid);

  const definitions = (defsResult.data ?? []) as unknown as DefinitionWithSource[];
  const etymology = (etymResult.data ?? []) as Etymology[];
  const examples = (examplesResult.data ?? []) as unknown as DictExample[];
  const corpusStats = ((corpusStatsResult.data ?? []) as unknown as Array<{ frequency: number; sources: { name: string } | null }>)
    .filter((s) => s.sources?.name);

  // Structured Mahan Kosh layer (#34): which ਦੇਖੋ targets are real head-words?
  // Checked against `words` so only existing entries become links. Both
  // normalization forms are queried — the corpus and the scrape may differ.
  // The citation sigla (siglum → work title) for this word's examples are
  // looked up alongside, not after: neither depends on the other (#201).
  const parsedSenses = definitions.map((d) => asParsedSense(d.parsed ?? null));
  // Mahan Kosh pointer-only rows ("ਦੇਖੋ, ਮੰਞੁ.") become one "ਦੇਖੋ" line of links (#23); their
  // targets are checked here too.
  const pointerTargets = definitions.flatMap((d) =>
    (d.dict_sources as unknown as { code: string } | null)?.code === "mahan_kosh" ? (parseMkPointer(d.definition_text) ?? []).map((p) => p.target) : []
  );
  const xrefTargets = [...collectXrefTargets(parsedSenses), ...pointerTargets];
  const xrefVariants = [...new Set(xrefTargets.flatMap((t) => [t, t.normalize("NFC")]))];
  const siglaCodes = [...new Set(examples.map((x) => x.citation_siglum).filter((s): s is string => !!s))];
  const [{ data: xrefRows }, { data: siglaRows }, { data: curatorOnlyRows }] = await Promise.all([
    xrefVariants.length > 0 ? db.from("words").select("gurmukhi").in("gurmukhi", xrefVariants) : EMPTY,
    siglaCodes.length > 0
      ? db
          .from("citation_sigla")
          .select("siglum, title")
          .eq("source_code", "shackle")
          .in("siglum", siglaCodes)
      : EMPTY,
    // Curator mode marks the sources the public can't see (#258).
    curator ? db.from("source_rights").select("code").eq("visibility", "curator") : EMPTY,
  ]);
  const curatorOnly = new Set(((curatorOnlyRows ?? []) as Array<{ code: string }>).map((r) => r.code));
  const linkableXrefs = new Set<string>();
  for (const r of (xrefRows ?? []) as { gurmukhi: string }[]) {
    linkableXrefs.add(nfdNormalize(r.gurmukhi));
  }
  const siglaTitle = new Map<string, string>();
  for (const r of (siglaRows ?? []) as { siglum: string; title: string | null }[]) {
    if (r.title) siglaTitle.set(r.siglum, r.title);
  }

  // Group definitions by source
  const defsBySource = new Map<string, { sourceName: string; sourceUrl: string | null; language: string | null; provenance: string | null; reviewStatus: string | null; defs: DefinitionWithSource[] }>();
  for (const def of definitions) {
    // A Shackle cross-reference whose target the extraction lost reads only
    // "(cross-reference)" (#131): meaningless to a reader, so curator-only.
    if (!curator && def.definition_text === "(cross-reference)" && seeTargets(def.cross_refs).length === 0) continue;
    const src = def.dict_sources as unknown as { code: string; name: string; url: string | null; language: string | null } | null;
    const key = src?.code ?? "unknown";
    if (!defsBySource.has(key)) {
      defsBySource.set(key, { sourceName: src?.name ?? key, sourceUrl: src?.url ?? null, language: src?.language ?? null, provenance: def.provenance ?? null, reviewStatus: def.review_status ?? null, defs: [] });
    }
    defsBySource.get(key)!.defs.push(def);
  }

  // Occurrences — group by raag
  type LineCommentary = {
    body_unicode: string;
    language: string;
    caveat: string | null;
    translation_sources: {
      code: string; name: string; author: string | null; kind: string;
      notes: string | null; url: string | null;
    } | null;
  };
  type OccRow = {
    id: number;
    position: number;
    lines: {
      id: number; ref: string; ang: number; line_no: number; gurmukhi: string;
      translation_en: string | null; transliteration_en: string | null;
      shabad_id: number;
      sources: SourceMeta | null;
      shabads: { id: number; raag_english: string | null; writer_english: string | null } | null;
      line_translations: LineCommentary[] | null;
    } | null;
  };
  const rows = (occsResult.data ?? []) as unknown as OccRow[];
  const grouped = new Map<string, OccRow[]>();
  for (const occ of rows) {
    const raag = occ.lines?.shabads?.raag_english ?? "Unknown";
    if (!grouped.has(raag)) grouped.set(raag, []);
    grouped.get(raag)!.push(occ);
  }

  function HighlightedLine({ text, target }: { text: string; target: string }) {
    // Whole words only: a match inside a longer word would split it (#347).
    const span = wordSpan(text, target);
    if (!span) return <>{text}</>;
    return (
      <>
        {text.slice(0, span.start)}
        <mark style={{ background: "var(--accent-light, #f5e5d0)", borderRadius: "3px", padding: "0 2px" }}>
          {text.slice(span.start, span.end)}
        </mark>
        {text.slice(span.end)}
      </>
    );
  }

  // Grammar display helpers
  const GRAMMAR_LABELS: Record<string, string> = {
    noun: "Noun", verb: "Verb", adjective: "Adjective", adverb: "Adverb",
    pronoun: "Pronoun", particle: "Particle", postposition: "Postposition",
    conjunction: "Conjunction", interjection: "Interjection", "proper noun": "Proper Noun",
    // The rest of the pos_mappings vocabulary (#29), so no normalized key shows raw.
    verb_transitive: "Verb (transitive)", verb_intransitive: "Verb (intransitive)",
    preposition: "Preposition", numeral: "Numeral", prefix: "Prefix", suffix: "Suffix",
  };
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
  // Order per-line commentaries: Sahib Singh first, Faridkot (archaic) last.
  const COMMENTARY_ORDER = ["ss_darpan", "ss_padarth", "manmohan_pa", "manmohan_en", "faridkot"];
  const commentaryRank = (code: string | undefined) => {
    const i = COMMENTARY_ORDER.indexOf(code ?? "");
    return i === -1 ? 99 : i;
  };
  // Display a grammar value: POS uses the long label table, others just capitalize.
  const fmtGrammar = (attribute: string, value: string) =>
    attribute === "pos" ? GRAMMAR_LABELS[value.toLowerCase()] ?? value : cap(value);
  // Map a source kind to the existing provenance pill.
  const KIND_PROVENANCE: Record<string, string> = { scholar: "imported", dictionary: "scraped" };

  // Usage tab (fetched in the step 2 batch).
  let phrases: Array<{ w1: string; w2: string; count: number }> = [];
  let collocates: Array<{ partner: string; count: number; pmi: number | null }> = [];
  let writerStats: Array<{ writer: string; count: number }> = [];
  if (usageData) {
    const [usage, writerRows] = usageData;
    phrases = usage.phrases.map((p) => ({ w1: p.w1 ?? "?", w2: p.w2 ?? "?", count: p.count }));
    collocates = usage.collocates.map((c) => ({ partner: c.partner ?? "?", count: c.count, pmi: c.pmi }));
    writerStats = writerRows
      .filter((r) => r.writer_english)
      .map((r) => ({ writer: r.writer_english!, count: r.occurrence_count }));
  }

  return (
    <div style={{ maxWidth: "860px", margin: "0 auto", padding: "3rem 1.5rem" }}>
      {/* Signed in as curator (/admin/login): this page is CDN-cached and can't see the httpOnly key, so hop to the curator copy. */}
      {!curator && <script dangerouslySetInnerHTML={{ __html: curatorRedirectScript() }} />}

      {/* ── Back nav ── */}
      <a href="/" style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.875rem", color: "var(--text-secondary)", textDecoration: "none", display: "inline-block", marginBottom: "2rem" }}>
        ← Back to search
      </a>

      {curator && (
        <div style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", color: "var(--text-secondary)", border: "1px dashed var(--border)", borderRadius: "6px", padding: "0.5rem 0.75rem", marginBottom: "1.5rem", display: "flex", gap: "1rem", flexWrap: "wrap" }}>
          <strong style={{ color: "var(--text-primary)" }}>Curator mode</strong>
          <a href="/admin/flags">Flag queue</a>
          <a href="/health">Data health</a>
          <a href={`/word/${encodeURIComponent(word)}?tab=${tab}`}>View as public</a>
        </div>
      )}

      {/* ── 1. Header ── */}
      <div style={{ marginBottom: "2.5rem" }}>
        <h1 className="gurmukhi-xl" style={{ marginBottom: "0.25rem" }}>
          {word}
        </h1>
        {ipaDisplay && (
          <p
            title="Display IPA (rule-derived from Gurmukhi phoneme rules)"
            style={{
              fontFamily: '"Inter", sans-serif',
              color: "var(--text-secondary)",
              fontSize: "1.05rem",
              margin: "0.15rem 0 0.4rem",
            }}
          >
            /{ipaDisplay}/
          </p>
        )}
        {inCorpus ? (
          // Per-corpus counts (#65): each number names the text it counts.
          // Falls back to the total if the stats table hasn't been refreshed.
          <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
            {corpusStats.length > 0 ? (
              corpusStats.map((s, i) => (
                <span key={i} className="badge">
                  {s.frequency.toLocaleString()} occurrences in {s.sources!.name}
                </span>
              ))
            ) : (
              <span className="badge" title="Occurrences across the ingested corpora">
                {wordRow.frequency.toLocaleString()} occurrences
              </span>
            )}
          </div>
        ) : (
          <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.4rem", flexWrap: "wrap", alignItems: "center" }}>
            <span
              className="badge"
              title="This is a dictionary head-word (base/citation form). It does not occur as this exact form in any ingested corpus."
              style={{ background: "#eceae6", color: "#5c574f" }}
            >
              Not attested in the ingested texts · dictionary head-word
            </span>
            {curator && spellingStatus === "derived_transliteration" && (
              <span
                className="badge"
                title="No Gurmukhi is printed for this word in the source (Later-Gurus appendix); the spelling shown was reverse-transliterated from Shackle's romanization and is not yet verified."
                style={{ background: "#f6ecd9", color: "#8a6d1f" }}
              >
                Gurmukhi spelling derived — unverified
              </span>
            )}
            {curator && spellingStatus === "unverified_ocr" && (
              <span
                className="badge"
                title="The Gurmukhi spelling is from OCR of the printed glossary and has not been verified against the corpus."
                style={{ background: "#f6ecd9", color: "#8a6d1f" }}
              >
                Gurmukhi spelling unverified (OCR)
              </span>
            )}
          </div>
        )}
      </div>

      {/* ── Tab Navigation ── */}
      <div style={{ marginBottom: "0.75rem" }}>
        <FlagForm wordId={wordId} contextLabel={`The entry for ${word}`} triggerLabel="Report an error in this entry" />
      </div>
      <TabNav gurmukhi={word} currentTab={tab} curator={curator} />

      {/* ── 2. Morphological variants (overview) ── */}
      {tab === "overview" && formOf.length > 0 && (
        <section style={{ marginBottom: "1.5rem" }} aria-label="Form of">
          {formOf.map((g) => (
            <div key={`${g.headword}-${g.definitionId ?? ""}`} style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.9rem", marginBottom: "0.5rem" }}>
              <span style={{ color: "var(--text-secondary)" }}>form of </span>
              <a href={`/word/${encodeURIComponent(g.headword)}`} className="gurmukhi" style={{ color: "var(--accent)", textDecoration: "none", fontSize: "1.1rem" }}>
                {g.headword}
              </a>
              <span style={{ color: "var(--text-secondary)" }}> ({sourceDisplayLabel("shackle")})</span>
              {g.gloss && <span style={{ color: "var(--text-secondary)" }}>: {g.gloss}</span>}
              <ul style={{ margin: "0.15rem 0 0 1.1rem", padding: 0 }}>
                {g.readings.map((r, i) => (
                  <li key={i}>{r.label ?? "form"}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}

      {tab === "overview" && morphForms.length > 0 && hasFormsGrid && (
        <section style={{ marginBottom: "2rem" }}>
          <SectionHeading>Forms</SectionHeading>
          <FormsTables models={formsTables} />
        </section>
      )}

      {tab === "overview" && morphForms.length > 0 && !hasFormsGrid && (
        <section style={{ marginBottom: "2rem" }}>
          <SectionHeading>Forms</SectionHeading>
          <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.85rem", color: "var(--text-secondary)" }}>
              Related forms:
            </span>
            {morphForms.map((f) => (
              <a
                key={f.gurmukhi}
                href={`/word/${encodeURIComponent(f.gurmukhi)}`}
                title={`${f.label ? `${f.label} — ` : ""}${sourceDisplayLabel(f.sourceCode)}`}
                className="gurmukhi"
                style={{ color: "var(--accent)", textDecoration: "none", fontSize: "1.1rem" }}
              >
                {f.gurmukhi}
                {(f.label || f.isHeadword) && (
                  <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.75rem", color: "var(--text-secondary)", marginLeft: "0.3rem" }}>
                    {f.label || "stem"}
                  </span>
                )}
              </a>
            ))}
          </div>
          <p style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.78rem", color: "var(--text-secondary)", margin: "0.6rem 0 0" }}>
            Forms recorded by a source (such as Shackle&rsquo;s Guru Nanak Glossary). Not a complete paradigm, and not every form found in the corpus.
          </p>
        </section>
      )}

      {/* ── 3. Definitions (overview + meanings) ── */}
      {(tab === "overview" || tab === "meanings") && defsBySource.size > 0 && (
        <section style={{ marginBottom: "2.5rem" }}>
          <SectionHeading>Definitions</SectionHeading>
          {Array.from(defsBySource.entries()).map(([code, { sourceName, language, provenance, reviewStatus, defs: rows }]) => {
            // The curator sees every row, to flag it; the public sees pointers as one line.
            const { senses: defs, pointers } = curator ? { senses: rows, pointers: [] } : splitPointerRows(code, rows);
            return (
            <div key={code} style={{ marginBottom: "1.25rem" }}>
              {/* Source name */}
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.5rem" }}>
                <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", fontWeight: 600, color: "var(--accent)" }}>
                  {sourceName}
                </span>
                {curator && <ProvenanceBadge provenance={provenance} reviewStatus={reviewStatus} />}
                {curator && curatorOnly.has(code) && (
                  <span className="badge" title="Hidden from the public until the rights holder agrees (#258)">curator only</span>
                )}
                {entryLink(code, word) && (
                  <a
                    href={entryLink(code, word)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.75rem", color: "var(--text-secondary)" }}
                  >
                    ↗
                  </a>
                )}
              </div>

              {/* Senses */}
              {defs.map((def) => {
                const parsed = asParsedSense(def.parsed ?? null);
                const gloss = secondaryGloss(def);
                // Shackle rows (#131): each row is its own printed headword, so
                // several are homographs, not senses; the gloss is split from
                // the phrases/citations printed after it; "see" targets link.
                const isShackle = code === "shackle";
                const shackle = isShackle ? splitShackleGloss(def.definition_text) : null;
                const targets = seeTargets(def.cross_refs);
                const pos = isShackle ? posByDefinition.get(def.id) : undefined;
                const seeLinks = targets.length > 0 && (
                  <>
                    see{" "}
                    {targets.map((t, i) => (
                      <span key={t}>
                        {i > 0 && ", "}
                        <a href={`/word/${encodeURIComponent(t)}`} className="gurmukhi">{t}</a>
                      </span>
                    ))}
                  </>
                );
                const mainIsPointer = !!shackle && /^see\b/.test(shackle.gloss);
                const detailIsPointer = !!shackle?.detail && /^see\b/.test(shackle.detail);
                return (
                <div key={def.id} style={{ ...CARD, paddingTop: "0.75rem", paddingBottom: "0.75rem" }}>
                  <div style={{ display: "flex", gap: "0.6rem", alignItems: "baseline" }}>
                    {defs.length > 1 && (isShackle ? (
                      <span className="gurmukhi" style={{ fontSize: "0.95rem", fontWeight: 600, color: "var(--text-secondary)", whiteSpace: "nowrap" }} title="A separate headword in Shackle's glossary that happens to share this spelling">
                        {word}{homographMark(def.sense_number ?? 1)}
                      </span>
                    ) : (
                      <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", minWidth: "1.2rem" }}>
                        {def.sense_number}.
                      </span>
                    ))}
                    {pos && (
                      <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.75rem", fontWeight: 600, background: "var(--accent-bg)", color: "var(--accent)", borderRadius: "4px", padding: "0.1rem 0.45rem", whiteSpace: "nowrap" }}>
                        {fmtGrammar("pos", pos)}
                      </span>
                    )}
                    <p className={language === "pa" ? "gurmukhi" : undefined} style={{ margin: 0, lineHeight: 1.7 }}>
                      {shackle ? (mainIsPointer && seeLinks ? seeLinks : shackle.gloss) : def.definition_text}
                      {!parsed && <CrossRefTags refs={def.cross_refs as Record<string, string> | null} />}
                    </p>
                  </div>
                  {shackle?.detail && (
                    <p style={{ margin: "0.3rem 0 0", color: "var(--text-secondary)", fontSize: "0.85rem", lineHeight: 1.6 }}>
                      {detailIsPointer && seeLinks ? seeLinks : shackle.detail}
                    </p>
                  )}
                  {gloss && (
                    <p style={{ margin: "0.35rem 0 0", color: "var(--text-secondary)", fontSize: "0.95rem", fontStyle: "italic" }}>
                      {gloss}
                    </p>
                  )}
                  {/* Structured layer decoded from the printed shorthand (#34 step 1). */}
                  {parsed && <ParsedSenseChips parsed={parsed} linkableXrefs={linkableXrefs} />}
                  {curator && (<FlagForm
                    wordId={wordId}
                    targetTable="definitions"
                    targetId={def.id}
                    contextLabel={`Definition${defs.length > 1 ? ` ${def.sense_number}` : ""} (${sourceName})`}
                  />)}
                </div>
                );
              })}
              {pointers.length > 0 && (
                <p style={{ margin: "0.4rem 0 0", fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                  <span className="gurmukhi">ਦੇਖੋ</span>:{" "}
                  {pointers.map((p, i) => {
                    const label = p.sense === null ? p.target : `${p.target} §${p.sense}`;
                    return (
                      <span key={`${p.target}:${p.sense}`}>
                        {i > 0 && ", "}
                        {linkableXrefs.has(nfdNormalize(p.target)) ? (
                          <a href={`/word/${encodeURIComponent(p.target)}`} className="gurmukhi">{label}</a>
                        ) : (
                          <span className="gurmukhi">{label}</span>
                        )}
                      </span>
                    );
                  })}
                </p>
              )}
            </div>
            );
          })}
        </section>
      )}

      {/* ── Meanings empty state ── */}
      {tab === "meanings" && defsBySource.size === 0 && (
        <EmptyState>No dictionary definitions ingested for this word yet.</EmptyState>
      )}

      {/* ── Examples / attestations (overview + meanings) ── */}
      {(tab === "overview" || tab === "meanings") && examples.length > 0 && (
        <section style={{ marginBottom: "2.5rem" }}>
          <SectionHeading>Examples</SectionHeading>
          <p style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", color: "var(--text-secondary)", margin: "0 0 0.75rem", lineHeight: 1.5 }}>
            Attestations cited in A Guru Nanak Glossary (Christopher Shackle), with the Adi Granth reference.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
            {examples.map((x) => {
              const base = x.citation_siglum ? siglaTitle.get(x.citation_siglum) ?? x.citation_siglum : x.citation_raw ?? "";
              const loc = [x.citation_hymn, x.citation_verse].filter(Boolean).join(".");
              const author = x.citation_author ? ` (${x.citation_author})` : "";
              const citation = `${base}${loc ? ` ${loc}` : ""}${author}`.trim();
              return (
                <div key={x.id} style={{ ...CARD, marginBottom: 0, padding: "0.65rem 1rem" }}>
                  {x.translation ? (
                    <div style={{ fontFamily: '"Crimson Pro", Georgia, serif', fontSize: "1.05rem", color: "var(--text-primary)", lineHeight: 1.5 }}>
                      &ldquo;{x.translation}&rdquo;
                    </div>
                  ) : (
                    <div style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.85rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
                      Attested (no translation printed)
                    </div>
                  )}
                  {citation && (
                    <div style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.78rem", color: "var(--text-secondary)", marginTop: "0.3rem" }}>
                      — {citation}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Pronunciation (overview + pronunciation) ── */}
      {(tab === "overview" || tab === "pronunciation") && (
        <section style={{ marginBottom: "2.5rem" }}>
          <SectionHeading>Pronunciation</SectionHeading>
          <div style={CARD}>
            {ipaDisplay ? (
              <div style={{ display: "flex", gap: "0.75rem", alignItems: "baseline", marginBottom: romanIso || romanPractical ? "0.5rem" : 0 }}>
                <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", minWidth: "7rem" }}>IPA</span>
                <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "1.05rem" }}>/{ipaDisplay}/</span>
              </div>
            ) : (
              <EmptyState>No IPA generated yet.</EmptyState>
            )}
            {romanIso && (
              <div style={{ display: "flex", gap: "0.75rem", alignItems: "baseline", marginBottom: romanPractical ? "0.5rem" : 0 }}>
                <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", minWidth: "7rem" }}>ISO 15919</span>
                <span style={{ fontStyle: "italic" }}>{romanIso}</span>
              </div>
            )}
            {romanPractical && (
              <div style={{ display: "flex", gap: "0.75rem", alignItems: "baseline" }}>
                <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", minWidth: "7rem" }}>Practical</span>
                <span style={{ fontStyle: "italic" }}>{romanPractical}</span>
              </div>
            )}
          </div>
          {curator && tab === "pronunciation" && (
            <EmptyState>Audio pronunciation is planned for a later phase.</EmptyState>
          )}
        </section>
      )}

      {/* ── 4. Grammar (grammar tab) ── */}
      {tab === "grammar" && grammarView.length > 0 && (
        <section style={{ marginBottom: "2.5rem" }}>
          <SectionHeading>Grammar</SectionHeading>

          {/* Honest framing: every value shown is read from a named source. */}
          {curator && <p style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: 1.65, marginBottom: "1.25rem", maxWidth: "44rem" }}>
            Every entry here is read from a named source: Prof. Sahib Singh&apos;s grammar
            notes in his <em>Sri Guru Granth Sahib Darpan</em> pad-arth (with the line
            cited), Christopher Shackle&apos;s <em>A Guru Nanak Glossary</em>, or, for part
            of speech, the marker that opens each sense in Bhai Kahn Singh Nabha&apos;s{" "}
            <em>Mahan Kosh</em>. Where sources read a word differently we show both rather
            than choose between them. Where no source gives a word&apos;s gender, number or
            case, we leave it blank rather than infer it from the spelling. Expand
            &ldquo;How we determined this&rdquo; on any entry to see its source.
          </p>}

          {grammarView.map((av: AttributeView) => {
            const lead: AttributeReading = av.readings[0];
            const others = av.readings.slice(1);
            const leadSource = lead.attestations[0];
            return (
              <div key={av.attribute} style={{ ...CARD, marginBottom: "0.75rem" }}>
                <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                  <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.7rem", textTransform: "uppercase", letterSpacing: "0.05em", color: "var(--text-secondary)" }}>
                    {av.label}
                  </span>
                  <span className="badge">{fmtGrammar(av.attribute, lead.value)}</span>
                  {lead.attestations.length > 1 && (
                    <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.7rem", fontWeight: 600, color: "#1d7333", background: "#e1f1e6", borderRadius: "999px", padding: "0.05rem 0.5rem" }}>
                      Corroborated by {lead.attestations.length} sources
                    </span>
                  )}
                  {av.conflict && (
                    <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.68rem", fontWeight: 500, color: "var(--text-secondary)", opacity: 0.75 }}>
                      · other readings differ
                    </span>
                  )}
                  {av.polysemy && (
                    <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.7rem", fontWeight: 600, color: "#5c574f", background: "#eceae6", borderRadius: "999px", padding: "0.05rem 0.5rem" }}>
                      Multiple senses
                    </span>
                  )}
                  <span style={{ marginLeft: "auto" }}>
                    {curator && <ProvenanceBadge provenance={KIND_PROVENANCE[leadSource.sourceKind]} reviewStatus={leadSource.verified ? "approved" : "unreviewed"} />}
                  </span>
                </div>

                {/* Polysemy: the same source simply lists more than one value (senses).
                    Shown neutrally, with no "we may be wrong" framing. */}
                {av.polysemy && others.map((r) => (
                  <div key={r.value} style={{ marginTop: "0.5rem", fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
                    <span className="badge" style={{ marginRight: "0.4rem", opacity: 0.85 }}>{fmtGrammar(av.attribute, r.value)}</span>
                    Also recorded by {r.attestations[0].sourceLabel} as a separate sense.
                  </div>
                ))}

                {/* Conflict: a source reads it differently. We are not the authority,
                    so both readings are presented plainly for the reader to weigh. */}
                {av.conflict && others.map((r) => (
                  <div key={r.value} style={{ marginTop: "0.55rem", fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
                    <span className="badge" style={{ marginRight: "0.4rem", opacity: 0.85 }}>
                      {fmtGrammar(av.attribute, r.value)}
                    </span>
                    {`${r.attestations[0].sourceLabel} reads it this way. Both readings are recorded here so you can weigh them.`}
                  </div>
                ))}

                {curator && (<FlagForm
                  wordId={wordId}
                  targetTable="word_grammar"
                  contextLabel={`Grammar — ${av.label}: ${fmtGrammar(av.attribute, lead.value)}`}
                />)}

                <details style={{ marginTop: "0.65rem", fontFamily: '"Inter", sans-serif', fontSize: "0.85rem" }}>
                  <summary style={{ cursor: "pointer", color: "var(--accent)", fontWeight: 600 }}>
                    How we determined this
                  </summary>
                  <div style={{ marginTop: "0.55rem", color: "var(--text-secondary)", lineHeight: 1.6, display: "flex", flexDirection: "column", gap: "0.7rem" }}>
                    {av.readings.map((r) => (
                      <div key={r.value}>
                        <div style={{ color: "var(--text-primary)", fontWeight: 600 }}>{fmtGrammar(av.attribute, r.value)}</div>
                        {r.attestations.map((a, i) => (
                          <div key={i} style={{ marginTop: "0.35rem" }}>
                            <div style={{ fontWeight: 600 }}>{a.sourceLabel}</div>
                            {a.rawLabel && <div>Recorded in the source as &ldquo;{a.rawLabel}&rdquo;.</div>}
                            {a.explanation && <div>{a.explanation}</div>}
                            {a.citation && <div style={{ fontStyle: "italic", marginTop: "0.2rem" }}>Source: {a.citation}</div>}
                            <div style={{ marginTop: "0.25rem", fontSize: "0.78rem" }}>
                              Read from a cited source
                              {" · "}
                              {a.verified ? "Verified against source" : "Extraction not yet verified"}
                            </div>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </details>
              </div>
            );
          })}
        </section>
      )}

      {/* ── Grammar empty state ── */}
      {tab === "grammar" && grammarView.length === 0 && (
        <EmptyState>No source states this word&apos;s grammar yet. We show grammar only where a source states it.</EmptyState>
      )}

      {/* ── 5. Etymology (etymology tab) ── */}
      {tab === "etymology" && etymology.length > 0 && (
        <section style={{ marginBottom: "2.5rem" }}>
          <SectionHeading>Etymology</SectionHeading>

          {/* Provenance framing (#48): the origin-language fact on a Mahan Kosh
              row is Kahn Singh's own printed marker, decoded via his 1930 key —
              a citation, not our judgment. Only the external dictionary gloss
              (Monier-Williams / Steingass / Platts) is our best-judgment layer. */}
          {curator && etymology.some((e) => e.provenance === "rule_derived") && (
            <p style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: 1.65, marginBottom: "1rem", maxWidth: "44rem" }}>
              Rows marked <em>Mahan Kosh</em> cite the origin marker Kahn Singh Nabha printed in
              that entry (ਸੰ. Sanskrit, ਫ਼ਾ. Persian, ਅ਼. Arabic, …), decoded via his own 1930
              key — the quoted entry text is shown under each row. Where we add a meaning from
              Monier-Williams, Steingass, or Platts, that lookup is <em>our</em> best-judgment
              match of the cited root against those dictionaries, and is labeled as such.
            </p>
          )}

          <div style={CARD}>
            {etymology.map((e, i) => {
              const mahanKoshOrigin = e.provenance === "rule_derived";
              return (
              <div key={e.id} style={{ display: "flex", gap: "0.75rem", alignItems: "baseline", flexWrap: "wrap", marginBottom: i < etymology.length - 1 ? "0.75rem" : 0 }}>
                <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", fontWeight: 600, color: "var(--accent)", minWidth: "5rem" }}>
                  {e.origin_language}
                </span>
                <div style={{ flex: 1, minWidth: "12rem" }}>
                  <div>
                    {e.root_form && (
                      <span className="gurmukhi" style={{ marginRight: "0.4rem" }}>{e.root_form}</span>
                    )}
                    {e.root_form_roman && (
                      <span style={{ fontStyle: "italic", color: "var(--text-secondary)", fontSize: "0.9rem", marginRight: "0.4rem" }}>
                        ({e.root_form_roman})
                      </span>
                    )}
                    {mahanKoshOrigin ? (
                      <span
                        className="badge"
                        title="Origin marker printed in this word's Mahan Kosh entry, decoded via the 1930 ਸੰਕੇਤ key. The quoted entry text is below."
                      >
                        Mahan Kosh
                      </span>
                    ) : curator ? (
                      <ProvenanceBadge provenance={e.provenance ?? null} reviewStatus={e.review_status ?? null} />
                    ) : null}
                  </div>
                  {e.derivation_note && (
                    <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", margin: "0.3rem 0 0" }}>
                      {e.derivation_note}
                      {mahanKoshOrigin && (
                        <span
                          title="Our lookup of the cited root in the named dictionary, choosing the vocalization closest to this word's pronunciation. Best judgment, not scholar-verified."
                          style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.68rem", fontWeight: 600, color: "#8a6d1f", background: "#f7efd8", borderRadius: "999px", padding: "0.05rem 0.5rem", marginLeft: "0.4rem", whiteSpace: "nowrap" }}
                        >
                          our lookup — best judgment
                        </span>
                      )}
                    </p>
                  )}
                  {e.source_text && (
                    <p className="gurmukhi" style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: "0.3rem 0 0", fontStyle: "italic" }}>
                      {e.source_text}
                    </p>
                  )}
                  {/* Structured Shackle markers: CDIAL number, doublets, hedging. */}
                  {(e.cdial || e.doublet_of?.length || e.compare_forms?.length || e.is_hypothetical || (e.doubtful && e.doubtful !== "no")) && (
                    <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap", alignItems: "center", marginTop: "0.4rem", fontFamily: '"Inter", sans-serif', fontSize: "0.75rem" }}>
                      {e.cdial != null && (
                        <span className="badge" title="Turner, A Comparative Dictionary of the Indo-Aryan Languages — head-word number">
                          CDIAL №{e.cdial}
                        </span>
                      )}
                      {e.is_hypothetical && (
                        <span style={{ color: "var(--text-secondary)" }} title="Reconstructed form, not directly attested (Shackle marks these with *)">
                          * hypothetical
                        </span>
                      )}
                      {e.doubtful && e.doubtful !== "no" && (
                        <span style={{ color: "var(--text-secondary)" }} title="Shackle's own hedging (? doubtful, ?? very doubtful)">
                          {e.doubtful === "very-doubtful" ? "?? very doubtful" : "? doubtful"}
                        </span>
                      )}
                      {e.doublet_of?.length ? (
                        <span style={{ color: "var(--text-secondary)" }}>doublet of {e.doublet_of.join(", ").toLowerCase()}</span>
                      ) : null}
                      {e.compare_forms?.length ? (
                        <span style={{ color: "var(--text-secondary)" }}>cf. {e.compare_forms.join(", ").toLowerCase()}</span>
                      ) : null}
                    </div>
                  )}
                  {curator && (<FlagForm
                    wordId={wordId}
                    targetTable="etymology"
                    targetId={e.id}
                    contextLabel={`Etymology — ${e.origin_language}${e.root_form_roman ? ` (${e.root_form_roman})` : ""}`}
                  />)}
                </div>
              </div>
              );
            })}
          </div>
        </section>
      )}

      {/* ── Etymology empty state ── */}
      {tab === "etymology" && etymology.length === 0 && (
        <EmptyState>No etymology recorded yet.{curator && " Cross-dictionary roots (Sanskrit, Farsi, Arabic) arrive in a later phase."}</EmptyState>
      )}

      {/* ── Usage (usage tab) ── */}
      {tab === "usage" && (
        <>
          <section style={{ marginBottom: "2.5rem" }}>
            <SectionHeading>Common phrases</SectionHeading>
            {phrases.length === 0 ? (
              <EmptyState>No recurring two-word phrases for this word.</EmptyState>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                {phrases.map((p, i) => (
                  <div key={i} style={{ ...CARD, marginBottom: 0, display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "0.6rem 1rem" }}>
                    <span className="gurmukhi" style={{ fontSize: "1.2rem" }}>
                      <span style={{ color: p.w1 === word ? "var(--accent)" : "inherit", fontWeight: p.w1 === word ? 600 : 400 }}>{p.w1}</span>
                      {" "}
                      <span style={{ color: p.w2 === word ? "var(--accent)" : "inherit", fontWeight: p.w2 === word ? 600 : 400 }}>{p.w2}</span>
                    </span>
                    <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", color: "var(--text-secondary)" }}>{p.count}×</span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section style={{ marginBottom: "2.5rem" }}>
            <SectionHeading>Frequently appears near</SectionHeading>
            {collocates.length === 0 ? (
              <EmptyState>No strong collocations (within 3 words) for this word.</EmptyState>
            ) : (
              <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
                {collocates.map((c, i) => (
                  <a
                    key={i}
                    href={`/word/${encodeURIComponent(c.partner)}`}
                    title={`${c.count}× nearby${c.pmi != null ? ` · PMI ${c.pmi.toFixed(1)}` : ""}`}
                    style={{ ...CARD, marginBottom: 0, padding: "0.4rem 0.8rem", textDecoration: "none", display: "inline-flex", alignItems: "baseline", gap: "0.4rem" }}
                  >
                    <span className="gurmukhi" style={{ fontSize: "1.1rem", color: "var(--accent)" }}>{c.partner}</span>
                    <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.75rem", color: "var(--text-secondary)" }}>{c.count}×</span>
                  </a>
                ))}
              </div>
            )}
          </section>

          <section style={{ marginBottom: "2.5rem" }}>
            <SectionHeading>Most used by</SectionHeading>
            {writerStats.length === 0 ? (
              <EmptyState>No writer breakdown available yet.</EmptyState>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                {writerStats.map((ws, i) => (
                  <div key={i} style={{ ...CARD, marginBottom: 0, display: "flex", justifyContent: "space-between", alignItems: "baseline", padding: "0.6rem 1rem" }}>
                    <span style={{ fontFamily: '"Inter", sans-serif' }}>{ws.writer}</span>
                    <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", color: "var(--text-secondary)" }}>{ws.count.toLocaleString()}×</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* ── 6. Occurrences (occurrences tab) ── */}
      {tab === "occurrences" && (
      <section>
        <SectionHeading>
          Occurrences
          {wordRow.frequency > 0 && (
            <span style={{ fontWeight: 400, marginLeft: "0.5rem", textTransform: "none", letterSpacing: 0 }}>
              ({((occPage - 1) * OCC_PAGE_SIZE + 1).toLocaleString()}–{Math.min(occPage * OCC_PAGE_SIZE, wordRow.frequency).toLocaleString()} of {wordRow.frequency.toLocaleString()})
            </span>
          )}
        </SectionHeading>

        {grouped.size === 0 && (
          <p style={{ color: "var(--text-secondary)", fontStyle: "italic" }}>
            No occurrences indexed yet.
          </p>
        )}

        {Array.from(grouped.entries()).map(([raag, occs]) => (
          <div key={raag} style={{ marginBottom: "2rem" }}>
            <h3 style={{ fontSize: "1rem", fontStyle: "italic", color: "var(--text-secondary)", marginBottom: "0.75rem", borderBottom: "1px solid var(--border)", paddingBottom: "0.25rem" }}>
              {raag}
            </h3>
            {occs.map((occ) => {
              const line = occ.lines;
              if (!line) return null;
              return (
                <div key={occ.id} style={{ ...CARD, marginBottom: "0.75rem" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: "0.6rem" }}>
                    {/* Opens the line in its shabad (the viewer, #146), for
                        every corpus; each pages in its own unit (Bhai Gurdas:
                        the vaar; Dasam Bani: its own angs). */}
                    <a href={lineHref(line.ref, curator)} style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", color: "var(--accent)", fontWeight: 500 }}>
                      {placeLabel(line.sources, line.ang)}
                      {line.sources && !isSggs(line.sources) && <>{" · "}{line.sources.name}</>}
                    </a>
                    {line.shabads?.writer_english && (
                      <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                        {line.shabads.writer_english}
                      </span>
                    )}
                  </div>
                  <p className="gurmukhi-lg" style={{ marginBottom: "0.4rem" }}>
                    <HighlightedLine text={line.gurmukhi} target={word} />
                  </p>
                  {line.transliteration_en && (
                    <p style={{ fontStyle: "italic", color: "var(--text-secondary)", fontSize: "0.95rem", marginBottom: "0.4rem" }}>
                      {line.transliteration_en}
                    </p>
                  )}
                  {line.translation_en && (
                    <p style={{ color: "var(--text-secondary)", fontSize: "1rem" }}>
                      {line.translation_en}
                    </p>
                  )}

                  {line.line_translations && line.line_translations.length > 0 && (
                    <details style={{ marginTop: "0.65rem", fontFamily: '"Inter", sans-serif' }}>
                      <summary style={{ cursor: "pointer", color: "var(--accent)", fontWeight: 600, fontSize: "0.82rem" }}>
                        Commentaries &amp; translations ({line.line_translations.length})
                      </summary>
                      <div style={{ marginTop: "0.6rem", display: "flex", flexDirection: "column", gap: "0.85rem" }}>
                        {[...line.line_translations]
                          .sort((a, b) => commentaryRank(a.translation_sources?.code) - commentaryRank(b.translation_sources?.code))
                          .map((c, i) => {
                            const src = c.translation_sources;
                            return (
                              <div key={i} style={{ borderLeft: "2px solid var(--border)", paddingLeft: "0.7rem" }}>
                                <div style={{ fontSize: "0.76rem", color: "var(--text-secondary)", fontWeight: 600, marginBottom: "0.2rem" }}>
                                  {src?.name}{src?.author ? ` · ${src.author}` : ""}
                                  {src?.kind === "padarth" ? " · word meanings" : ""}
                                </div>
                                <p
                                  className={c.language === "pa" ? "gurmukhi" : undefined}
                                  style={{ margin: 0, color: "var(--text-primary)", lineHeight: 1.7, fontSize: c.language === "pa" ? "1.05rem" : "0.95rem" }}
                                >
                                  {c.body_unicode}
                                </p>
                                {(c.caveat ?? src?.notes) && (
                                  <p style={{ margin: "0.25rem 0 0", fontSize: "0.72rem", color: "var(--text-secondary)", fontStyle: "italic" }}>
                                    {c.caveat ?? src?.notes}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        <p style={{ margin: 0, fontSize: "0.72rem", color: "var(--text-secondary)" }}>
                          Punjabi commentaries are shown in the original, not machine-translated. Sourced via BaniDB.
                        </p>
                      </div>
                    </details>
                  )}
                </div>
              );
            })}
          </div>
        ))}

        {wordRow.frequency > OCC_PAGE_SIZE && (
          <nav style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: "1.5rem", paddingTop: "1rem", borderTop: "1px solid var(--border)", fontFamily: '"Inter", sans-serif', fontSize: "0.9rem" }}>
            {occPage > 1 ? (
              <a href={curatorHref(`/word/${encodeURIComponent(word)}?tab=occurrences&page=${occPage - 1}`, curator)} style={{ color: "var(--accent)", textDecoration: "none" }}>← Previous</a>
            ) : <span />}
            <span style={{ color: "var(--text-secondary)" }}>
              Page {occPage} of {Math.max(1, Math.ceil(wordRow.frequency / OCC_PAGE_SIZE)).toLocaleString()}
            </span>
            {occPage * OCC_PAGE_SIZE < wordRow.frequency ? (
              <a href={curatorHref(`/word/${encodeURIComponent(word)}?tab=occurrences&page=${occPage + 1}`, curator)} style={{ color: "var(--accent)", textDecoration: "none" }}>Next →</a>
            ) : <span />}
          </nav>
        )}
      </section>
      )}

      {/* ── Dictionaries (curator only): linked dictionary entries ── */}
      {curator && tab === "dictionaries" && (
        <section style={{ marginBottom: "2.5rem" }}>
          <SectionHeading>Dictionaries</SectionHeading>
          <DictionaryEntries groups={dictEntryGroups(dictLinks)} />
        </section>
      )}

      {/* ── 7. Sources & provenance (sources tab) ── */}
      {tab === "sources" && (
        <section>
          <SectionHeading>Sources &amp; provenance</SectionHeading>
          {defsBySource.size === 0 && grammar.length === 0 && (
            <EmptyState>No sourced data yet for this word.</EmptyState>
          )}
          {defsBySource.size > 0 &&
            Array.from(defsBySource.entries()).map(([key, group]) => (
              <div key={key} style={{ ...CARD, display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
                <div>
                  <span style={{ fontFamily: '"Inter", sans-serif', fontWeight: 600 }}>{group.sourceName}</span>
                  <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.85rem", color: "var(--text-secondary)", marginLeft: "0.5rem" }}>
                    {group.defs.length} {group.defs.length === 1 ? "sense" : "senses"}
                  </span>
                </div>
                <ProvenanceBadge provenance={group.provenance} reviewStatus={group.reviewStatus} />
              </div>
            ))}

          {/* Grammar provenance: every value is read from a named source. */}
          {grammarView.length > 0 && (
            <div style={{ ...CARD, display: "flex", justifyContent: "space-between", alignItems: "center", gap: "1rem" }}>
              <div>
                <span style={{ fontFamily: '"Inter", sans-serif', fontWeight: 600 }}>Grammar analysis</span>
                <span style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.85rem", color: "var(--text-secondary)", marginLeft: "0.5rem" }}>
                  read from Sahib Singh&apos;s pad-arth, Shackle&apos;s glossary and Mahan Kosh part-of-speech markers (see the Grammar tab for each value&apos;s source)
                </span>
              </div>
              <ProvenanceBadge provenance="imported" reviewStatus="unreviewed" />
            </div>
          )}

          {/* Planned source, pending permission (curator reminder). */}
          {curator && <div style={{ ...CARD, borderStyle: "dashed" }}>
            <span style={{ fontFamily: '"Inter", sans-serif', fontWeight: 600 }}>Planned: SikhRI — The Guru Granth Sahib Dictionary</span>
            <p style={{ fontFamily: '"Inter", sans-serif', fontSize: "0.85rem", color: "var(--text-secondary)", lineHeight: 1.6, marginTop: "0.35rem", marginBottom: 0 }}>
              We intend to incorporate SikhRI&apos;s per-word meanings and grammar, with full attribution,
              once we receive their permission. Not yet integrated.
            </p>
          </div>}
        </section>
      )}
    </div>
  );
}
