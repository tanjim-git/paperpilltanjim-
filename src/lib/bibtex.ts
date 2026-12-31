import { DocumentAST, ReferenceEntry } from "./types";
import { downloadText, slugify } from "./utils";

function cleanField(val: string): string {
  return val
    .replace(/^[{\s"]+|[}\s",]+$/g, "")
    .replace(/[{}]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function firstAuthorLast(authors: string): string {
  const first = authors.split(/\s+and\s+|;/i)[0]?.trim() ?? "";
  if (first.includes(",")) return first.split(",")[0].trim() || "Unknown";
  const parts = first.split(/\s+/).filter(Boolean);
  return parts[parts.length - 1] || "Unknown";
}

function buildCiteKey(ref: ReferenceEntry, idx: number): string {
  const author = (ref.authorLast || `ref${idx + 1}`).toLowerCase().replace(/[^a-z0-9]/g, "");
  const year = (ref.year || "2024").replace(/[^0-9]/g, "");
  const word = (ref.title || "paper")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, "")
    .split(/\s+/)
    .find((w) => w.length > 3 && !["with", "from", "that", "this", "into", "over", "using"].includes(w)) ?? "work";
  return `${author}${year}${word}`;
}

/**
 * Parse a BibTeX (.bib) string into structured ReferenceEntry objects.
 */
export function parseBibTex(content: string): ReferenceEntry[] {
  const entries: ReferenceEntry[] = [];
  const entryRegex = /@(\w+)\s*\{\s*([^,\s]+)\s*,([\s\S]*?)(?=\n\s*@|\s*$)/g;

  for (const match of content.matchAll(entryRegex)) {
    const entryType = match[1].toLowerCase();
    if (entryType === "comment" || entryType === "preamble" || entryType === "string") continue;
    const key = match[2].trim();
    const body = match[3];

    const fields: Record<string, string> = {};
    const fieldRegex = /(\w+)\s*=\s*(\{(?:[^{}]|\{[^{}]*\})*\}|"[^"]*"|\w+)/g;
    for (const fm of body.matchAll(fieldRegex)) {
      fields[fm[1].toLowerCase()] = cleanField(fm[2]);
    }

    const authors = fields.author ?? fields.editor ?? key;
    const authorLast = firstAuthorLast(authors);
    const year = (fields.year ?? "").match(/\b(19|20)\d{2}\b/)?.[0] ?? "2024";
    const title = fields.title ?? "Untitled Reference";
    const venue = fields.journal ?? fields.booktitle ?? fields.publisher ?? "Academic Venue";
    const volume = fields.volume ?? "";
    const number = fields.number ? `(${fields.number})` : "";
    const pages = fields.pages ? `, ${fields.pages.replace(/--/g, "-")}` : "";
    const volumeIssuePages = `${volume}${number}${pages}`.replace(/^,\s*/, "").trim();
    const doi = (fields.doi ?? "")
      .replace(/^https?:\/\/(dx\.)?doi\.org\//i, "")
      .trim();

    const raw = `${authors} (${year}). ${title}. ${venue}${volumeIssuePages ? `, ${volumeIssuePages}` : ""}.${doi ? ` https://doi.org/${doi}` : ""}`;

    entries.push({
      id: `ref-bib-${entries.length + 1}-${Date.now()}`,
      raw,
      authors,
      authorLast,
      year,
      title,
      venue,
      volumeIssuePages: volumeIssuePages || undefined,
      doi: doi || undefined,
      crossrefStatus: doi ? "pending" : "missing_doi",
      crossrefMessage: doi
        ? "Imported from BibTeX (click Verify DOIs for live Crossref check)"
        : "Imported from BibTeX (no DOI field present)",
      locked: true,
    });
  }

  return entries;
}

/**
 * Parse an RIS (.ris) file (exported from Zotero, Mendeley, EndNote) into ReferenceEntry objects.
 */
export function parseRis(content: string): ReferenceEntry[] {
  const entries: ReferenceEntry[] = [];
  const blocks = content.split(/\nER\s*-\s*/);

  for (const block of blocks) {
    if (!/\bTY\s*-/.test(block)) continue;
    const authors: string[] = [];
    let title = "";
    let venue = "";
    let year = "";
    let volume = "";
    let issue = "";
    let sp = "";
    let ep = "";
    let doi = "";

    for (const rawLine of block.split(/\r?\n/)) {
      const m = rawLine.match(/^([A-Z0-9]{2})\s*-\s*(.+)$/);
      if (!m) continue;
      const [, tag, valRaw] = m;
      const val = valRaw.trim();
      if (tag === "AU" || tag === "A1") authors.push(val);
      else if ((tag === "TI" || tag === "T1") && !title) title = val;
      else if ((tag === "JO" || tag === "JF" || tag === "T2") && !venue) venue = val;
      else if ((tag === "PY" || tag === "Y1") && !year) year = val.match(/\b(19|20)\d{2}\b/)?.[0] ?? "";
      else if (tag === "VL") volume = val;
      else if (tag === "IS") issue = val;
      else if (tag === "SP") sp = val;
      else if (tag === "EP") ep = val;
      else if (tag === "DO" && !doi) doi = val.replace(/^https?:\/\/(dx\.)?doi\.org\//i, "").trim();
    }

    if (!title && authors.length === 0) continue;
    const authorStr = authors.join("; ") || "Unknown Author";
    const authorLast = firstAuthorLast(authorStr);
    const pages = sp ? (ep ? `${sp}-${ep}` : sp) : "";
    const vip = `${volume}${issue ? `(${issue})` : ""}${pages ? `, ${pages}` : ""}`
      .replace(/^,\s*/, "")
      .trim();
    const resolvedYear = year || "2024";
    const resolvedTitle = title || "Untitled Reference";
    const resolvedVenue = venue || "Academic Venue";

    entries.push({
      id: `ref-ris-${entries.length + 1}-${Date.now()}`,
      raw: `${authorStr} (${resolvedYear}). ${resolvedTitle}. ${resolvedVenue}${vip ? `, ${vip}` : ""}.${doi ? ` https://doi.org/${doi}` : ""}`,
      authors: authorStr,
      authorLast,
      year: resolvedYear,
      title: resolvedTitle,
      venue: resolvedVenue,
      volumeIssuePages: vip || undefined,
      doi: doi || undefined,
      crossrefStatus: doi ? "pending" : "missing_doi",
      crossrefMessage: doi
        ? "Imported from RIS (click Verify DOIs for live Crossref check)"
        : "Imported from RIS (no DOI field present)",
      locked: true,
    });
  }

  return entries;
}

/**
 * Deduplicate references by normalized DOI first, then author+year+title prefix.
 */
export function deduplicateReferences(refs: ReferenceEntry[]): {
  refs: ReferenceEntry[];
  removedCount: number;
} {
  const seenDoi = new Set<string>();
  const seenKey = new Set<string>();
  const out: ReferenceEntry[] = [];
  let removedCount = 0;

  for (const r of refs) {
    const normDoi = r.doi?.toLowerCase().replace(/^https?:\/\/(dx\.)?doi\.org\//, "").trim();
    const normKey = `${r.authorLast.toLowerCase()}-${r.year}-${r.title
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(0, 28)}`;

    if ((normDoi && seenDoi.has(normDoi)) || seenKey.has(normKey)) {
      removedCount++;
      continue;
    }
    if (normDoi) seenDoi.add(normDoi);
    seenKey.add(normKey);
    out.push(r);
  }

  return { refs: out, removedCount };
}

/** Export deduplicated BibTeX (.bib) file with verified DOIs */
export function exportBibTex(ast: DocumentAST): void {
  const { refs } = deduplicateReferences(ast.references);
  const usedKeys = new Set<string>();

  const blocks = refs.map((ref, idx) => {
    let key = buildCiteKey(ref, idx);
    if (usedKeys.has(key)) key = `${key}${idx + 1}`;
    usedKeys.add(key);

    const lines = [
      `@article{${key},`,
      `  author  = {${ref.authors}},`,
      `  title   = {${ref.title}},`,
      `  journal = {${ref.venue}},`,
      `  year    = {${ref.year}},`,
    ];
    if (ref.volumeIssuePages) {
      lines.push(`  pages   = {${ref.volumeIssuePages}},`);
    }
    if (ref.doi) {
      lines.push(`  doi     = {${ref.doi}},`);
    }
    if (ref.crossrefStatus === "retracted") {
      lines.push(`  note    = {WARNING: Crossref indicates this publication may be retracted},`);
    }
    lines.push("}");
    return lines.join("\n");
  });

  downloadText(
    blocks.join("\n\n") + "\n",
    `${slugify(ast.title)}-references.bib`,
    "application/x-bibtex;charset=utf-8"
  );
}

/** Export deduplicated RIS (.ris) file for Zotero, Mendeley, and EndNote */
export function exportRis(ast: DocumentAST): void {
  const { refs } = deduplicateReferences(ast.references);
  const blocks = refs.map((ref) => {
    const authorLines = ref.authors
      .split(/\s*;\s*|\s+and\s+/i)
      .map((a) => a.trim())
      .filter((a) => a && a.toLowerCase() !== "et al.")
      .map((a) => `AU  - ${a}`);

    const lines = [
      "TY  - JOUR",
      ...authorLines,
      `TI  - ${ref.title}`,
      `JO  - ${ref.venue}`,
      `PY  - ${ref.year}`,
    ];
    if (ref.doi) lines.push(`DO  - ${ref.doi}`);
    if (ref.volumeIssuePages) lines.push(`N1  - ${ref.volumeIssuePages}`);
    if (ref.crossrefStatus === "retracted") {
      lines.push("N1  - WARNING: Crossref indicates this publication may be retracted");
    }
    lines.push("ER  - ");
    return lines.join("\n");
  });

  downloadText(
    blocks.join("\n\n") + "\n",
    `${slugify(ast.title)}-references.ris`,
    "application/x-research-info-systems;charset=utf-8"
  );
}
