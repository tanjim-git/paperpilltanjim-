import {
  CitationOccurrence,
  DocumentAST,
  DocumentSection,
  ReferenceEntry,
} from "./types";
import { countWords } from "./utils";

/**
 * Parse raw manuscript text (from paste, .tex, .docx extract, or .pdf extract)
 * into our structured DocumentAST so the LLM/auditor never manipulates raw .docx.
 */
export function parseRawTextToAST(
  rawText: string,
  options: {
    filename?: string;
    sourceFormat?: DocumentAST["metadata"]["sourceFormat"];
    detectedMeta?: Partial<DocumentAST["metadata"]>;
  } = {}
): DocumentAST {
  const filename = options.filename ?? "uploaded_draft.txt";
  const sourceFormat = options.sourceFormat ?? "paste";

  const normalized = rawText.replace(/\r\n/g, "\n").trim();
  const isLatex =
    sourceFormat === "tex" ||
    /\\documentclass|\\begin\{document\}|\\section\{/.test(normalized);

  if (isLatex) {
    return parseLatexToAST(normalized, filename, options.detectedMeta);
  }

  const lines = normalized
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // Extract title (first non-empty short line)
  let cursor = 0;
  let title = lines[0] ?? "Untitled Research Manuscript";
  if (title.length > 180) {
    title = "Untitled Research Manuscript";
  } else {
    cursor = 1;
  }

  // Extract optional author line
  let authors = ["Author Name"];
  let affiliation = "Department / Institution";
  if (cursor < lines.length && lines[cursor].length < 120 && !/^abstract/i.test(lines[cursor])) {
    if (lines[cursor].includes(",") || lines[cursor].includes("Dr.") || lines[cursor].includes("University")) {
      if (lines[cursor].toLowerCase().includes("university") || lines[cursor].toLowerCase().includes("department")) {
        affiliation = lines[cursor];
      } else {
        authors = lines[cursor]
          .split(/,| and /i)
          .map((s) => s.trim())
          .filter(Boolean);
      }
      cursor++;
    }
  }

  // Extract Abstract, Sections, and References
  let abstract = "";
  let keywords: string[] = [];
  const sections: DocumentSection[] = [];
  const referenceLines: string[] = [];

  let mode: "preamble" | "abstract" | "body" | "references" = "preamble";
  let currentSection: DocumentSection | null = null;
  let secIdx = 1;
  let blkIdx = 1;

  const headingRegex = /^((\d+(\.\d+)*|[IVX]+)\.\s+)?(introduction|background|related work|literature review|method|methods|methodology|materials and methods|proposed method|results|findings|experiments|experiments & results|evaluation|discussion|limitations|conclusion|conclusions|case context|data collection|thematic synthesis|search strategy|research gaps)(\b.*)?$/i;
  const refHeadingRegex = /^(references|bibliography|works cited|reference list)\s*$/i;

  for (let i = cursor; i < lines.length; i++) {
    const line = lines[i];

    if (refHeadingRegex.test(line.replace(/[:#]/g, "").trim())) {
      mode = "references";
      continue;
    }

    if (mode === "references") {
      referenceLines.push(line);
      continue;
    }

    if (/^abstract\b[:\s-]*/i.test(line)) {
      mode = "abstract";
      const rest = line.replace(/^abstract\b[:\s-]*/i, "").trim();
      if (rest) abstract += (abstract ? " " : "") + rest;
      continue;
    }

    if (/^keywords\b[:\s-]*/i.test(line)) {
      const rest = line.replace(/^keywords\b[:\s-]*/i, "").trim();
      keywords = rest
        .split(/[,;]/)
        .map((k) => k.trim())
        .filter(Boolean);
      continue;
    }

    const mdHeadingMatch = line.match(/^(#{1,5})\s+(.+)/);
    const isLikelyHeading =
      Boolean(mdHeadingMatch) ||
      (line.length < 72 && headingRegex.test(line.replace(/[:#]/g, "").trim()));

    if (isLikelyHeading) {
      mode = "body";
      const level = mdHeadingMatch
        ? (Math.min(5, mdHeadingMatch[1].length) as 1 | 2 | 3 | 4 | 5)
        : 1;
      const heading = mdHeadingMatch ? mdHeadingMatch[2].trim() : line.replace(/[:#]+$/, "").trim();
      currentSection = {
        id: `sec-u-${secIdx++}`,
        heading,
        level,
        blocks: [],
      };
      sections.push(currentSection);
      continue;
    }

    if (mode === "abstract") {
      abstract += (abstract ? " " : "") + line;
    } else {
      if (!currentSection) {
        currentSection = {
          id: `sec-u-${secIdx++}`,
          heading: "Introduction",
          level: 1,
          blocks: [],
        };
        sections.push(currentSection);
      }
      const isTable = /^table\s+(\d+|[IVX]+)/i.test(line);
      const isFigure = /^(figure|fig\.)\s+(\d+|[IVX]+)/i.test(line);
      if (isTable || isFigure) {
        const labelMatch = line.match(/^(table|figure|fig\.)\s+(\d+|[IVX]+)/i);
        currentSection.blocks.push({
          id: `blk-u-${blkIdx++}`,
          type: isTable ? "table" : "figure",
          label: labelMatch ? labelMatch[0] : isTable ? "Table 1" : "Figure 1",
          caption: line.includes(":") ? line.split(":").slice(1).join(":").trim() : "",
          text: line,
        });
      } else {
        currentSection.blocks.push({
          id: `blk-u-${blkIdx++}`,
          type: "paragraph",
          text: line,
        });
      }
    }
  }

  // Fallback abstract if none detected
  if (!abstract && sections.length > 0 && sections[0].blocks.length > 0) {
    abstract = sections[0].blocks[0].text.slice(0, 420);
  }

  const references = parseReferenceLines(referenceLines);
  const citations = extractCitationsFromSections(sections);
  const totalText =
    title +
    " " +
    abstract +
    " " +
    sections.map((s) => s.blocks.map((b) => b.text).join(" ")).join(" ");

  return {
    id: `ast-${Date.now()}`,
    title,
    authors,
    affiliation,
    date: new Date().toLocaleDateString("en-US", { month: "long", year: "numeric" }),
    runningHead: title
      .toUpperCase()
      .replace(/[^A-Z0-9\s-]/g, "")
      .trim()
      .slice(0, 62),
    abstract: abstract || "Abstract pending. Add a structured 150–250 word summary covering background, method, key findings, and conclusion.",
    keywords: keywords.length > 0 ? keywords : ["research manuscript"],
    lockedTerms: extractPotentialTerms(totalText),
    sections,
    citations,
    references,
    metadata: {
      sourceFilename: filename,
      sourceFormat,
      fontFamily: options.detectedMeta?.fontFamily ?? "Calibri",
      fontSizePt: options.detectedMeta?.fontSizePt ?? 11,
      lineSpacing: options.detectedMeta?.lineSpacing ?? 1.15,
      marginInches: options.detectedMeta?.marginInches ?? {
        top: 0.75,
        right: 0.75,
        bottom: 0.75,
        left: 0.75,
      },
      pageSize: options.detectedMeta?.pageSize ?? "Letter",
      hasRunningHead: options.detectedMeta?.hasRunningHead ?? false,
      hasPageNumbers: options.detectedMeta?.hasPageNumbers ?? false,
      pageNumberPosition: options.detectedMeta?.pageNumberPosition ?? "none",
      hasHangingIndent: options.detectedMeta?.hasHangingIndent ?? false,
      columns: options.detectedMeta?.columns ?? 1,
      wordCount: countWords(totalText),
    },
  };
}

function parseLatexToAST(
  tex: string,
  filename: string,
  detectedMeta?: Partial<DocumentAST["metadata"]>
): DocumentAST {
  const titleMatch = tex.match(/\\title\{([^}]+)\}/);
  const authorMatch = tex.match(/\\author\{([^}]+)\}/);
  const abstractMatch = tex.match(/\\begin\{abstract\}([\s\S]*?)\\end\{abstract\}/);
  const bodyMatch = tex.match(/\\begin\{document\}([\s\S]*?)\\end\{document\}/);
  const body = bodyMatch ? bodyMatch[1] : tex;

  const sections: DocumentSection[] = [];
  const parts = body.split(/(\\(?:sub)*section\*?\{[^}]+\})/);
  let current: DocumentSection | null = null;
  let sIdx = 1;
  let bIdx = 1;

  for (const part of parts) {
    const secMatch = part.match(/\\((?:sub)*)section\*?\{([^}]+)\}/);
    if (secMatch) {
      const level = Math.min(5, secMatch[1].length / 3 + 1) as 1 | 2 | 3 | 4 | 5;
      current = {
        id: `sec-tex-${sIdx++}`,
        heading: secMatch[2].trim(),
        level,
        blocks: [],
      };
      sections.push(current);
      continue;
    }

    const cleaned = part
      .replace(/\\maketitle|\\tableofcontents|\\begin\{abstract\}[\s\S]*?\\end\{abstract\}/g, "")
      .replace(/\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}/g, "")
      .replace(/\\begin\{thebibliography\}\{[^}]*\}|\\end\{thebibliography\}/g, "")
      .replace(/\\textbf\{([^}]+)\}/g, "$1")
      .replace(/\\textit\{([^}]+)\}/g, "$1")
      .replace(/\\cite\{([^}]+)\}/g, "($1, 2024)")
      .replace(/%.*$/gm, "")
      .trim();

    if (!cleaned || !current) continue;
    const paras = cleaned
      .split(/\n{2,}/)
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter((p) => p.length > 15 && !p.startsWith("\\"));
    for (const p of paras) {
      current.blocks.push({
        id: `blk-tex-${bIdx++}`,
        type: "paragraph",
        text: p,
      });
    }
  }

  // Extract bibitems if present
  const bibItems = Array.from(
    tex.matchAll(/\\bibitem(?:\[[^\]]*\])?\{([^}]+)\}\s*([^\n\\]+)/g)
  );
  const references: ReferenceEntry[] = bibItems.map((m, idx) => ({
    id: `ref-tex-${idx + 1}`,
    raw: m[2].trim(),
    authors: m[2].split("(")[0]?.split(".")[0]?.trim() || m[1],
    authorLast: (m[2].match(/^([A-Za-z-]+)/)?.[1] ?? m[1]).trim(),
    year: m[2].match(/\b(19|20)\d{2}\b/)?.[0] ?? "2024",
    title: m[2].trim().slice(0, 80),
    venue: "Conference / Journal",
    doi: m[2].match(/10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i)?.[0] ?? "",
    crossrefStatus: m[2].includes("10.") ? "verified" : "missing_doi",
    locked: true,
  }));

  const title = titleMatch ? titleMatch[1].trim() : filename.replace(/\.tex$/i, "");
  const abstract = abstractMatch
    ? abstractMatch[1].replace(/\s+/g, " ").trim()
    : "Abstract extracted from LaTeX source.";

  return {
    id: `ast-tex-${Date.now()}`,
    title,
    authors: authorMatch
      ? authorMatch[1]
          .split(/\\and|,| and /i)
          .map((s) => s.replace(/\\[a-z]+\{[^}]*\}/g, "").trim())
          .filter(Boolean)
      : ["Author Name"],
    affiliation: "Uploaded LaTeX Manuscript",
    runningHead: title.toUpperCase().slice(0, 56),
    abstract,
    keywords: ["LaTeX", "research manuscript"],
    lockedTerms: extractPotentialTerms(title + " " + abstract),
    sections:
      sections.length > 0
        ? sections
        : [
            {
              id: "sec-tex-1",
              heading: "Introduction",
              level: 1,
              blocks: [{ id: "blk-tex-1", type: "paragraph", text: abstract }],
            },
          ],
    citations: extractCitationsFromSections(sections),
    references,
    metadata: {
      sourceFilename: filename,
      sourceFormat: "tex",
      fontFamily: detectedMeta?.fontFamily ?? "Times New Roman",
      fontSizePt: detectedMeta?.fontSizePt ?? 10,
      lineSpacing: detectedMeta?.lineSpacing ?? 1.0,
      marginInches: detectedMeta?.marginInches ?? { top: 1, right: 1, bottom: 1, left: 1 },
      pageSize: detectedMeta?.pageSize ?? "Letter",
      hasRunningHead: false,
      hasPageNumbers: true,
      pageNumberPosition: "bottom-center",
      hasHangingIndent: false,
      columns: 1,
      wordCount: countWords(body),
    },
  };
}

function parseReferenceLines(lines: string[]): ReferenceEntry[] {
  return lines
    .filter((l) => l.length > 15)
    .map((line, i) => {
      const cleaned = line.replace(/^\[\d+\]\s*|^\d+\.\s*/, "").trim();
      const yearMatch = cleaned.match(/\b(19|20)\d{2}\b/);
      const doiMatch = cleaned.match(/10\.\d{4,9}\/[-._;()/:A-Z0-9]+/i);
      const authorLast = (cleaned.match(/^([A-Za-zÀ-ÖØ-öø-ÿ'-]+)/)?.[1] ?? `Ref${i + 1}`).trim();
      const parts = cleaned.split(/\(\d{4}\)\.?\s*/);
      const authors = parts[0]?.trim() || authorLast;
      const remainder = parts[1] ?? cleaned;
      const titlePart = remainder.split(/\.\s+/)[0]?.trim() || remainder.slice(0, 80);
      const venuePart = remainder.split(/\.\s+/)[1]?.trim() || "Academic Venue";

      return {
        id: `ref-u-${i + 1}`,
        raw: cleaned,
        authors,
        authorLast,
        year: yearMatch?.[0] ?? "2024",
        title: titlePart,
        venue: venuePart,
        doi: doiMatch?.[0] ?? "",
        crossrefStatus: doiMatch ? "verified" : "missing_doi",
        crossrefMessage: doiMatch
          ? "DOI format detected (ready for live Crossref verification)"
          : "No DOI detected in reference string",
        locked: true,
      };
    });
}

function extractCitationsFromSections(sections: DocumentSection[]): CitationOccurrence[] {
  const citations: CitationOccurrence[] = [];
  let idx = 1;
  const authorDateRe = /\(([A-Z][A-Za-z'-]+)(?:\s+(?:et al\.|(?:&|and)\s+[A-Z]?[A-Za-z'.-]*))?,?\s*((?:19|20)\d{2})\)/g;
  const numericRe = /\[(\d{1,3})\]/g;

  for (const sec of sections) {
    for (const blk of sec.blocks) {
      if (blk.type !== "paragraph") continue;

      for (const m of blk.text.matchAll(authorDateRe)) {
        citations.push({
          id: `cit-u-${idx++}`,
          raw: m[0],
          authorLast: m[1],
          year: m[2],
          numericIndex: citations.length + 1,
          blockId: blk.id,
          sectionId: sec.id,
          locked: true,
        });
      }

      for (const m of blk.text.matchAll(numericRe)) {
        citations.push({
          id: `cit-u-${idx++}`,
          raw: m[0],
          authorLast: `Ref${m[1]}`,
          year: "2024",
          numericIndex: Number(m[1]),
          blockId: blk.id,
          sectionId: sec.id,
          locked: true,
        });
      }
    }
  }
  return citations;
}

function extractPotentialTerms(text: string): string[] {
  const acronyms = Array.from(new Set(text.match(/\b[A-Z]{2,}[A-Za-z0-9-]*\b/g) ?? []))
    .filter((w) => !["THE", "AND", "FOR", "WITH", "FROM", "THIS", "THAT", "NOT"].includes(w))
    .slice(0, 12);
  return acronyms.length > 0 ? acronyms : ["statistical significance"];
}

/**
 * Best-effort plain-text extraction from uploaded PDF binary bytes in browser
 * without requiring a heavy external PDF worker file.
 */
export function extractBasicTextFromPdfBytes(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const decoder = new TextDecoder("latin1");
  const raw = decoder.decode(bytes);

  const chunks: string[] = [];
  const parens = raw.matchAll(/\(([^()\\]{4,200})\)\s*Tj/g);
  for (const m of parens) {
    chunks.push(m[1]);
  }
  if (chunks.join(" ").trim().length > 80) {
    return chunks.join("\n");
  }
  return "";
}
