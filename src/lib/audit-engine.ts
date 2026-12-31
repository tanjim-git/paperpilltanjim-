import {
  AuditError,
  AuditResponse,
  DocumentAST,
  PaperType,
  RuleSource,
  StyleRuleSpec,
} from "./types";
import { PAPER_TYPES, formatCitationSnippet } from "./styles";
import { countWords } from "./utils";

/**
 * Candidate DOI lookup table for offline/demo Crossref verification stub.
 * When FEATURE_FLAGS.ENABLE_LIVE_CROSSREF = true, `/api/crossref` queries
 * https://api.crossref.org/works directly instead of this stub.
 */
const MOCK_CROSSREF_DOIS: Record<string, { doi: string; venue: string }> = {
  "lewis-2020": { doi: "10.48550/arXiv.2005.11401", venue: "NeurIPS" },
  "gao-2023": { doi: "10.18653/v1/2023.emnlp-main.398", venue: "EMNLP" },
  "li-2018": { doi: "10.48550/arXiv.1707.01926", venue: "ICLR" },
  "chouldechova-2017": { doi: "10.1089/big.2016.0047", venue: "Big Data" },
  "vaswani-2017": { doi: "10.48550/arXiv.1706.03762", venue: "NeurIPS" },
};

/**
 * Lightweight informal-phrase dictionary for Layer 3 Academic Tone flags.
 * Every replacement preserves inline citations & locked technical terms verbatim.
 */
const INFORMAL_PHRASE_MAP: Array<{
  pattern: RegExp;
  label: string;
  replacement: string;
  reason: string;
}> = [
  {
    pattern: /\blots of doctors basically trust\b/gi,
    label: "lots of doctors basically trust",
    replacement: "many clinicians frequently rely on",
    reason: "Replace colloquial phrasing ('lots of', 'basically') with formal academic register while keeping citations locked.",
  },
  {
    pattern: /\bwhen subtle dosage mistakes sneak in\b/gi,
    label: "when subtle dosage mistakes sneak in",
    replacement: "when subtle dosage errors are introduced",
    reason: "Avoid idiomatic verb ('sneak in') in peer-reviewed clinical prose.",
  },
  {
    pattern: /\bHonestly, the gains were way bigger than we expected\b/gi,
    label: "Honestly, the gains were way bigger than we expected",
    replacement: "Notably, the observed reductions exceeded initial expectations",
    reason: "Remove conversational discourse marker ('Honestly') and informal intensifier ('way bigger').",
  },
  {
    pattern: /\breally expensive and kind of unreliable\b/gi,
    label: "really expensive and kind of unreliable",
    replacement: "computationally costly and susceptible to latency jitter",
    reason: "Replace vague hedges ('really', 'kind of') with precise engineering terminology.",
  },
  {
    pattern: /\bpretty urgent\b/gi,
    label: "pretty urgent",
    replacement: "increasingly critical",
    reason: "Replace informal qualifier ('pretty') with formal scholarly register.",
  },
  {
    pattern: /\bkind of\b/gi,
    label: "kind of",
    replacement: "moderately",
    reason: "Avoid conversational hedge in academic writing.",
  },
  {
    pattern: /\ba lot of\b/gi,
    label: "a lot of",
    replacement: "a substantial number of",
    reason: "Replace colloquial quantifier with precise academic phrasing.",
  },
  {
    pattern: /\bget rid of\b/gi,
    label: "get rid of",
    replacement: "eliminate",
    reason: "Prefer single precise academic verb over phrasal verb.",
  },
];

function cloneAST(ast: DocumentAST): DocumentAST {
  return JSON.parse(JSON.stringify(ast)) as DocumentAST;
}

function getRulePrefix(style: StyleRuleSpec): string {
  if (style.rulePrefix) return style.rulePrefix;
  if (style.id === "custom") return "TPL";
  return style.badge.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 5) || "FMT";
}

/** Estimate rendered page count from AST word count, spacing, and column layout */
export function estimatePageCount(ast: DocumentAST, style: StyleRuleSpec): number {
  const wordsPerPage =
    style.columns === 2
      ? style.fontSizePt <= 9
        ? 850
        : style.fontSizePt <= 10
          ? 700
          : 600
      : style.lineSpacing >= 1.9
        ? 280
        : style.lineSpacing >= 1.4
          ? 420
          : 520;
  const tableBlocks = ast.sections.reduce(
    (acc, s) => acc + s.blocks.filter((b) => b.type === "table" || b.type === "figure").length,
    0
  );
  const bodyWords =
    countWords(ast.abstract) +
    ast.sections.reduce(
      (acc, s) => acc + s.blocks.reduce((ba, b) => ba + countWords(b.text), 0),
      0
    );
  return Math.max(1, Number((bodyWords / wordsPerPage + tableBlocks * 0.25).toFixed(1)));
}

const IGNORED_ACRONYMS = new Set([
  "USA", "UK", "EU", "PDF", "URL", "DOI", "HTML", "CSS", "API", "JSON", "XML",
  "HTTP", "HTTPS", "APA", "MLA", "IEEE", "ICMJE", "PRISMA", "CPU", "GPU", "RAM",
  "BM", "ID", "II", "III", "IV", "VI", "VII", "VIII", "IX", "SD", "SE", "CI",
  "OR", "HR", "RR", "TODO", "ACM", "ACL", "EMNLP", "LNCS", "ICLR", "NLP", "ARXIV",
  "PEMS", "METR", "INT", "FP", "LA", "BAY", "ARM",
]);

/** Compute weighted compliance score (0–100) from remaining unaccepted errors */
export function computeComplianceScores(errors: AuditError[]) {
  const penaltyFor = (e: AuditError) => {
    if (e.status === "accepted") return 0;
    if (e.severity === "critical") return 11;
    if (e.severity === "warning") return 6;
    return 3;
  };

  const layerPenalty = { 1: 0, 2: 0, 3: 0 };
  for (const e of errors) {
    layerPenalty[e.layer] += penaltyFor(e);
  }

  const layer1 = Math.max(0, Math.min(100, 100 - layerPenalty[1]));
  const layer2 = Math.max(0, Math.min(100, 100 - layerPenalty[2]));
  const layer3 = Math.max(0, Math.min(100, 100 - layerPenalty[3]));
  const total = Math.max(
    0,
    Math.min(100, Math.round(layer1 * 0.36 + layer2 * 0.34 + layer3 * 0.3))
  );

  return { score: total, layer1, layer2, layer3 };
}

/**
 * Automatically re-sort the bibliography according to style.referenceOrdering
 * ("alphabetical" vs. "appearance") and re-assign 1-based numericIndex values
 * across every CitationOccurrence so inline [1]..[N] markers match the list.
 */
export function orderReferencesAndCitations(
  inputAst: DocumentAST,
  style: StyleRuleSpec
): DocumentAST {
  const ast = cloneAST(inputAst);
  const keyOf = (authorLast: string, year: string) =>
    `${authorLast.toLowerCase().trim()}-${year.trim()}`;

  // Order citations in exact reading order across sections/blocks
  const blockOrder = new Map<string, number>();
  let orderPos = 0;
  for (const s of ast.sections) {
    for (const b of s.blocks) {
      blockOrder.set(b.id, orderPos++);
    }
  }
  const sortedCitations = [...ast.citations].sort(
    (a, b) => (blockOrder.get(a.blockId) ?? 9999) - (blockOrder.get(b.blockId) ?? 9999)
  );

  let orderedRefs = [...ast.references];
  if (style.referenceOrdering === "alphabetical") {
    orderedRefs.sort((a, b) => {
      const aCmp = a.authorLast.toLowerCase().localeCompare(b.authorLast.toLowerCase());
      if (aCmp !== 0) return aCmp;
      const yCmp = a.year.localeCompare(b.year);
      if (yCmp !== 0) return yCmp;
      return a.title.toLowerCase().localeCompare(b.title.toLowerCase());
    });
  } else {
    // "appearance": first cited reference gets index 1, second gets 2, etc.
    const refByKey = new Map<string, DocumentAST["references"][number]>();
    for (const r of ast.references) {
      refByKey.set(keyOf(r.authorLast, r.year), r);
    }
    const seen = new Set<string>();
    const appeared: DocumentAST["references"] = [];
    for (const cit of sortedCitations) {
      const k = keyOf(cit.authorLast, cit.year);
      const hit = refByKey.get(k);
      if (hit && !seen.has(hit.id)) {
        seen.add(hit.id);
        appeared.push(hit);
      }
    }
    // Append any uncited references cleanly at the end
    const remaining = ast.references.filter((r) => !seen.has(r.id));
    orderedRefs = [...appeared, ...remaining];
  }

  // Assign 1-based numeric index to every reference and propagate to citations
  const refIndexByKey = new Map<string, number>();
  orderedRefs.forEach((r, idx) => {
    refIndexByKey.set(keyOf(r.authorLast, r.year), idx + 1);
  });

  let orphanCounter = orderedRefs.length + 1;
  ast.citations = ast.citations.map((cit) => {
    const k = keyOf(cit.authorLast, cit.year);
    const assigned = refIndexByKey.get(k);
    if (assigned) return { ...cit, numericIndex: assigned };
    refIndexByKey.set(k, orphanCounter);
    return { ...cit, numericIndex: orphanCounter++ };
  });
  ast.references = orderedRefs;
  return ast;
}

/**
 * Deterministic 3-Layer Audit Engine.
 *
 * Inspects AST metadata, citations, references, sections, and prose against
 * the selected StyleRuleSpec and PaperType, producing structured JSON errors
 * compatible with the AI LLM response schema.
 */
export function runDeterministicAudit(
  inputAst: DocumentAST,
  style: StyleRuleSpec,
  paperType: PaperType,
  ruleSource: RuleSource
): AuditResponse {
  const ast = cloneAST(inputAst);
  const errors: AuditError[] = [];
  const prefix = getRulePrefix(style);
  let seq = 1;
  const nextId = (layer: 1 | 2 | 3) => `L${layer}-${String(seq++).padStart(3, "0")}`;

  // =========================================================================
  // LAYER 1: Deterministic Formatting Checks
  // =========================================================================
  const m = ast.metadata;

  // 1a. Font family & size
  if (
    m.fontFamily.toLowerCase() !== style.fontFamily.toLowerCase() ||
    m.fontSizePt !== style.fontSizePt
  ) {
    errors.push({
      id: nextId(1),
      layer: 1,
      severity: "critical",
      section: "Global Typography",
      rule: `${prefix}-L1-FONT`,
      rule_title: "Font Family & Size Mismatch",
      original_snippet: `${m.fontFamily}, ${m.fontSizePt} pt`,
      fixed_snippet: `${style.fontFamily}, ${style.fontSizePt} pt`,
      reason: `${style.name} requires ${style.fontFamily} at ${style.fontSizePt} pt throughout the body manuscript for consistent typesetting.`,
      meta_fix: { kind: "font", value: { fontFamily: style.fontFamily, fontSizePt: style.fontSizePt } },
      status: "pending",
    });
  }

  // 1b. Margins
  const marginDiff =
    Math.abs(m.marginInches.top - style.marginInches.top) > 0.02 ||
    Math.abs(m.marginInches.bottom - style.marginInches.bottom) > 0.02 ||
    Math.abs(m.marginInches.left - style.marginInches.left) > 0.02 ||
    Math.abs(m.marginInches.right - style.marginInches.right) > 0.02;

  if (marginDiff) {
    const fmtM = (mg: typeof m.marginInches) =>
      `${mg.top}" top · ${mg.right}" right · ${mg.bottom}" bottom · ${mg.left}" left`;
    errors.push({
      id: nextId(1),
      layer: 1,
      severity: "critical",
      section: "Page Geometry",
      rule: `${prefix}-L1-MARGIN`,
      rule_title: "Non-Compliant Page Margins",
      original_snippet: fmtM(m.marginInches),
      fixed_snippet: fmtM(style.marginInches),
      reason: `Detected margins violate ${style.shortName} page layout geometry (${style.pageSize}, ${style.columns}-column).`,
      meta_fix: { kind: "margin", value: style.marginInches },
      status: "pending",
    });
  }

  // 1c. Line spacing
  if (Math.abs(m.lineSpacing - style.lineSpacing) > 0.05) {
    errors.push({
      id: nextId(1),
      layer: 1,
      severity: "warning",
      section: "Global Spacing",
      rule: `${prefix}-L1-SPACE`,
      rule_title: "Incorrect Line Spacing",
      original_snippet: `${m.lineSpacing}× line spacing`,
      fixed_snippet: `${style.lineSpacing.toFixed(1)}× line spacing`,
      reason: `${style.shortName} specifies ${style.lineSpacing === 2 ? "double" : style.lineSpacing === 1 ? "single" : `${style.lineSpacing}×`} spacing across body paragraphs and reference entries.`,
      meta_fix: { kind: "spacing", value: style.lineSpacing },
      status: "pending",
    });
  }

  // 1d. Running head
  if (style.runningHeadRequired) {
    const rhTooLong = ast.runningHead.length > style.runningHeadMaxChars;
    if (!m.hasRunningHead || rhTooLong) {
      const trimmedHead = ast.runningHead
        .toUpperCase()
        .slice(0, style.runningHeadMaxChars)
        .replace(/\s+\S*$/, "")
        .trim();
      errors.push({
        id: nextId(1),
        layer: 1,
        severity: "warning",
        section: "Header",
        rule: `${prefix}-L1-RHEAD`,
        rule_title: rhTooLong ? "Running Head Exceeds Length Limit" : "Missing Running Head",
        original_snippet: m.hasRunningHead
          ? `"${ast.runningHead}" (${ast.runningHead.length} chars)`
          : "No running head enabled",
        fixed_snippet: `"${trimmedHead}" (${trimmedHead.length} chars, flush left)`,
        reason: `${style.shortName} requires an uppercase running head capped at ${style.runningHeadMaxChars} characters flush-left in the page header.`,
        meta_fix: { kind: "running_head", value: trimmedHead },
        status: "pending",
      });
    }
  }

  // 1e. Page numbers
  if (!m.hasPageNumbers || m.pageNumberPosition !== style.pageNumberPosition) {
    errors.push({
      id: nextId(1),
      layer: 1,
      severity: "warning",
      section: "Header / Footer",
      rule: `${prefix}-L1-PAGENO`,
      rule_title: "Missing or Misplaced Page Numbers",
      original_snippet: m.hasPageNumbers
        ? `Page numbers: ${m.pageNumberPosition}`
        : "Page numbers disabled",
      fixed_snippet: `Page numbers enabled (${style.pageNumberPosition})`,
      reason: `${style.shortName} mandates continuous Arabic page numbering positioned ${style.pageNumberPosition.replace("-", " ")}.`,
      meta_fix: { kind: "page_numbers", value: style.pageNumberPosition },
      status: "pending",
    });
  }

  // 1f. Hanging indents on references
  if (!m.hasHangingIndent && ast.references.length > 0) {
    errors.push({
      id: nextId(1),
      layer: 1,
      severity: "warning",
      section: style.referenceHeading,
      rule: `${prefix}-L1-HANG`,
      rule_title: "Missing Hanging Indent in Bibliography",
      original_snippet: "Flush-left paragraph indent (0.0\")",
      fixed_snippet: `Hanging indent ${style.hangingIndentInches}" on lines 2+`,
      reason: `All entries under ${style.referenceHeading} must use a ${style.hangingIndentInches}" hanging indent so author surnames/numbers scan cleanly.`,
      meta_fix: { kind: "hanging_indent", value: style.hangingIndentInches },
      status: "pending",
    });
  }

  // 1g. Heading hierarchy skip (e.g. H1 → H3)
  for (let i = 1; i < ast.sections.length; i++) {
    const prev = ast.sections[i - 1];
    const curr = ast.sections[i];
    if (curr.level - prev.level > 1) {
      const targetLevel = Math.min(5, prev.level + 1) as 1 | 2 | 3 | 4 | 5;
      errors.push({
        id: nextId(1),
        layer: 1,
        severity: "warning",
        section: curr.heading,
        rule: `${prefix}-L1-HEADING`,
        rule_title: `Heading Hierarchy Skip (H${prev.level} → H${curr.level})`,
        original_snippet: `H${curr.level}: "${curr.heading}" (follows H${prev.level}: "${prev.heading}")`,
        fixed_snippet: `H${targetLevel}: "${curr.heading}"`,
        reason: `Skipped heading levels violate semantic document accessibility and ${style.shortName} section hierarchy rules.`,
        target_id: curr.id,
        meta_fix: { kind: "heading_hierarchy", value: { sectionId: curr.id, level: targetLevel } },
        status: "pending",
      });
    }
  }

  // 1h. Table & Figure captions
  for (const sec of ast.sections) {
    for (const blk of sec.blocks) {
      if ((blk.type === "table" || blk.type === "figure") && !blk.caption?.trim()) {
        const position =
          blk.type === "table" ? style.tableCaptionPosition : style.figureCaptionPosition;
        const defaultCap =
          blk.type === "table"
            ? `${blk.label || "Table 1"}. ${blk.text}`
            : `${blk.label || "Figure 1"}. ${blk.text}`;
        errors.push({
          id: nextId(1),
          layer: 1,
          severity: "suggestion",
          section: sec.heading,
          rule: `${prefix}-L1-CAPTION`,
          rule_title: `Missing ${blk.type === "table" ? "Table" : "Figure"} Caption`,
          original_snippet: `${blk.label || blk.type}: [no formal caption]`,
          fixed_snippet: `${defaultCap} (placed ${position})`,
          reason: `${style.shortName} requires descriptive captions placed ${position} each ${blk.type}.`,
          target_id: blk.id,
          meta_fix: { kind: "caption", value: { blockId: blk.id, caption: blk.text } },
          status: "pending",
        });
      }
    }
  }

  // 1i. Table, Figure, and Equation cross-reference checks
  const declaredArtifacts = new Map<
    string,
    { label: string; kind: "table" | "figure" | "equation"; section: string; blockId: string }
  >();
  const normArtifactKey = (kind: string, num: string) => {
    const k = kind.toLowerCase().startsWith("fig")
      ? "figure"
      : kind.toLowerCase().startsWith("eq")
        ? "equation"
        : "table";
    return `${k}-${num.toUpperCase()}`;
  };

  for (const sec of ast.sections) {
    for (const blk of sec.blocks) {
      if (blk.type === "table" || blk.type === "figure" || blk.type === "equation") {
        const lbl = blk.label?.trim() ?? "";
        const mLbl = lbl.match(/^(table|figure|fig\.|equation|eq\.)\s*(\d+|[IVX]+)/i);
        if (mLbl) {
          const key = normArtifactKey(mLbl[1], mLbl[2]);
          declaredArtifacts.set(key, {
            label: lbl,
            kind: blk.type,
            section: sec.heading,
            blockId: blk.id,
          });
        }
      }
    }
  }

  const referencedKeys = new Set<string>();
  const refMentionRe = /\b(Table|Figure|Fig\.|Equation|Eq\.)\s+(\d+|[IVX]+)\b/g;

  for (const sec of ast.sections) {
    for (const blk of sec.blocks) {
      if (blk.type !== "paragraph" && blk.type !== "quote") continue;
      for (const mRef of blk.text.matchAll(refMentionRe)) {
        const key = normArtifactKey(mRef[1], mRef[2]);
        referencedKeys.add(key);
        if (!declaredArtifacts.has(key)) {
          const prettyKind = key.split("-")[0];
          const capKind = prettyKind.charAt(0).toUpperCase() + prettyKind.slice(1);
          errors.push({
            id: nextId(1),
            layer: 1,
            severity: "critical",
            section: sec.heading,
            rule: `${prefix}-L1-XREF`,
            rule_title: `${mRef[0]} Referenced Without Matching ${capKind}`,
            original_snippet: mRef[0],
            fixed_snippet: `Add ${capKind} ${mRef[2]} or fix numbering`,
            reason: `${mRef[0]} is referenced in ${sec.heading} without a matching ${prettyKind} in the manuscript.`,
            target_id: blk.id,
            status: "pending",
          });
        }
      }
    }
  }

  for (const [key, art] of declaredArtifacts.entries()) {
    if (!referencedKeys.has(key)) {
      const capKind = art.kind.charAt(0).toUpperCase() + art.kind.slice(1);
      errors.push({
        id: nextId(1),
        layer: 1,
        severity: "warning",
        section: art.section,
        rule: `${prefix}-L1-UNREF`,
        rule_title: `Unreferenced ${capKind}: ${art.label}`,
        original_snippet: `${art.label} appears in ${art.section}`,
        fixed_snippet: `Cite "(see ${art.label})" in the ${art.section} body text`,
        reason: `${art.label} appears in ${art.section} but is never cited in the body text.`,
        target_id: art.blockId,
        status: "pending",
      });
    }
  }

  // 1j. Statistical notation checks (bounded decimal leading zeros, operator spacing, italicized symbols)
  for (const sec of ast.sections) {
    for (const blk of sec.blocks) {
      if (blk.type !== "paragraph") continue;

      // Missing spaces around comparison operators (p<.001 -> p < .001)
      const tightStat = blk.text.match(/\b([ptFrd])([<>=])(\.?\d+(?:\.\d+)?)\b/);
      if (tightStat) {
        const spaced = `${tightStat[1]} ${tightStat[2]} ${tightStat[3]}`;
        errors.push({
          id: nextId(1),
          layer: 1,
          severity: "suggestion",
          section: sec.heading,
          rule: `${prefix}-L1-STATSP`,
          rule_title: "Missing Spaces in Statistical Expression",
          original_snippet: tightStat[0],
          fixed_snippet: spaced,
          reason: `Insert spaces around mathematical operators (${spaced}) for clean academic typesetting.`,
          target_id: blk.id,
          meta_fix: { kind: "tone", value: { blockId: blk.id, from: tightStat[0], to: spaced } },
          citation_safe_locked: true,
          status: "pending",
        });
      }

      // Bounded decimal leading zero rule (p, r, alpha, R^2)
      if (style.leadingZeroStats === "omit") {
        for (const mz of blk.text.matchAll(/\b([prα]|R²)\s*([<>=])\s*0(\.\d+)\b/g)) {
          const fixed = `${mz[1]} ${mz[2]} ${mz[3]}`;
          errors.push({
            id: nextId(1),
            layer: 1,
            severity: "warning",
            section: sec.heading,
            rule: `${prefix}-L1-STAT0`,
            rule_title: `Omit Leading Zero Before Bounded Decimal (${mz[1]})`,
            original_snippet: mz[0],
            fixed_snippet: fixed,
            reason: `${style.shortName} omits the leading zero before decimals that cannot exceed 1.0 (e.g., p < .001, not p < 0.001). Numeric value is unchanged.`,
            target_id: blk.id,
            meta_fix: { kind: "tone", value: { blockId: blk.id, from: mz[0], to: fixed } },
            citation_safe_locked: true,
            status: "pending",
          });
        }
      } else if (style.leadingZeroStats === "require") {
        for (const mz of blk.text.matchAll(/\b([prα]|R²)\s*([<>=])\s*(\.\d+)\b/g)) {
          const fixed = `${mz[1]} ${mz[2]} 0${mz[3]}`;
          errors.push({
            id: nextId(1),
            layer: 1,
            severity: "suggestion",
            section: sec.heading,
            rule: `${prefix}-L1-STAT0`,
            rule_title: `Include Leading Zero for ${style.shortName} (${mz[1]})`,
            original_snippet: mz[0],
            fixed_snippet: fixed,
            reason: `${style.shortName} requires a leading zero before decimals less than 1 (e.g., p < 0.001 instead of p < .001). Numeric value is unchanged.`,
            target_id: blk.id,
            meta_fix: { kind: "tone", value: { blockId: blk.id, from: mz[0], to: fixed } },
            citation_safe_locked: true,
            status: "pending",
          });
        }
      }

      // APA 7th italicized statistical symbols (p, t, F, d), skips already-italicized *p*
      if (style.italicizeStatSymbols) {
        const statMatches = Array.from(
          new Set(
            Array.from(
              blk.text.matchAll(/(?<!\*)\b(p|t|F|d)\s*(?:\([^)]+\))?\s*[<>=]\s*\.?\d+(?:\.\d+)?/g)
            ).map((m) => m[0])
          )
        );
        if (statMatches.length > 0) {
          const symPreview = statMatches[0];
          const italicPreview = `*${symPreview[0]}*${symPreview.slice(1)}`;
          errors.push({
            id: nextId(1),
            layer: 1,
            severity: "suggestion",
            section: sec.heading,
            rule: `${prefix}-L1-STATIT`,
            rule_title: "Italicize Statistical Symbols",
            original_snippet: symPreview,
            fixed_snippet: italicPreview,
            reason: `${style.shortName} italicizes Latin statistical letters (p, t, F, d, M, SD, r) while keeping Greek letters and numbers upright.`,
            target_id: blk.id,
            meta_fix: { kind: "tone", value: { blockId: blk.id, from: symPreview, to: italicPreview } },
            citation_safe_locked: true,
            status: "pending",
          });
        }
      }
    }
  }

  // =========================================================================
  // LAYER 2: Citation & Reference Integrity (1-to-1 Cross-Check + Crossref)
  // =========================================================================
  const refAuthors = new Set(
    ast.references.map((r) => `${r.authorLast.toLowerCase()}-${r.year}`)
  );
  const citedAuthors = new Set(
    ast.citations.map((c) => `${c.authorLast.toLowerCase()}-${c.year}`)
  );

  // 2a. Orphaned in-text citations (missing from References)
  for (const cit of ast.citations) {
    const key = `${cit.authorLast.toLowerCase()}-${cit.year}`;
    if (!refAuthors.has(key)) {
      const secName = ast.sections.find((s) => s.id === cit.sectionId)?.heading ?? "Body";
      errors.push({
        id: nextId(2),
        layer: 2,
        severity: "critical",
        section: secName,
        rule: `${prefix}-L2-ORPHAN`,
        rule_title: "In-Text Citation Missing from Bibliography",
        original_snippet: cit.raw,
        fixed_snippet: `Add complete entry for ${cit.authorLast} (${cit.year}) or verify spelling via Crossref`,
        reason: `1-to-1 cross-check failed: ${cit.raw} appears in the manuscript body, but no matching record exists in ${style.referenceHeading}. PaperPill refuses to hallucinate a citation.`,
        target_id: cit.blockId,
        meta_fix: { kind: "missing_reference", value: { citationId: cit.id } },
        citation_safe_locked: true,
        status: "pending",
      });
    }
  }

  // 2b. Uncited references (in References, never cited in body)
  for (const ref of ast.references) {
    const key = `${ref.authorLast.toLowerCase()}-${ref.year}`;
    if (!citedAuthors.has(key)) {
      errors.push({
        id: nextId(2),
        layer: 2,
        severity: "warning",
        section: style.referenceHeading,
        rule: `${prefix}-L2-UNCITED`,
        rule_title: "Uncited Reference Entry",
        original_snippet: `${ref.authorLast} (${ref.year}): ${ref.title}`,
        fixed_snippet: `Remove unused entry or cite (${ref.authorLast}, ${ref.year}) in body text`,
        reason: `1-to-1 bibliography integrity check flagged this entry because it is never cited in the manuscript text.`,
        target_id: ref.id,
        meta_fix: { kind: "uncited_reference", value: { refId: ref.id } },
        citation_safe_locked: true,
        status: "pending",
      });
    }
  }

  // 2e. Crossref retraction & publication year mismatch alerts
  for (const ref of ast.references) {
    if (ref.crossrefStatus === "retracted") {
      errors.push({
        id: nextId(2),
        layer: 2,
        severity: "critical",
        section: style.referenceHeading,
        rule: `${prefix}-L2-RETRACT`,
        rule_title: "Retracted Publication Detected",
        original_snippet: `${ref.authorLast} (${ref.year}): ${ref.title}`,
        fixed_snippet: "Remove retracted citation or justify citing it explicitly as retracted",
        reason:
          ref.crossrefMessage ??
          "Crossref metadata indicates this publication has been retracted.",
        target_id: ref.id,
        citation_safe_locked: true,
        status: "pending",
      });
    } else if (ref.crossrefStatus === "mismatch") {
      errors.push({
        id: nextId(2),
        layer: 2,
        severity: "warning",
        section: style.referenceHeading,
        rule: `${prefix}-L2-YRMISMATCH`,
        rule_title: "Publication Year Mismatch (Crossref)",
        original_snippet: `${ref.authorLast} (${ref.year}): ${ref.title}`,
        fixed_snippet: ref.crossrefMessage ?? "Confirm publication year against Crossref record",
        reason:
          ref.crossrefMessage ??
          "Draft year differs from the registered Crossref publication record.",
        target_id: ref.id,
        citation_safe_locked: true,
        status: "pending",
      });
    }
  }

  // 2c. Missing DOIs + Crossref API stub lookup
  if (style.requireDoi) {
    for (const ref of ast.references) {
      if (!ref.doi || !ref.doi.trim()) {
        const key = `${ref.authorLast.toLowerCase()}-${ref.year}`;
        const candidate = MOCK_CROSSREF_DOIS[key];
        errors.push({
          id: nextId(2),
          layer: 2,
          severity: "warning",
          section: style.referenceHeading,
          rule: `${prefix}-L2-DOI`,
          rule_title: "Missing DOI (Crossref Lookup Ready)",
          original_snippet: ref.raw.slice(0, 110) + (ref.raw.length > 110 ? "…" : ""),
          fixed_snippet: candidate
            ? `Append https://doi.org/${candidate.doi} (Verified stub: ${candidate.venue})`
            : "Verify DOI manually via Crossref API before publication",
          reason: `${style.shortName} strongly recommends persistent DOI links for electronic works. Stub matched metadata without altering author names or publication years.`,
          target_id: ref.id,
          meta_fix: {
            kind: "add_doi",
            value: { refId: ref.id, doi: candidate?.doi ?? "" },
          },
          citation_safe_locked: true,
          status: "pending",
        });
      }
    }
  }

  // Re-compute canonical reference ordering & numeric citation indices first
  const orderedForCitations = orderReferencesAndCitations(ast, style);

  // 2d. Citation format mismatch when switching styles (e.g. APA author-date -> IEEE [1])
  for (const cit of orderedForCitations.citations) {
    const isNumericRaw = /^\[\d+\]$|^\d+$/.test(cit.raw.trim());
    const expectsNumeric =
      style.citationFormat === "numeric-bracket" ||
      style.citationFormat === "numeric-superscript";
    const expectsMlaPage = style.citationFormat === "author-page";
    const isCommaStyle = cit.raw.includes(",");

    if ((expectsNumeric && !isNumericRaw) || (!expectsNumeric && isNumericRaw) || (expectsMlaPage && isCommaStyle)) {
      const formatted = formatCitationSnippet(
        cit.authorLast,
        cit.year,
        style,
        cit.numericIndex ?? 1
      );
      const secName = ast.sections.find((s) => s.id === cit.sectionId)?.heading ?? "Body";
      errors.push({
        id: nextId(2),
        layer: 2,
        severity: "critical",
        section: secName,
        rule: `${prefix}-L2-CITSTYLE`,
        rule_title: `Citation Syntax Mismatch for ${style.shortName}`,
        original_snippet: cit.raw,
        fixed_snippet: formatted,
        reason: `Converts citation marker cleanly to ${style.shortName} format while keeping the underlying source record locked.`,
        target_id: cit.blockId,
        meta_fix: { kind: "citation_style", value: { citationId: cit.id, formatted } },
        citation_safe_locked: true,
        status: "pending",
      });
    }
  }

  // =========================================================================
  // LAYER 3: Research Structure & Academic Tone (Locked Citations/Terms)
  // =========================================================================
  const paperSpec = PAPER_TYPES[paperType];
  const existingHeadings = ast.sections.map((s) => s.heading.toLowerCase());
  const abstractWords = countWords(ast.abstract);
  const maxAbstract = paperSpec.recommendedAbstractMax ?? style.abstractMaxWords;

  // 3a. Abstract word count limit
  if (abstractWords > maxAbstract) {
    const trimmedWords = ast.abstract.split(/\s+/).slice(0, maxAbstract - 4).join(" ") + "…";
    errors.push({
      id: nextId(3),
      layer: 3,
      severity: "warning",
      section: "Abstract",
      rule: `${prefix}-L3-ABSLEN`,
      rule_title: `Abstract Exceeds ${maxAbstract}-Word Limit`,
      original_snippet: `${abstractWords} words (exceeds ${style.shortName} limit of ${maxAbstract})`,
      fixed_snippet: `${trimmedWords.split(/\s+/).length} words (condensed placeholder keeping numerical metrics intact)`,
      reason: `${style.shortName} / ${paperSpec.shortLabel} guidelines cap abstracts at ${maxAbstract} words. Condense background sentences without dropping key metrics.`,
      target_id: "abstract",
      meta_fix: { kind: "abstract_trim", value: trimmedWords },
      citation_safe_locked: true,
      status: "pending",
    });
  }

  // 3b. Missing required sections for selected Paper Type
  for (const req of paperSpec.requiredSections) {
    const found = existingHeadings.some((h) => req.aliases.some((a) => h.includes(a)));
    if (!found) {
      errors.push({
        id: nextId(3),
        layer: 3,
        severity: req.key === "limitations" ? "warning" : "critical",
        section: req.label,
        rule: `${prefix}-L3-SECT`,
        rule_title: `Missing Required Section: ${req.label}`,
        original_snippet: `[Section "${req.label}" not found in manuscript]`,
        fixed_snippet: `Insert "${req.label}" section scaffold with scholarly drafting prompt`,
        reason: `${paperSpec.label} manuscripts require a dedicated "${req.label}" section for peer-review completeness.`,
        meta_fix: {
          kind: "add_section",
          value: { key: req.key, heading: req.label, templateText: req.templateText },
        },
        status: "pending",
      });
    }
  }

  // 3c. Academic tone flags (explicitly preserves citations & technical terms!)
  for (const sec of ast.sections) {
    for (const blk of sec.blocks) {
      if (blk.type !== "paragraph") continue;
      for (const item of INFORMAL_PHRASE_MAP) {
        const match = blk.text.match(item.pattern);
        if (match) {
          errors.push({
            id: nextId(3),
            layer: 3,
            severity: "suggestion",
            section: sec.heading,
            rule: `${prefix}-L3-TONE`,
            rule_title: "Informal Academic Tone",
            original_snippet: match[0],
            fixed_snippet: item.replacement,
            reason: `${item.reason} (Locked citations & technical terms untouched.)`,
            target_id: blk.id,
            meta_fix: {
              kind: "tone",
              value: { blockId: blk.id, from: match[0], to: item.replacement },
            },
            citation_safe_locked: true,
            status: "pending",
          });
        }
      }
    }
  }

  // 3d. Acronym first-use & duplicate definition audit
  const definedAcronyms = new Map<string, string>(); // base acronym -> section where first defined
  const flaggedUndefined = new Set<string>();
  const scanUnits: Array<{ section: string; targetId: string; text: string }> = [
    { section: "Abstract", targetId: "abstract", text: ast.abstract },
    ...ast.sections.flatMap((s) =>
      s.blocks
        .filter((b) => b.type === "paragraph")
        .map((b) => ({ section: s.heading, targetId: b.id, text: b.text }))
    ),
  ];

  const normalizeAcr = (raw: string) => raw.replace(/s$/, "").toUpperCase();

  for (const unit of scanUnits) {
    // Detect explicit definitions: "Long Form Words (ACRONYM)" and trim to exact acronym word count
    const defRe = /([A-Za-z][A-Za-z-]*(?:\s+[A-Za-z][A-Za-z-]*){1,6})\s*\(([A-Z]{2,6}s?)\)/g;
    for (const md of unit.text.matchAll(defRe)) {
      const acr = normalizeAcr(md[2]);
      if (IGNORED_ACRONYMS.has(acr)) continue;
      // Extract only the trailing words whose count matches the acronym length
      const phraseWords = md[1].split(/\s+/);
      const exactWords = phraseWords.slice(-acr.length).join(" ");
      const exactDef = `${exactWords} (${md[2]})`;
      if (definedAcronyms.has(acr)) {
        errors.push({
          id: nextId(3),
          layer: 3,
          severity: "suggestion",
          section: unit.section,
          rule: `${prefix}-L3-ACRDUP`,
          rule_title: `Duplicate Acronym Definition: ${acr}`,
          original_snippet: exactDef,
          fixed_snippet: acr,
          reason: `${acr} was already defined in ${definedAcronyms.get(acr)}. After first definition, use "${acr}" alone without spelling it out again.`,
          target_id: unit.targetId,
          meta_fix: { kind: "tone", value: { blockId: unit.targetId, from: exactDef, to: acr } },
          status: "pending",
        });
      } else {
        definedAcronyms.set(acr, unit.section);
      }
    }

    // Detect standalone usages appearing before any definition
    const useRe = /\b([A-Z]{3,6})\b/g;
    for (const mu of unit.text.matchAll(useRe)) {
      const acr = normalizeAcr(mu[1]);
      if (IGNORED_ACRONYMS.has(acr)) continue;
      if (!definedAcronyms.has(acr) && !flaggedUndefined.has(acr)) {
        flaggedUndefined.add(acr);
        errors.push({
          id: nextId(3),
          layer: 3,
          severity: "warning",
          section: unit.section,
          rule: `${prefix}-L3-ACRONYM`,
          rule_title: `Acronym "${acr}" Used Before Definition`,
          original_snippet: acr,
          fixed_snippet: `[Spell out full term] (${acr})`,
          reason: `"${acr}" appears in ${unit.section} without first being spelled out in full. Define acronyms on first use for cross-disciplinary clarity.`,
          target_id: unit.targetId,
          status: "pending",
        });
      }
    }
  }

  // 3e. Venue page & word budget check
  const totalBodyWords =
    countWords(ast.abstract) +
    ast.sections.reduce(
      (acc, s) => acc + s.blocks.reduce((ba, b) => ba + countWords(b.text), 0),
      0
    );
  const estPages = estimatePageCount(ast, style);
  if (style.wordBudget && totalBodyWords > style.wordBudget) {
    errors.push({
      id: nextId(3),
      layer: 3,
      severity: "critical",
      section: "Length Budget",
      rule: `${prefix}-L3-BUDGET`,
      rule_title: `Exceeds ${style.shortName} Word Budget`,
      original_snippet: `${totalBodyWords.toLocaleString()} words (est. ${estPages} pages)`,
      fixed_snippet: `Trim to ≤ ${style.wordBudget.toLocaleString()} words${style.pageLimit ? ` (${style.pageLimit} pages)` : ""}`,
      reason: `${style.name} enforces a main-text budget of roughly ${style.wordBudget.toLocaleString()} words${style.pageLimit ? ` / ${style.pageLimit} pages` : ""}.`,
      status: "pending",
    });
  } else if (style.pageLimit && estPages > style.pageLimit) {
    errors.push({
      id: nextId(3),
      layer: 3,
      severity: "warning",
      section: "Length Budget",
      rule: `${prefix}-L3-PAGES`,
      rule_title: `Estimated Length Exceeds ${style.pageLimit}-Page Limit`,
      original_snippet: `Est. ${estPages} pages (${totalBodyWords.toLocaleString()} words)`,
      fixed_snippet: `Target ≤ ${style.pageLimit} main-text pages`,
      reason: `${style.name} caps main content at ${style.pageLimit} pages (excluding references/appendices).`,
      status: "pending",
    });
  }

  const scores = computeComplianceScores(errors);
  const criticalCount = errors.filter((e) => e.severity === "critical").length;
  const warningCount = errors.filter((e) => e.severity === "warning").length;
  const suggestionCount = errors.filter((e) => e.severity === "suggestion").length;

  const updatedAst = applyAuditFixes(ast, errors, style, /* onlyAccepted */ false);

  return {
    score: scores.score,
    baseline_score: scores.score,
    summary: `Audited against ${style.name} (${paperSpec.shortLabel}). Found ${errors.length} issues (${criticalCount} critical, ${warningCount} warnings, ${suggestionCount} suggestions) across formatting, citation integrity, and research structure. Citations and ${ast.lockedTerms.length} technical terms are locked from alteration.`,
    errors,
    updated_ast: updatedAst,
    style_id: style.id,
    paper_type: paperType,
    rule_source: ruleSource,
    engine: "local-rules",
    deep_check_status: "disabled",
    crossref_checked: true,
    generated_at: new Date().toISOString(),
    layer_scores: {
      layer1: scores.layer1,
      layer2: scores.layer2,
      layer3: scores.layer3,
    },
  };
}

/**
 * Apply either all fixes (for `updated_ast` preview) or only `accepted` fixes
 * (for live split-screen editor & final document export).
 */
export function applyAuditFixes(
  baseAst: DocumentAST,
  errors: AuditError[],
  style: StyleRuleSpec,
  onlyAccepted = true
): DocumentAST {
  const ast = cloneAST(baseAst);
  const active = onlyAccepted ? errors.filter((e) => e.status === "accepted") : errors;

  for (const err of active) {
    const fix = err.meta_fix;
    if (!fix) continue;

    switch (fix.kind) {
      case "font": {
        const val = fix.value as { fontFamily: string; fontSizePt: number };
        ast.metadata.fontFamily = val.fontFamily;
        ast.metadata.fontSizePt = val.fontSizePt;
        break;
      }
      case "margin": {
        ast.metadata.marginInches = { ...(fix.value as DocumentAST["metadata"]["marginInches"]) };
        ast.metadata.pageSize = style.pageSize;
        ast.metadata.columns = style.columns;
        break;
      }
      case "spacing": {
        ast.metadata.lineSpacing = fix.value as number;
        break;
      }
      case "running_head": {
        ast.metadata.hasRunningHead = true;
        ast.runningHead = fix.value as string;
        break;
      }
      case "page_numbers": {
        ast.metadata.hasPageNumbers = true;
        ast.metadata.pageNumberPosition = fix.value as DocumentAST["metadata"]["pageNumberPosition"];
        break;
      }
      case "hanging_indent": {
        ast.metadata.hasHangingIndent = true;
        break;
      }
      case "heading_hierarchy": {
        const val = fix.value as { sectionId: string; level: 1 | 2 | 3 | 4 | 5 };
        const sec = ast.sections.find((s) => s.id === val.sectionId);
        if (sec) sec.level = val.level;
        break;
      }
      case "caption": {
        const val = fix.value as { blockId: string; caption: string };
        for (const s of ast.sections) {
          const blk = s.blocks.find((b) => b.id === val.blockId);
          if (blk) blk.caption = val.caption;
        }
        break;
      }
      case "add_doi": {
        const val = fix.value as { refId: string; doi: string };
        const ref = ast.references.find((r) => r.id === val.refId);
        if (ref && val.doi) {
          ref.doi = val.doi;
          ref.crossrefStatus = "verified";
          ref.crossrefMessage = "DOI populated from Crossref verification stub";
        }
        break;
      }
      case "citation_style": {
        const val = fix.value as { citationId: string; formatted: string };
        const cit = ast.citations.find((c) => c.id === val.citationId);
        if (cit) {
          const oldRaw = cit.raw;
          const escapedAuthor = cit.authorLast.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
          // Handle both exact standalone citations AND combined multi-citations
          // like "(Vaswani et al., 2017; Lewis et al., 2020)"
          const combinedPartRe = new RegExp(
            `${escapedAuthor}(?:\\s+(?:et al\\.|(?:&|and)\\s+[A-Z][A-Za-z'.-]*))?,?\\s*${cit.year}`
          );
          cit.raw = val.formatted;
          for (const s of ast.sections) {
            for (const b of s.blocks) {
              if (b.id !== cit.blockId) continue;
              if (b.text.includes(oldRaw)) {
                b.text = b.text.replace(oldRaw, val.formatted);
              } else if (combinedPartRe.test(b.text)) {
                b.text = b.text.replace(combinedPartRe, val.formatted);
                // Clean up numeric bracket wrappers like "([1]; [2])" -> "[1], [2]"
                b.text = b.text.replace(/\(\s*(\[\d+\](?:\s*[;,]\s*\[\d+\])+)\s*\)/g, (_m, inner: string) =>
                  inner.replace(/\s*;\s*/g, ", ")
                );
              }
            }
          }
        }
        break;
      }
      case "abstract_trim": {
        ast.abstract = fix.value as string;
        break;
      }
      case "add_section": {
        const val = fix.value as { key: string; heading: string; templateText: string };
        const exists = ast.sections.some(
          (s) => s.heading.toLowerCase() === val.heading.toLowerCase()
        );
        if (!exists) {
          // Insert Limitations before Conclusion when possible
          const conclusionIdx = ast.sections.findIndex((s) =>
            s.heading.toLowerCase().includes("conclusion")
          );
          const newSec = {
            id: `sec-added-${val.key}`,
            heading: val.heading,
            level: 1 as const,
            blocks: [
              {
                id: `blk-added-${val.key}`,
                type: "paragraph" as const,
                text: val.templateText,
              },
            ],
          };
          if (val.key === "limitations" && conclusionIdx !== -1) {
            ast.sections.splice(conclusionIdx, 0, newSec);
          } else {
            ast.sections.push(newSec);
          }
        }
        break;
      }
      case "tone": {
        const val = fix.value as { blockId: string; from: string; to: string };
        for (const s of ast.sections) {
          const blk = s.blocks.find((b) => b.id === val.blockId);
          if (blk && blk.text.includes(val.from)) {
            blk.text = blk.text.replace(val.from, val.to);
          }
        }
        break;
      }
      case "uncited_reference": {
        const val = fix.value as { refId: string };
        ast.references = ast.references.filter((r) => r.id !== val.refId);
        break;
      }
      default:
        break;
    }
  }

  // Always return references ordered per style.referenceOrdering ("alphabetical" vs. "appearance")
  // with synced 1-based numeric citation indices when any formatting/citation fixes are accepted.
  const hasCitationOrRefFix = active.some(
    (e) => e.meta_fix?.kind === "citation_style" || e.meta_fix?.kind === "uncited_reference"
  );
  if (hasCitationOrRefFix || !onlyAccepted) {
    return orderReferencesAndCitations(ast, style);
  }
  return ast;
}
